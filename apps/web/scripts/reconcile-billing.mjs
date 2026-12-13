#!/usr/bin/env node
/**
 * Lists everyone Stripe is charging whose Go Virall account doesn't show it.
 *
 *   cd apps/web
 *   node --env-file=.env.local scripts/reconcile-billing.mjs          # report only
 *   node --env-file=.env.local scripts/reconcile-billing.mjs --fix    # write the fixes
 *
 * Needs STRIPE_SECRET_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 * Report mode only reads. --fix upserts the subscription row and re-runs
 * sync_user_subscription_tier for each mismatch, the same thing the app now
 * does at checkout.
 *
 * iPhone purchases: StoreKit redelivers every unfinished transaction on the next
 * app launch, and the old server never let the app finish one. Once the new
 * /api/iap/validate is deployed, those buyers are fixed the next time they open
 * the app. The section at the end lists in-app rows still showing Free.
 */
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const FIX = process.argv.includes('--fix');
const need = ['STRIPE_SECRET_KEY', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) {
  console.error('Missing env:', missing.join(', '));
  process.exit(1);
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const TIERS = new Set(['creator', 'pro', 'agency']);

async function userIdFor(sub) {
  if (sub.metadata?.user_id) return sub.metadata.user_id;
  const cust = typeof sub.customer === 'string' ? await stripe.customers.retrieve(sub.customer) : sub.customer;
  return cust && !cust.deleted ? cust.metadata?.user_id ?? null : null;
}

function period(sub) {
  const item = sub.items.data[0];
  const start = item?.current_period_start ?? sub.current_period_start ?? sub.start_date;
  const end = item?.current_period_end ?? sub.current_period_end ?? start + 30 * 86400;
  return { start, end };
}

const rows = [];
for (const status of ['active', 'trialing', 'past_due']) {
  for await (const sub of stripe.subscriptions.list({ status, limit: 100 })) rows.push(sub);
}
console.log(`Stripe subscriptions granting access: ${rows.length}`);

let problems = 0;
for (const sub of rows) {
  const userId = await userIdFor(sub);
  const email = typeof sub.customer === 'string' ? sub.customer : sub.customer?.email;
  if (!userId) {
    problems++;
    console.log(`  NO USER   ${sub.id}  customer ${email}  (no user_id in metadata; match by hand)`);
    continue;
  }
  const [{ data: user }, { data: row }] = await Promise.all([
    db.from('users').select('id, subscription_tier').eq('id', userId).maybeSingle(),
    db.from('subscriptions').select('stripe_subscription_id, status, tier').eq('user_id', userId).maybeSingle(),
  ]);
  const tier = TIERS.has(sub.metadata?.tier) ? sub.metadata.tier : 'creator';
  const okRow = row?.stripe_subscription_id === sub.id && ['active', 'trialing', 'past_due'].includes(row.status);
  const okUser = user?.subscription_tier && user.subscription_tier !== 'free';
  if (okRow && okUser) continue;

  problems++;
  console.log(`  MISMATCH  user ${userId}  stripe ${sub.id} (${sub.status}, ${tier})  db row: ${row ? `${row.status}/${row.tier}` : 'none'}  user tier: ${user?.subscription_tier ?? 'no user'}`);
  if (!FIX || !user) continue;

  const item = sub.items.data[0];
  const { start, end } = period(sub);
  const { error } = await db.from('subscriptions').upsert(
    {
      user_id: userId,
      purchase_source: 'stripe',
      stripe_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
      stripe_subscription_id: sub.id,
      stripe_price_id: item?.price?.id ?? '',
      tier,
      status: sub.status,
      interval: item?.price?.recurring?.interval === 'year' ? 'year' : 'month',
      amount_cents: item?.price?.unit_amount ?? null,
      current_period_start: new Date(start * 1000).toISOString(),
      current_period_end: new Date(end * 1000).toISOString(),
      cancel_at_period_end: sub.cancel_at_period_end ?? false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) { console.log(`    fix failed: ${error.message}`); continue; }
  const { error: e2 } = await db.rpc('sync_user_subscription_tier', { p_user_id: userId });
  console.log(e2 ? `    tier sync failed: ${e2.message}` : '    fixed');
}

const { data: appRows } = await db
  .from('subscriptions')
  .select('user_id, status, rc_product_id, users!inner(subscription_tier)')
  .eq('purchase_source', 'revenuecat')
  .eq('status', 'active');
const appFree = (appRows ?? []).filter((r) => r.users?.subscription_tier === 'free');
console.log(`\nIn-app rows active but user on Free: ${appFree.length}`);
for (const r of appFree) console.log(`  user ${r.user_id}  ${r.rc_product_id}`);

console.log(`\n${problems} Stripe problem(s).${problems && !FIX ? ' Run again with --fix to repair.' : ''}`);
