import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { AudienceClient } from './audience-client';
import { findOutliers } from '@/lib/competitor-sync';
import { dailyFollowerTotals } from '@/lib/activity';

export default async function AudiencePage() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userId = user!.id;
  const admin = createAdminClient();

  const since30 = new Date(Date.now() - 30 * 86400000).toISOString();
  const [profileRes, platformsRes, snapshotsRes, competitorsRes, postsRes, outliers] = await Promise.all([
    admin
      .from('users')
      .select('theme')
      .eq('id', userId)
      .single(),
    admin
      .from('platform_accounts_safe')
      .select('id, platform, platform_username, follower_count, sync_status')
      .eq('user_id', userId),
    // 90 days of snapshots for every account, combined into one total per day below.
    admin
      .from('audience_snapshots')
      .select('platform_account_id, follower_count, captured_at')
      .eq('user_id', userId)
      .gte('captured_at', new Date(Date.now() - 90 * 86400000).toISOString())
      .order('captured_at', { ascending: false })
      .limit(5000),
    admin
      .from('competitors')
      .select('id, platform, handle, label, follower_count, engagement_rate, added_at')
      .eq('user_id', userId)
      .order('added_at', { ascending: false }),
    admin
      .from('platform_posts')
      .select('caption, likes, comments, posted_at, platform')
      .eq('user_id', userId)
      .order('posted_at', { ascending: false, nullsFirst: false })
      .limit(60),
    findOutliers(userId, admin),
  ]);

  const theme = 'neon-editorial'; // one design; light/dark comes from data-mode
  const platforms = platformsRes.data ?? [];
  const healthy = new Set(platforms.filter((p) => p.sync_status === 'healthy').map((p) => p.id as string));
  // One total per day (it used to show the first and last raw snapshot, of whichever accounts, so 0 to 0).
  const snapshots = dailyFollowerTotals(snapshotsRes.data ?? [], healthy).map((d) => ({ platform_account_id: 'all', follower_count: d.followers, captured_at: `${d.date}T12:00:00Z` }));
  const competitors = competitorsRes.data ?? [];

  // Best posts in the last 30 days, compared with the typical post.
  const posts = postsRes.data ?? [];
  const inter = (p: { likes: number; comments: number }) => (p.likes ?? 0) + (p.comments ?? 0);
  const sorted = posts.map(inter).sort((a, b) => a - b);
  const med = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const topPosts = posts
    .filter((p) => p.posted_at && p.posted_at >= since30)
    .sort((a, b) => inter(b) - inter(a))
    .slice(0, 3)
    .map((p) => ({ ...p, multiple: posts.length >= 5 && med > 0 ? Math.round((inter(p) / med) * 10) / 10 : null }));

  const connectedPlatforms = platforms.filter((p) => p.sync_status === 'healthy');
  const totalFollowers = connectedPlatforms.reduce((sum, p) => sum + (p.follower_count ?? 0), 0);

  return (
    <AudienceClient
      theme={theme}
      connectedPlatforms={connectedPlatforms}
      totalFollowers={totalFollowers}
      topPosts={topPosts}
      snapshots={snapshots}
      competitors={competitors}
      outliers={outliers}
    />
  );
}
