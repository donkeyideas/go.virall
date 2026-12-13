'use server';

import Stripe from 'stripe';
import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { upsertStripeSubscription, tierOf } from '@/lib/stripe-sync';
import { track } from '@/lib/track';
import { sendLifecycle } from '@/lib/lifecycle';

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY not set');
  return new Stripe(key);
}

const PRICE_MAP: Record<string, string | undefined> = {
  creator: process.env.STRIPE_PRICE_CREATOR_MONTHLY,
  pro: process.env.STRIPE_PRICE_PRO_MONTHLY,
  agency: process.env.STRIPE_PRICE_AGENCY_MONTHLY,
};
const YEARLY_PRICE_MAP: Record<string, string | undefined> = {
  creator: process.env.STRIPE_PRICE_CREATOR_YEARLY,
  pro: process.env.STRIPE_PRICE_PRO_YEARLY,
  agency: process.env.STRIPE_PRICE_AGENCY_YEARLY,
};

const TIER_LABELS: Record<string, string> = {
  creator: 'Creator',
  pro: 'Pro',
  agency: 'Agency',
};

type Tier = 'creator' | 'pro' | 'agency';
type Interval = 'month' | 'year';

/** Free-trial length for first-time subscribers. TRIAL_DAYS=0 turns trials off. */
function trialDays(): number {
  const n = Number(process.env.TRIAL_DAYS ?? 7);
  return Number.isFinite(n) && n > 0 ? Math.min(30, Math.floor(n)) : 0;
}

/**
 * Price for a plan and interval: the Stripe price id and amount from
 * subscription_plans (editable in Admin > Billing), with the old env vars as
 * a fallback for the monthly price.
 */
async function planPrice(admin: ReturnType<typeof createAdminClient>, tier: Tier, interval: Interval) {
  const { data: plan } = await admin
    .from('subscription_plans')
    .select('name, price_monthly, price_yearly, stripe_price_monthly, stripe_price_yearly')
    .eq('tier', tier)
    .maybeSingle();
  const priceId = interval === 'year'
    ? plan?.stripe_price_yearly || YEARLY_PRICE_MAP[tier]
    : plan?.stripe_price_monthly || PRICE_MAP[tier];
  let amountCents = interval === 'year' ? plan?.price_yearly ?? 0 : plan?.price_monthly ?? 0;
  // What Stripe will actually charge wins over the number typed in the plans
  // table, so the checkout can never show one price and charge another.
  if (priceId) {
    try {
      const p = await getStripe().prices.retrieve(priceId);
      if (p.unit_amount != null) amountCents = p.unit_amount;
    } catch {
      // keep the table's number
    }
  }
  return { priceId: priceId || null, amountCents, name: plan?.name ?? TIER_LABELS[tier] ?? tier };
}

/** What the upgrade screen shows before anyone clicks: price per interval and the trial. */
export async function getCheckoutOptions(tier: Tier = 'creator') {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const admin = createAdminClient();
  const [m, y] = await Promise.all([planPrice(admin, tier, 'month'), planPrice(admin, tier, 'year')]);
  const trial = user ? await trialEligible(admin, user.id) : trialDays() > 0;
  return {
    name: m.name,
    monthly: m.priceId ? m.amountCents : null,
    yearly: y.priceId && y.amountCents > 0 ? y.amountCents : null,
    trialDays: trial ? trialDays() : 0,
  };
}

/** One trial per person: never on Stripe or Apple before. */
async function trialEligible(admin: ReturnType<typeof createAdminClient>, userId: string): Promise<boolean> {
  if (!trialDays()) return false;
  const [{ data: u }, { data: sub }] = await Promise.all([
    admin.from('users').select('trial_used_at').eq('id', userId).maybeSingle(),
    admin.from('subscriptions').select('id, stripe_subscription_id, rc_customer_id').eq('user_id', userId).maybeSingle(),
  ]);
  if (u?.trial_used_at) return false;
  if (sub?.stripe_subscription_id || sub?.rc_customer_id) return false;
  return true;
}

async function getOrCreateCustomer(stripe: Stripe, existing: string | null | undefined, user: { id: string; email?: string | null }) {
  let customerId = existing ?? null;
  if (!customerId) {
    try {
      const found = await stripe.customers.search({ query: `metadata['user_id']:'${user.id}'`, limit: 1 });
      customerId = found.data[0]?.id ?? null;
    } catch {
      // Search can lag a few seconds behind writes; creating a new customer is safe.
    }
  }
  if (!customerId) {
    const customer = await stripe.customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id } });
    customerId = customer.id;
  }
  return customerId;
}

/**
 * Starts checkout for a plan.
 *
 * First-time subscribers get a free trial: we only save their card now
 * (SetupIntent, mode 'setup'), and startTrial() creates the subscription
 * once the card is confirmed. Nothing is charged until the trial ends, and
 * nobody gets a trial without a card on file.
 *
 * Everyone else pays now (mode 'payment'): a subscription with
 * payment_behavior "default_incomplete" and the PaymentIntent's secret.
 */
export async function createSubscription(tier: Tier, interval: Interval = 'month') {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const stripe = getStripe();
  const admin = createAdminClient();
  const price = await planPrice(admin, tier, interval);
  if (!price.priceId) return { error: interval === 'year' ? 'Yearly billing isn\u2019t available yet. Choose monthly.' : `No price configured for ${tier}` };

  const { data: existingSub } = await admin
    .from('subscriptions')
    .select('stripe_customer_id, stripe_subscription_id, status')
    .eq('user_id', user.id)
    .maybeSingle();

  if (existingSub?.status === 'active' || existingSub?.status === 'trialing') {
    return { error: 'You already have an active subscription' };
  }

  const customerId = await getOrCreateCustomer(stripe, existingSub?.stripe_customer_id, user);
  const base = { name: price.name, amountCents: price.amountCents, interval, customerId };

  if (await trialEligible(admin, user.id)) {
    const si = await stripe.setupIntents.create({
      customer: customerId,
      usage: 'off_session',
      payment_method_types: ['card'],
      metadata: { user_id: user.id, tier, interval },
    });
    if (!si.client_secret) return { error: 'Could not start checkout' };
    void track(user.id, 'checkout_started', { tier, interval, trial: true }, { device: 'web' }, admin);
    return { success: true, mode: 'setup' as const, clientSecret: si.client_secret, setupIntentId: si.id, subscriptionId: null, trialDays: trialDays(), ...base };
  }

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: price.priceId }],
    payment_behavior: 'default_incomplete',
    payment_settings: { save_default_payment_method: 'on_subscription' },
    metadata: { user_id: user.id, tier, interval },
    expand: ['latest_invoice'],
  });

  // In Stripe v20+, get the payment intent via invoicePayments API
  const invoice = subscription.latest_invoice as Stripe.Invoice;
  const invoicePayments = await stripe.invoicePayments.list({
    invoice: invoice.id,
  });

  const paymentIntentId = invoicePayments.data[0]?.payment?.payment_intent;
  if (!paymentIntentId || typeof paymentIntentId !== 'string') {
    return { error: 'Failed to create payment intent' };
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

  if (!paymentIntent.client_secret) {
    return { error: 'Failed to retrieve payment secret' };
  }

  void track(user.id, 'checkout_started', { tier, interval, trial: false }, { device: 'web' }, admin);

  return {
    success: true,
    mode: 'payment' as const,
    clientSecret: paymentIntent.client_secret,
    subscriptionId: subscription.id,
    setupIntentId: null,
    trialDays: 0,
    ...base,
  };
}

/**
 * After the card is saved (mode 'setup'): create the trialing subscription
 * on that card. If the card is removed before the trial ends, Stripe
 * cancels instead of trying to charge.
 */
export async function startTrial(setupIntentId: string) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const stripe = getStripe();
  const admin = createAdminClient();
  const si = await stripe.setupIntents.retrieve(setupIntentId);
  if (si.metadata?.user_id !== user.id) return { error: 'This checkout belongs to someone else' };
  if (si.status !== 'succeeded' || !si.payment_method || !si.customer) return { error: 'Your card wasn\u2019t saved. Please try again.' };
  if (!(await trialEligible(admin, user.id))) return { error: 'Your free trial was already used' };

  const tier = (si.metadata.tier as Tier) || 'creator';
  const interval = (si.metadata.interval as Interval) || 'month';
  const price = await planPrice(admin, tier, interval);
  if (!price.priceId) return { error: `No price configured for ${tier}` };

  const pm = typeof si.payment_method === 'string' ? si.payment_method : si.payment_method.id;
  const customer = typeof si.customer === 'string' ? si.customer : si.customer.id;
  await stripe.customers.update(customer, { invoice_settings: { default_payment_method: pm } });

  const subscription = await stripe.subscriptions.create(
    {
      customer,
      items: [{ price: price.priceId }],
      default_payment_method: pm,
      trial_period_days: trialDays(),
      trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
      metadata: { user_id: user.id, tier, interval, trial: 'true' },
    },
    { idempotencyKey: `trial-${setupIntentId}` },
  );

  await admin.from('users').update({ trial_used_at: new Date().toISOString() }).eq('id', user.id);
  try {
    await upsertStripeSubscription(admin, user.id, subscription);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not start your trial' };
  }
  void track(user.id, 'subscribed', { tier, interval, trial: true, source: 'stripe' }, { device: 'web' }, admin);
  const trialEnd = subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null;
  await sendLifecycle(admin, 'subscribed', user.id, subscription.id, { plan: price.name, amountCents: price.amountCents, interval, date: trialEnd }).catch(() => {});
  return { success: true, tier, label: TIER_LABELS[tier] ?? tier, trialEnd: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null };
}

/**
 * Called after successful payment confirmation to activate the subscription in DB.
 */
export async function activateSubscription(subscriptionId: string) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const stripe = getStripe();
  const admin = createAdminClient();

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);

  // Verify ownership
  const customer = await stripe.customers.retrieve(subscription.customer as string);
  if ('deleted' in customer && customer.deleted) {
    return { error: 'Customer not found' };
  }
  if ((customer as Stripe.Customer).metadata?.user_id !== user.id) {
    return { error: 'Subscription does not belong to this user' };
  }

  const tier = tierOf(subscription);

  // Writes the row AND syncs users.subscription_tier (the old code skipped the
  // sync, so a paying user could stay flagged Free if the webhook lost the race).
  try {
    await upsertStripeSubscription(admin, user.id, subscription);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not activate subscription' };
  }

  if (subscription.status === 'active' || subscription.status === 'trialing') {
    void track(user.id, 'subscribed', { tier, source: 'stripe' }, { device: 'web' }, admin);
    const item = subscription.items.data[0];
    await sendLifecycle(admin, 'subscribed', user.id, subscription.id, {
      plan: TIER_LABELS[tier] ?? tier,
      amountCents: item?.price?.unit_amount ?? null,
      interval: item?.price?.recurring?.interval ?? null,
    }).catch(() => {});
  }

  return {
    success: true,
    tier,
    label: TIER_LABELS[tier] ?? tier,
  };
}

/**
 * Cancels the user's Stripe subscription at period end (no immediate charge loss).
 */
export async function cancelSubscription() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const admin = createAdminClient();
  const { data: sub } = await admin
    .from('subscriptions')
    .select('stripe_subscription_id, stripe_customer_id')
    .eq('user_id', user.id)
    .single();

  if (!sub?.stripe_subscription_id) return { error: 'No active subscription found' };

  const stripe = getStripe();

  // Verify ownership
  const customer = await stripe.customers.retrieve(sub.stripe_customer_id);
  if ('deleted' in customer && customer.deleted) return { error: 'Customer not found' };
  if ((customer as Stripe.Customer).metadata?.user_id !== user.id) {
    return { error: 'Subscription does not belong to this user' };
  }

  // Cancel at period end so the user keeps access until the paid period expires
  await stripe.subscriptions.update(sub.stripe_subscription_id, {
    cancel_at_period_end: true,
  });

  // 'canceling' isn't an allowed status, so the old update silently failed.
  // The subscription stays active until the period ends; record the flag instead.
  const { error } = await admin
    .from('subscriptions')
    .update({ cancel_at_period_end: true, updated_at: new Date().toISOString() })
    .eq('user_id', user.id);
  if (error) return { error: error.message };

  void track(user.id, 'subscription_canceled', { source: 'stripe' }, { device: 'web' }, admin);
  return { success: true };
}

/**
 * Fetches subscription details from Stripe for the manage modal.
 */
export async function getSubscriptionDetails() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const admin = createAdminClient();
  const { data: sub } = await admin
    .from('subscriptions')
    .select('stripe_subscription_id, stripe_customer_id, tier, status, current_period_end, amount_cents, interval, cancel_at_period_end')
    .eq('user_id', user.id)
    .single();

  if (!sub?.stripe_subscription_id) return { error: 'No subscription found' };

  const stripe = getStripe();

  // Get default payment method from customer
  const customer = await stripe.customers.retrieve(sub.stripe_customer_id) as Stripe.Customer;
  let paymentMethod: { brand: string; last4: string; expMonth: number; expYear: number } | null = null;

  const defaultPm = customer.invoice_settings?.default_payment_method;
  if (defaultPm) {
    const pmId = typeof defaultPm === 'string' ? defaultPm : defaultPm.id;
    const pm = await stripe.paymentMethods.retrieve(pmId);
    if (pm.card) {
      paymentMethod = {
        brand: pm.card.brand,
        last4: pm.card.last4,
        expMonth: pm.card.exp_month,
        expYear: pm.card.exp_year,
      };
    }
  }

  // If no default on customer, try the subscription's default
  if (!paymentMethod) {
    const stripeSub = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
    const subPm = stripeSub.default_payment_method;
    if (subPm) {
      const pmId = typeof subPm === 'string' ? subPm : subPm.id;
      const pm = await stripe.paymentMethods.retrieve(pmId);
      if (pm.card) {
        paymentMethod = {
          brand: pm.card.brand,
          last4: pm.card.last4,
          expMonth: pm.card.exp_month,
          expYear: pm.card.exp_year,
        };
      }
    }
  }

  // Get recent invoices
  const invoices = await stripe.invoices.list({
    customer: sub.stripe_customer_id,
    limit: 10,
  });

  const invoiceList = invoices.data.map((inv) => ({
    id: inv.id,
    date: inv.created ? new Date(inv.created * 1000).toISOString() : null,
    amount: inv.amount_paid ?? inv.total ?? 0,
    status: inv.status ?? 'unknown',
    pdfUrl: inv.invoice_pdf ?? null,
  }));

  return {
    success: true,
    details: {
      tier: sub.tier,
      // The UI shows "ends on" for 'canceling'. Derive it from the real flag.
      status: sub.cancel_at_period_end && sub.status === 'active' ? 'canceling' : sub.status,
      amountCents: sub.amount_cents,
      interval: sub.interval,
      currentPeriodEnd: sub.current_period_end,
      paymentMethod,
      invoices: invoiceList,
    },
  };
}
