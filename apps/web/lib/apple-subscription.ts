import type { createAdminClient } from '@govirall/db/admin';
import { APPLE_PRODUCT_TO_TIER, type AppleTransaction, txTag } from './apple-jws';

type Admin = ReturnType<typeof createAdminClient>;

export class AppleLinkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppleLinkError';
  }
}

/**
 * Writes a verified App Store transaction to `subscriptions` and re-syncs the
 * user's tier.
 *
 * Storage notes (no migration needed):
 * - purchase_source stays 'revenuecat', the existing value that means "bought in
 *   the app store" (the CHECK constraint only allows 'stripe' | 'revenuecat').
 * - rc_customer_id holds Apple's originalTransactionId, which stays the same
 *   across renewals. App Store Server Notifications use it to find the user.
 */
export async function applyAppleTransaction(
  admin: Admin,
  userId: string,
  tx: AppleTransaction,
  opts: { cancelAtPeriodEnd?: boolean; statusOverride?: 'past_due' | 'canceled' } = {},
) {
  // A purchase may only ever belong to one Go Virall account.
  const { data: owner } = await admin
    .from('subscriptions')
    .select('user_id')
    .eq('rc_customer_id', tx.originalTransactionId)
    .neq('user_id', userId)
    .maybeSingle();
  if (owner) {
    throw new AppleLinkError('This App Store subscription is already linked to another Go Virall account.');
  }

  // Don't let an Apple row overwrite a live Stripe subscription on the same user.
  const { data: existing } = await admin
    .from('subscriptions')
    .select('purchase_source, status')
    .eq('user_id', userId)
    .maybeSingle();
  if (existing?.purchase_source === 'stripe' && ['active', 'trialing', 'past_due'].includes(existing.status)) {
    console.warn('[apple] user has an active Stripe subscription, not overwriting', { tx: txTag(tx.originalTransactionId) });
    return { tier: null as string | null, skipped: true };
  }

  const now = Date.now();
  const expired = !!tx.expiresDate && tx.expiresDate <= now;
  const revoked = !!tx.revocationDate;
  const status = opts.statusOverride ?? (revoked || expired ? 'canceled' : 'active');
  const tier = APPLE_PRODUCT_TO_TIER[tx.productId];

  const { error } = await admin.from('subscriptions').upsert(
    {
      user_id: userId,
      purchase_source: 'revenuecat',
      rc_customer_id: tx.originalTransactionId,
      rc_product_id: tx.productId,
      stripe_subscription_id: null,
      stripe_price_id: null,
      stripe_customer_id: null,
      tier,
      status,
      interval: tx.productId.endsWith('.yearly') ? 'year' : 'month',
      current_period_start: new Date(tx.purchaseDate).toISOString(),
      current_period_end: tx.expiresDate ? new Date(tx.expiresDate).toISOString() : null,
      cancel_at_period_end: opts.cancelAtPeriodEnd ?? false,
      canceled_at: status === 'canceled' ? new Date(tx.revocationDate ?? now).toISOString() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw new Error(`subscriptions upsert failed: ${error.message}`);

  const { error: syncErr } = await admin.rpc('sync_user_subscription_tier', { p_user_id: userId });
  if (syncErr) throw new Error(`tier sync failed: ${syncErr.message}`);

  return { tier: status === 'active' ? tier : 'free', skipped: false };
}
