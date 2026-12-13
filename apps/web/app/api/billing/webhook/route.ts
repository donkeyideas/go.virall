import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createAdminClient } from '@govirall/db/admin';
import { upsertStripeSubscription, userIdForSubscription } from '@/lib/stripe-sync';
import { track } from '@/lib/track';
import { sendLifecycle } from '@/lib/lifecycle';

function tierLabel(t: string | undefined): string {
  return t === 'pro' ? 'Pro' : t === 'agency' ? 'Agency' : 'Creator';
}

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY not set');
  return new Stripe(key);
}

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Stripe webhook.
 *
 * Events are logged first with processed = false and marked processed only after
 * they're handled. If handling throws, we record the error and return 500, so
 * Stripe retries instead of the event being silently dropped.
 *
 * Subscribe this endpoint to: checkout.session.completed,
 * customer.subscription.created, customer.subscription.updated,
 * customer.subscription.deleted, invoice.payment_failed.
 */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 });
  }

  const body = await req.text();
  const sig = req.headers.get('stripe-signature');
  if (!sig) return NextResponse.json({ error: 'Missing signature' }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    console.error('[Stripe Webhook] Signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: existing } = await admin
    .from('stripe_events')
    .select('id, processed')
    .eq('id', event.id)
    .maybeSingle();
  if (existing?.processed) {
    return NextResponse.json({ received: true, duplicate: true });
  }
  if (!existing) {
    await admin.from('stripe_events').insert({
      id: event.id,
      type: event.type,
      payload: JSON.parse(JSON.stringify(event.data.object)),
      processed: false,
    });
  }

  try {
    await handle(stripe, admin, event);
    await admin
      .from('stripe_events')
      .update({ processed: true, processed_at: new Date().toISOString(), error: null })
      .eq('id', event.id);
    return NextResponse.json({ received: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Stripe Webhook] handling failed:', event.type, message);
    await admin.from('stripe_events').update({ error: message }).eq('id', event.id);
    return NextResponse.json({ error: 'handling failed' }, { status: 500 });
  }
}

async function handle(stripe: Stripe, admin: Admin, event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      if (!session.subscription) return;
      const sub = await stripe.subscriptions.retrieve(session.subscription as string);
      const userId = session.client_reference_id ?? (await userIdForSubscription(admin, sub));
      if (userId) await upsertStripeSubscription(admin, userId, sub);
      return;
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      const { data: row } = await admin
        .from('subscriptions')
        .select('user_id')
        .eq('stripe_subscription_id', sub.id)
        .maybeSingle();

      if (row) {
        await upsertStripeSubscription(admin, row.user_id, sub);
        return;
      }

      // No row yet: the webhook beat activateSubscription, or activation never ran.
      // Fall back to the user id we put in the subscription's metadata, but only
      // for subscriptions that grant access, so an abandoned checkout never
      // overwrites someone's real subscription.
      const userId = sub.metadata?.user_id;
      if (userId && ['active', 'trialing', 'past_due'].includes(sub.status)) {
        await upsertStripeSubscription(admin, userId, sub);
      }
      return;
    }

    case 'customer.subscription.trial_will_end': {
      // Stripe sends this 3 days before a trial ends.
      const sub = event.data.object as Stripe.Subscription;
      const userId = sub.metadata?.user_id ?? (await userIdForSubscription(admin, sub));
      if (!userId || sub.status !== 'trialing') return;
      const item = sub.items.data[0];
      await sendLifecycle(admin, 'trial_ending', userId, sub.id, {
        plan: tierLabel(sub.metadata?.tier),
        amountCents: item?.price?.unit_amount ?? null,
        interval: item?.price?.recurring?.interval ?? null,
        date: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
      });
      return;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
      if (!customerId) return;
      const { data: row } = await admin
        .from('subscriptions')
        .select('user_id')
        .eq('stripe_customer_id', customerId)
        .maybeSingle();
      if (!row) {
        console.warn('[Stripe] payment failed for unknown customer', customerId);
        return;
      }
      void track(row.user_id, 'payment_failed', { source: 'stripe' }, { device: 'server' }, admin);
      await sendLifecycle(admin, 'payment_failed', row.user_id, invoice.id ?? `inv-${Date.now()}`, {
        amountCents: invoice.amount_due ?? null,
      }).catch(() => {});
      // In-app notice. Email for this lands with the email work in Phase 3.
      await admin.from('notifications').insert({
        user_id: row.user_id,
        kind: 'system',
        title: 'Your payment didn’t go through',
        body: 'We couldn’t charge your card for Go Virall. Update your payment method in Settings, Billing to keep your plan.',
        deep_link: '/settings#billing',
        metadata: { stripe_invoice_id: invoice.id },
      });
      return;
    }
  }
}
