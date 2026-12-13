import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@govirall/db/admin';
import { syncPlatformAccount, type SyncableAccount } from '@/lib/sync-account';
import { syncCompetitor, type CompetitorRow } from '@/lib/competitor-sync';

export const maxDuration = 300;

const BUDGET_MS = 270_000; // stop starting new scrapes with ~30s left
const CONCURRENCY = 6;
const PER_SCRAPE_MS = 25_000;

/**
 * GET /api/cron/sync-accounts
 *
 * Re-scrapes accounts that are due: healthy, not synced in 20h, and past their
 * backoff (next_sync_at). Paying users first, then the longest-waiting.
 * Runs 6 at a time for up to ~4.5 minutes, so one run covers a few hundred
 * accounts instead of the old 20.
 *
 * Vercel Hobby only allows daily crons. Active users are also refreshed on
 * visit (lib/track.ts onVisit). For more frequent syncs, move to Vercel Pro or
 * hit this URL from an external scheduler with the CRON_SECRET bearer token.
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const started = Date.now();
  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - 20 * 3600_000).toISOString();
  const nowIso = new Date().toISOString();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: { data: any[] | null; error: unknown } = await admin
    .from('platform_accounts')
    .select('id, user_id, platform, platform_username, platform_user_id, sync_failures, next_sync_at, last_synced_at')
    .eq('sync_status', 'healthy')
    .is('disconnected_at', null)
    .or(`last_synced_at.is.null,last_synced_at.lt.${cutoff}`)
    .order('last_synced_at', { ascending: true, nullsFirst: true })
    .limit(600);
  if (q.error) {
    // 025 not run yet: no backoff columns.
    q = await admin
      .from('platform_accounts')
      .select('id, user_id, platform, platform_username, platform_user_id, last_synced_at')
      .eq('sync_status', 'healthy')
      .or(`last_synced_at.is.null,last_synced_at.lt.${cutoff}`)
      .order('last_synced_at', { ascending: true, nullsFirst: true })
      .limit(400);
  }
  // Skip accounts still inside their failure backoff.
  const accounts = ((q.data ?? []) as (SyncableAccount & { next_sync_at?: string | null })[])
    .filter((a) => !a.next_sync_at || a.next_sync_at <= nowIso);
  // Payers first.
  const userIds = [...new Set(accounts.map((a) => a.user_id))];
  const { data: users } = userIds.length
    ? await admin.from('users').select('id, subscription_tier').in('id', userIds)
    : { data: [] };
  const paid = new Set((users ?? []).filter((u: { subscription_tier: string | null }) => u.subscription_tier && u.subscription_tier !== 'free').map((u: { id: string }) => u.id));
  const queue = [...accounts].sort((a, b) => Number(paid.has(b.user_id)) - Number(paid.has(a.user_id)));

  let synced = 0;
  let failed = 0;
  let next = 0;

  async function worker() {
    while (next < queue.length && Date.now() - started < BUDGET_MS - PER_SCRAPE_MS) {
      const acct = queue[next++];
      const ok = await syncPlatformAccount(acct, admin, PER_SCRAPE_MS).catch(() => false);
      if (ok) synced++;
      else failed++;
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Competitors (outlier radar) with whatever time is left: once a day each.
  let compSynced = 0;
  if (Date.now() - started < BUDGET_MS - 60_000) {
    const { data: comps } = await admin
      .from('competitors')
      .select('id, user_id, platform, handle, last_synced_at')
      .or(`last_synced_at.is.null,last_synced_at.lt.${cutoff}`)
      .order('last_synced_at', { ascending: true, nullsFirst: true })
      .limit(200);
    const cq = (comps ?? []) as CompetitorRow[];
    let ci = 0;
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
      while (ci < cq.length && Date.now() - started < BUDGET_MS - PER_SCRAPE_MS) {
        if (await syncCompetitor(cq[ci++], admin, PER_SCRAPE_MS)) compSynced++;
      }
    }));
  }

  return NextResponse.json({
    synced,
    failed,
    competitorsSynced: compSynced,
    due: queue.length,
    leftForNextRun: queue.length - synced - failed,
    seconds: Math.round((Date.now() - started) / 1000),
  });
}
