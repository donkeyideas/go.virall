import type { createAdminClient } from '@govirall/db/admin';

type Admin = ReturnType<typeof createAdminClient>;

/**
 * One view of what a user has actually posted: posts synced from their
 * accounts (platform_posts) plus posts they published through Go Virall.
 * The dashboard used to read only the second, so someone posting every day
 * on TikTok saw "you haven't posted in 242 days".
 */
export type ActivityPost = {
  id: string;
  platform: string;
  accountId: string | null;
  caption: string | null;
  published_at: string;
  views: number | null;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
};

export async function loadActivity(admin: Admin, userId: string, opts: { limit?: number; accountIds?: string[] } = {}): Promise<ActivityPost[]> {
  const limit = opts.limit ?? 100;
  let synced = admin
    .from('platform_posts')
    .select('id, platform, caption, posted_at, likes, comments, platform_account_id')
    .eq('user_id', userId)
    .not('posted_at', 'is', null)
    .order('posted_at', { ascending: false })
    .limit(limit);
  if (opts.accountIds?.length) synced = synced.in('platform_account_id', opts.accountIds);
  let own = admin
    .from('posts')
    .select('id, platform, caption, published_at, views, likes, comments, shares, saves, platform_account_id')
    .eq('user_id', userId)
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (opts.accountIds?.length) own = own.in('platform_account_id', opts.accountIds);

  const [a, b] = await Promise.all([synced, own]);
  const out: ActivityPost[] = [];
  for (const p of (a.error ? [] : a.data ?? []) as { id: string; platform: string; caption: string | null; posted_at: string; likes: number | null; comments: number | null; platform_account_id: string | null }[]) {
    out.push({ id: p.id, platform: p.platform, accountId: p.platform_account_id, caption: p.caption, published_at: p.posted_at, views: null, likes: p.likes ?? 0, comments: p.comments ?? 0, shares: 0, saves: 0 });
  }
  for (const p of (b.data ?? []) as { id: string; platform: string; caption: string | null; published_at: string; views: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null; platform_account_id: string | null }[]) {
    out.push({ id: p.id, platform: p.platform, accountId: p.platform_account_id, caption: p.caption, published_at: p.published_at, views: p.views, likes: p.likes ?? 0, comments: p.comments ?? 0, shares: p.shares ?? 0, saves: p.saves ?? 0 });
  }
  return out.sort((x, y) => Date.parse(y.published_at) - Date.parse(x.published_at)).slice(0, limit);
}

export function daysSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 86400_000));
}

type Snap = { platform_account_id: string | null; follower_count: number | null; captured_at: string };

/**
 * Total followers per day across accounts. Each account's last known count is
 * carried forward to days it wasn't synced, and its first count is carried back
 * to days before it was tracked. Summing raw snapshots per day (what the pages
 * did) made a day where only the small accounts synced look like a 100% drop,
 * and a newly connected account look like growth.
 */
export function dailyFollowerTotals(snaps: Snap[], onlyAccounts?: Set<string>): { date: string; followers: number }[] {
  const byAcct = new Map<string, Map<string, number>>();
  const days = new Set<string>();
  for (const s of [...snaps].sort((a, b) => a.captured_at.localeCompare(b.captured_at))) {
    const id = s.platform_account_id ?? 'unknown';
    if (onlyAccounts && !onlyAccounts.has(id)) continue;
    const day = s.captured_at.slice(0, 10);
    days.add(day);
    if (!byAcct.has(id)) byAcct.set(id, new Map());
    byAcct.get(id)!.set(day, s.follower_count ?? 0); // latest snapshot of the day wins
  }
  const ordered = [...days].sort();
  const totals = ordered.map(() => 0);
  for (const perDay of byAcct.values()) {
    const first = ordered.findIndex((d) => perDay.has(d));
    let last = perDay.get(ordered[first]) ?? 0;
    ordered.forEach((d, i) => {
      if (perDay.has(d)) last = perDay.get(d)!;
      totals[i] += i < first ? perDay.get(ordered[first])! : last;
    });
  }
  return ordered.map((date, i) => ({ date, followers: totals[i] }));
}
