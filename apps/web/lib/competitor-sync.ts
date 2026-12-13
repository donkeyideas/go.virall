import { calcEngagement } from '@govirall/core';
import { scrapeWithRetry } from './scrape-with-retry';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

export type CompetitorRow = { id: string; user_id: string; platform: string; handle: string };

function toIso(ts: string | number | null | undefined): string | null {
  if (ts == null || ts === '') return null;
  const n = typeof ts === 'number' ? ts : /^\d+$/.test(ts) ? Number(ts) : NaN;
  const d = Number.isFinite(n) ? new Date(n < 1e12 ? n * 1000 : n) : new Date(ts as string);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Fetch a competitor's public profile and recent posts (finding C6: adding a
 * competitor used to save the handle and never fetch a number). Feeds the
 * outlier radar: their posts that beat their own normal.
 * Returns true on success. Never throws.
 */
export async function syncCompetitor(comp: CompetitorRow, admin: Admin, budgetMs = 25_000): Promise<boolean> {
  const now = new Date().toISOString();
  const profile = await scrapeWithRetry(comp.platform, comp.handle, budgetMs).catch(() => null);
  if (!profile) {
    await admin.from('competitors').update({ sync_error: 'Could not reach this profile', last_synced_at: now }).eq('id', comp.id);
    return false;
  }

  const posts = (profile.recentPosts ?? []).filter((p) => p && p.id);
  const inter = posts.map((p) => (p.likesCount ?? 0) + (p.commentsCount ?? 0));
  const eng = calcEngagement(profile.recentPosts, profile.followersCount);

  await admin
    .from('competitors')
    .update({
      display_name: profile.displayName || null,
      avatar_url: profile.avatarUrl || null,
      follower_count: profile.followersCount ?? null,
      engagement_rate: eng.engagementRate ?? null,
      median_interactions: Math.round(median(inter)),
      last_synced_at: now,
      sync_error: null,
    })
    .eq('id', comp.id);

  if (posts.length) {
    await admin.from('competitor_posts').upsert(
      posts.map((p) => ({
        competitor_id: comp.id,
        user_id: comp.user_id,
        external_id: String(p.id),
        caption: p.caption ? String(p.caption).slice(0, 2200) : null,
        image_url: p.imageUrl || null,
        is_video: !!p.isVideo,
        posted_at: toIso(p.timestamp),
        likes: Math.max(0, Math.round(p.likesCount ?? 0)),
        comments: Math.max(0, Math.round(p.commentsCount ?? 0)),
        last_seen_at: now,
      })),
      { onConflict: 'competitor_id,external_id' },
    );
  }

  // One snapshot a day (table has a unique index per day).
  const today = now.slice(0, 10);
  await admin.from('competitor_snapshots').delete().eq('competitor_id', comp.id).gte('captured_at', `${today}T00:00:00Z`);
  await admin.from('competitor_snapshots').insert({
    competitor_id: comp.id,
    follower_count: profile.followersCount ?? 0,
    engagement_rate: eng.engagementRate ?? null,
  });
  return true;
}

export type Outlier = {
  competitorId: string;
  handle: string;
  platform: string;
  caption: string | null;
  likes: number;
  comments: number;
  postedAt: string | null;
  multiple: number;
  url: string | null;
};

/**
 * Competitor posts doing at least `minMultiple` times that account's normal,
 * posted in the last `days` days. Best first.
 */
export async function findOutliers(userId: string, admin: Admin, opts: { days?: number; minMultiple?: number; limit?: number } = {}): Promise<Outlier[]> {
  const { days = 21, minMultiple = 2, limit = 6 } = opts;
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const { data: comps, error } = await admin.from('competitors').select('id, handle, platform, median_interactions').eq('user_id', userId);
  if (error || !comps?.length) return [];
  const byId = new Map<string, { handle: string; platform: string; median_interactions: number | null }>(comps.map((c: { id: string; handle: string; platform: string; median_interactions: number | null }) => [c.id, c]));
  const { data: posts } = await admin
    .from('competitor_posts')
    .select('competitor_id, external_id, caption, likes, comments, posted_at')
    .eq('user_id', userId)
    .gte('posted_at', since)
    .limit(400);
  const out: Outlier[] = [];
  for (const p of posts ?? []) {
    const c = byId.get(p.competitor_id);
    const med = c?.median_interactions ?? 0;
    if (!c || med <= 0) continue;
    const multiple = Math.round(((p.likes + p.comments) / med) * 10) / 10;
    if (multiple < minMultiple) continue;
    out.push({
      competitorId: p.competitor_id,
      handle: c.handle,
      platform: c.platform,
      caption: p.caption,
      likes: p.likes,
      comments: p.comments,
      postedAt: p.posted_at,
      multiple,
      url: postUrl(c.platform, c.handle, p.external_id),
    });
  }
  return out.sort((a, b) => b.multiple - a.multiple).slice(0, limit);
}

function postUrl(platform: string, handle: string, id: string): string | null {
  if (platform === 'youtube') return /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
  if (platform === 'tiktok') return /^\d+$/.test(id) ? `https://www.tiktok.com/@${handle}/video/${id}` : null;
  if (platform === 'instagram') return /^[\w-]{6,14}$/.test(id) && !/^\d+$/.test(id) ? `https://www.instagram.com/p/${id}/` : `https://www.instagram.com/${handle}/`;
  return null;
}
