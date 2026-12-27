import { handleRoute, ApiError } from '../../_lib/handler';
import { dailyFollowerTotals } from '@/lib/activity';

// GET /api/audience/growth -- 90-day audience growth, one row per day.
// Without platformAccountId it returns the total across connected accounts
// (it used to return every raw snapshot of every account, which the app
// plotted as one line jumping between accounts).
export const GET = handleRoute(async ({ req, userId, supabase }) => {
  const platformAccountId = req.nextUrl.searchParams.get('platformAccountId');

  let q = supabase
    .from('audience_snapshots')
    .select('platform_account_id, follower_count, engagement_rate, captured_at')
    .eq('user_id', userId)
    .gte('captured_at', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
    .order('captured_at', { ascending: true })
    .limit(5000);

  if (platformAccountId) q = q.eq('platform_account_id', platformAccountId);

  const { data, error } = await q;
  if (error) throw ApiError.badRequest(error.message);
  const snaps = (data ?? []) as { platform_account_id: string; follower_count: number | null; engagement_rate: number | null; captured_at: string }[];

  let only: Set<string> | undefined;
  if (!platformAccountId) {
    const { data: accts } = await supabase.from('platform_accounts').select('id, sync_status').eq('user_id', userId);
    only = new Set((accts ?? []).filter((a: { sync_status: string }) => a.sync_status === 'healthy').map((a: { id: string }) => a.id));
  }

  // Average engagement per day. Stored as a percent; the app multiplies by 100, so send a fraction.
  const eng = new Map<string, number[]>();
  for (const s of snaps) {
    if (only && !only.has(s.platform_account_id)) continue;
    const r = Number(s.engagement_rate);
    if (r > 0) {
      const d = s.captured_at.slice(0, 10);
      eng.set(d, [...(eng.get(d) ?? []), r]);
    }
  }

  return dailyFollowerTotals(snaps, only).map((d) => {
    const e = eng.get(d.date);
    return {
      captured_at: `${d.date}T12:00:00Z`,
      follower_count: d.followers,
      engagement_rate: e ? e.reduce((a, b) => a + b, 0) / e.length / 100 : 0,
    };
  });
});
