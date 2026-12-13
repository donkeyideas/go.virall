import { calcEngagement, type ScrapedProfile, type ScrapedPost } from '@govirall/core';
import { recomputeSmo } from './recompute-smo';
import { scrapeWithRetry } from './scrape-with-retry';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

export interface SyncableAccount {
  id: string;
  user_id: string;
  platform: string;
  platform_username: string | null;
  platform_user_id: string | null;
  sync_failures?: number | null;
}

export interface SyncResult {
  profile: ScrapedProfile;
  engagementRate: number | null;
  syncedAt: string;
  postsStored: number;
}

/** Hours to wait before the next try after `failures` failures in a row: 1, 2, 4 ... capped at 48. */
export function backoffHours(failures: number): number {
  return Math.min(48, 2 ** Math.max(0, failures - 1));
}

/** A post's timestamp as ISO, whether the scraper gave ISO, unix seconds or unix ms. */
function toIso(ts: string | number | null | undefined): string | null {
  if (ts == null || ts === '') return null;
  const n = typeof ts === 'number' ? ts : /^\d+$/.test(ts) ? Number(ts) : NaN;
  const d = Number.isFinite(n) ? new Date(n < 1e12 ? n * 1000 : n) : new Date(ts as string);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Keep the posts the scrape already returned (finding C3). One row per post,
 * updated in place, plus a likes/comments snapshot at most once every ~20h so
 * we can see how a post grows. Best-effort: a failure here never fails the sync.
 */
async function storePosts(acct: SyncableAccount, posts: ScrapedPost[], admin: Admin, now: string): Promise<number> {
  const rows = posts
    .filter((p) => p && p.id)
    .map((p) => ({
      user_id: acct.user_id,
      platform_account_id: acct.id,
      platform: acct.platform,
      external_id: String(p.id),
      caption: p.caption ? String(p.caption).slice(0, 2200) : null,
      image_url: p.imageUrl || null,
      is_video: !!p.isVideo,
      posted_at: toIso(p.timestamp),
      likes: Math.max(0, Math.round(p.likesCount ?? 0)),
      comments: Math.max(0, Math.round(p.commentsCount ?? 0)),
      last_seen_at: now,
    }));
  if (!rows.length) return 0;

  try {
    const { data: before } = await admin
      .from('platform_posts')
      .select('external_id, last_seen_at')
      .eq('platform_account_id', acct.id)
      .in('external_id', rows.map((r) => r.external_id));
    const lastSeen = new Map<string, string>((before ?? []).map((b: { external_id: string; last_seen_at: string }) => [b.external_id, b.last_seen_at]));

    const { data: saved, error } = await admin
      .from('platform_posts')
      .upsert(rows, { onConflict: 'platform_account_id,external_id' })
      .select('id, external_id, likes, comments');
    if (error || !saved) return 0;

    const cutoff = Date.parse(now) - 20 * 3600_000;
    const snaps = saved
      .filter((s: { external_id: string }) => {
        const prev = lastSeen.get(s.external_id);
        return !prev || Date.parse(prev) < cutoff;
      })
      .map((s: { id: string; likes: number; comments: number }) => ({ post_id: s.id, likes: s.likes, comments: s.comments, captured_at: now }));
    if (snaps.length) await admin.from('platform_post_snapshots').insert(snaps);
    return saved.length;
  } catch {
    return 0;
  }
}

/**
 * Re-scrape a single platform account and refresh everything: counts,
 * engagement, bio/avatar, the posts themselves, today's audience snapshot and
 * the account score.
 *
 * Shared by the sync button (/api/platforms/sync), single refresh
 * (/api/platforms/refresh), the dashboard stale-refresh and the cron.
 *
 * A failure never strands the account: it stays 'healthy', sync_failures goes
 * up and next_sync_at is pushed out (1h, 2h, 4h ... 48h). The old code set
 * 'error' on a manual refresh and the cron only picked 'healthy' accounts, so
 * one bad scrape stopped an account from ever syncing again.
 *
 * Returns the result on success, false on failure. Never throws.
 */
export async function syncPlatformAccount(
  acct: SyncableAccount,
  admin: Admin,
  budgetMs = 25_000,
): Promise<SyncResult | false> {
  const handle = acct.platform_username || acct.platform_user_id;
  if (!handle) return false;

  const profile = await scrapeWithRetry(acct.platform, handle, budgetMs).catch(() => null);
  const now = new Date().toISOString();

  if (!profile) {
    let failures = (acct.sync_failures ?? 0) + 1;
    if (acct.sync_failures == null) {
      const { data } = await admin.from('platform_accounts').select('sync_failures').eq('id', acct.id).maybeSingle();
      failures = (data?.sync_failures ?? 0) + 1;
    }
    const next = new Date(Date.now() + backoffHours(failures) * 3600_000).toISOString();
    const r = await admin
      .from('platform_accounts')
      .update({ sync_error: 'Scrape failed or timed out', sync_failures: failures, next_sync_at: next, updated_at: now })
      .eq('id', acct.id);
    if (r.error) {
      // 025 not run yet: old columns only.
      await admin.from('platform_accounts').update({ sync_error: 'Scrape failed or timed out', updated_at: now }).eq('id', acct.id);
    }
    return false;
  }

  const engagement = calcEngagement(profile.recentPosts, profile.followersCount);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fields: Record<string, any> = {
    follower_count: profile.followersCount ?? null,
    following_count: profile.followingCount ?? null,
    post_count: profile.postsCount ?? null,
    platform_display_name: profile.displayName,
    avatar_url: profile.avatarUrl || null,
    platform_bio: profile.bio || null,
    verified: profile.verified,
    engagement_rate: engagement.engagementRate ?? null,
    sync_status: 'healthy',
    sync_error: null,
    sync_failures: 0,
    next_sync_at: null,
    last_synced_at: now,
    updated_at: now,
  };

  let { error } = await admin.from('platform_accounts').update(fields).eq('id', acct.id);
  if (error) {
    delete fields.sync_failures;
    delete fields.next_sync_at;
    ({ error } = await admin.from('platform_accounts').update(fields).eq('id', acct.id));
  }
  if (error) {
    delete fields.engagement_rate;
    ({ error } = await admin.from('platform_accounts').update(fields).eq('id', acct.id));
    if (error) return false;
  }

  const postsStored = await storePosts(acct, profile.recentPosts ?? [], admin, now);

  // Today's audience snapshot (delete-then-insert to satisfy daily uniqueness).
  const today = now.split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  await admin
    .from('audience_snapshots')
    .delete()
    .eq('platform_account_id', acct.id)
    .gte('captured_at', today + 'T00:00:00Z')
    .lt('captured_at', tomorrow + 'T00:00:00Z');

  await admin.from('audience_snapshots').insert({
    user_id: acct.user_id,
    platform_account_id: acct.id,
    follower_count: profile.followersCount ?? 0,
    following_count: profile.followingCount ?? 0,
    post_count: profile.postsCount ?? 0,
    engagement_rate: engagement.engagementRate ?? null,
  });

  await recomputeSmo(acct.user_id, acct.id, admin).catch(() => {});
  return { profile, engagementRate: engagement.engagementRate ?? null, syncedAt: now, postsStored };
}

/**
 * Accounts of this user not synced in `staleHours`, refreshed in the
 * background (called via after() from the dashboard layout). Respects backoff.
 */
export async function refreshStaleAccounts(userId: string, admin: Admin, staleHours = 12): Promise<void> {
  const cutoff = new Date(Date.now() - staleHours * 3600_000).toISOString();
  const nowIso = new Date().toISOString();
  const res = await admin
    .from('platform_accounts')
    .select('id, user_id, platform, platform_username, platform_user_id, sync_failures, next_sync_at')
    .eq('user_id', userId)
    .eq('sync_status', 'healthy')
    .is('disconnected_at', null)
    .or(`last_synced_at.is.null,last_synced_at.lt.${cutoff}`)
    .limit(4);
  if (res.error) return;
  const due = (res.data ?? []).filter((a: { next_sync_at: string | null }) => !a.next_sync_at || a.next_sync_at <= nowIso);
  await Promise.allSettled(due.map((a: SyncableAccount) => syncPlatformAccount(a, admin, 20_000)));
}
