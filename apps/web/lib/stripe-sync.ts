import type Stripe from 'stripe';
import type { createAdminClient } from '@govirall/db/admin';

type Admin = ReturnType<typeof createAdminClient>;

const TIERS = new Set(['creator', 'pro', 'agency']);

// Statuses allowed by the subscriptions.status CHECK constraint (008_billing.sql).
type DbStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete' | 'incomplete_expired' | 'paused';

export function dbStatus(s: Stripe.Subscription.Status): DbStatus {
  // 'unpaid' isn't in the constraint; for access purposes it means past due.
  return s === 'unpaid' ? 'past_due' : s;
}

/** Billing period. Stripe API 2025+ keeps it on the item; older versions on the subscription. */
export function periodOf(sub: Stripe.Subscription): { start: number; end: number } {
  const item = sub.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_start?: number; current_period_end?: number }) | undefined;
  const legacy = sub as unknown as { current_period_start?: number; current_period_end?: number };
  const start = item?.current_period_start ?? legacy.current_period_start ?? sub.start_date;
  const end = item?.current_period_end ?? legacy.current_period_end ?? start + 30 * 86400;
  return { start, end };
}

export function tierOf(sub: Stripe.Subscription): 'creator' | 'pro' | 'agency' {
  const t = sub.metadata?.tier;
  return t && TIERS.has(t) ? (t as 'creator' | 'pro' | 'agency') : 'creator';
}

/**
 * Writes a Stripe subscription to `subscriptions` and re-syncs users.subscription_tier.
 * Call it from checkout activation and from the webhook, so whichever runs first wins
 * and the second is a harmless repeat.
 */
export async function upsertStripeSubscription(admin: Admin, userId: string, sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  const price = item?.price && typeof item.price !== 'string' ? item.price : null;
  const { start, end } = periodOf(sub);

  const { error } = await admin.from('subscriptions').upsert(
    {
      user_id: userId,
      purchase_source: 'stripe',
      stripe_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
      stripe_subscription_id: sub.id,
      stripe_price_id: price?.id ?? (typeof item?.price === 'string' ? item.price : ''),
      rc_customer_id: null,
      rc_product_id: null,
      tier: tierOf(sub),
      status: dbStatus(sub.status),
      interval: price?.recurring?.interval === 'year' ? 'year' : 'month',
      amount_cents: price?.unit_amount ?? null,
      current_period_start: new Date(start * 1000).toISOString(),
      current_period_end: new Date(end * 1000).toISOString(),
      cancel_at_period_end: sub.cancel_at_period_end ?? false,
      canceled_at: sub.canceled_at ? new Date(sub.canceled_at * 1000).toISOString() : null,
      trial_end: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw new Error(`subscriptions upsert failed: ${error.message}`);

  const { error: syncErr } = await admin.rpc('sync_user_subscription_tier', { p_user_id: userId });
  if (syncErr) throw new Error(`tier sync failed: ${syncErr.message}`);
}

/** Finds the Go Virall user for a Stripe subscription: our row first, then the metadata we set at creation. */
export async function userIdForSubscription(admin: Admin, sub: Stripe.Subscription): Promise<string | null> {
  const { data } = await admin
    .from('subscriptions')
    .select('user_id')
    .eq('stripe_subscription_id', sub.id)
    .maybeSingle();
  if (data?.user_id) return data.user_id;
  return sub.metadata?.user_id ?? null;
}
