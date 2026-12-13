import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@govirall/db/admin';
import { getOrBuildBrief } from '@/lib/brief';
import { briefEmail, emailConfigured, sendEmail, sendPush } from '@/lib/notify';
import { track } from '@/lib/track';
import { sendLifecycle } from '@/lib/lifecycle';

export const maxDuration = 300;

const BUDGET_MS = 260_000;
const CONCURRENCY = 5;

type U = {
  id: string;
  email: string | null;
  subscription_tier: string | null;
  created_at: string;
  last_seen_at: string | null;
  notification_prefs: Record<string, boolean> | null;
};

/**
 * GET /api/cron/morning-brief   (daily, 12:30 UTC = 7:30am New York)
 *
 * Who gets it:
 *  - paying users: every day
 *  - free users: on Mondays, plus their first three days after signup
 *    (and only if they've been around in the last 45 days, to keep the
 *    sending domain's reputation clean)
 *  - everyone needs at least one connected account; the welcome email covers
 *    people who haven't connected yet
 * Respects notification_prefs.morning_brief_email / morning_brief_push (on by
 * default). Never sends the same day twice (briefs.emailed_at / pushed_at).
 *
 * ?dry=1 builds nothing and returns who would get it.
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const dry = req.nextUrl.searchParams.get('dry') === '1';
  const started = Date.now();
  const admin = createAdminClient();
  const now = Date.now();
  const isMonday = new Date().getUTCDay() === 1;

  // Users with a connected, healthy account.
  const { data: accts } = await admin
    .from('platform_accounts')
    .select('user_id')
    .eq('sync_status', 'healthy')
    .is('disconnected_at', null)
    .limit(10000);
  const ids = [...new Set((accts ?? []).map((a: { user_id: string }) => a.user_id))];

  const users: U[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin
      .from('users')
      .select('id, email, subscription_tier, created_at, last_seen_at, notification_prefs')
      .in('id', ids.slice(i, i + 200))
      .not('onboarded_at', 'is', null);
    users.push(...((data ?? []) as U[]));
  }

  const paid = (u: U) => !!u.subscription_tier && u.subscription_tier !== 'free';
  const eligible = users.filter((u) => {
    const prefs = u.notification_prefs ?? {};
    if (prefs.morning_brief_email === false && prefs.morning_brief_push === false) return false;
    if (paid(u)) return true;
    const ageDays = (now - Date.parse(u.created_at)) / 86400_000;
    if (ageDays >= 0.5 && ageDays < 3.5) return true;
    const seen = u.last_seen_at ? (now - Date.parse(u.last_seen_at)) / 86400_000 : Infinity;
    return isMonday && seen <= 45;
  });
  eligible.sort((a, b) => Number(paid(b)) - Number(paid(a)));

  if (dry) {
    return NextResponse.json({ candidates: users.length, eligible: eligible.length, paid: eligible.filter(paid).length, isMonday, emailConfigured: emailConfigured() });
  }

  let emailed = 0;
  let pushed = 0;
  let skipped = 0;
  let failed = 0;
  let next = 0;

  async function one(u: U) {
    const prefs = u.notification_prefs ?? {};
    const { brief, id } = await getOrBuildBrief(u.id, admin);
    if (!brief.accounts.length) {
      skipped++;
      return;
    }
    let row: { emailed_at: string | null; pushed_at: string | null } | null = null;
    if (id) {
      const { data } = await admin.from('briefs').select('emailed_at, pushed_at').eq('id', id).maybeSingle();
      row = data;
    }

    const channels: string[] = [];
    if (prefs.morning_brief_email !== false && !row?.emailed_at && emailConfigured()) {
      let email = u.email;
      if (!email) {
        const { data } = await admin.auth.admin.getUserById(u.id);
        email = data?.user?.email ?? null;
      }
      if (email) {
        const m = briefEmail(brief, u.id);
        if (await sendEmail({ to: email, ...m })) {
          emailed++;
          channels.push('email');
          if (id) await admin.from('briefs').update({ emailed_at: new Date().toISOString() }).eq('id', id);
        }
      }
    }
    if (prefs.morning_brief_push !== false && !row?.pushed_at) {
      const n = await sendPush(u.id, { title: 'Your Morning Brief', body: brief.headline, data: { url: '/brief' } }, admin);
      if (n > 0) {
        pushed++;
        channels.push('push');
        if (id) await admin.from('briefs').update({ pushed_at: new Date().toISOString() }).eq('id', id);
      }
    }
    if (channels.length) void track(u.id, 'brief_sent', { channels }, { device: 'server' }, admin);
    else skipped++;
  }

  async function worker() {
    while (next < eligible.length && Date.now() - started < BUDGET_MS) {
      const u = eligible[next++];
      try {
        await one(u);
      } catch (e) {
        failed++;
        console.error('[morning-brief]', u.id, e);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Win-back: plans that ended 7-21 days ago, person still on Free. Once per subscription.
  let winback = 0;
  const { data: ended } = await admin
    .from('subscriptions')
    .select('id, user_id, tier, updated_at')
    .eq('status', 'canceled')
    .gte('updated_at', new Date(now - 21 * 86400_000).toISOString())
    .lte('updated_at', new Date(now - 7 * 86400_000).toISOString())
    .limit(200);
  for (const s of ended ?? []) {
    const { data: u } = await admin.from('users').select('subscription_tier').eq('id', s.user_id).maybeSingle();
    if (u?.subscription_tier && u.subscription_tier !== 'free') continue;
    const plan = s.tier === 'pro' ? 'Pro' : s.tier === 'agency' ? 'Agency' : 'Creator';
    if (await sendLifecycle(admin, 'winback', s.user_id, s.id, { plan }).catch(() => false)) winback++;
  }

  return NextResponse.json({
    eligible: eligible.length,
    emailed,
    pushed,
    skipped,
    failed,
    notReached: Math.max(0, eligible.length - next),
    winback,
    emailConfigured: emailConfigured(),
    seconds: Math.round((Date.now() - started) / 1000),
  });
}
