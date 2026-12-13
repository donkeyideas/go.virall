import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { AudienceClient } from './audience-client';
import { findOutliers } from '@/lib/competitor-sync';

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
    // Latest 90 snapshots, put back in time order below.
    admin
      .from('audience_snapshots')
      .select('platform_account_id, follower_count, captured_at')
      .eq('user_id', userId)
      .order('captured_at', { ascending: false })
      .limit(90),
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

  const theme = profileRes.data?.theme ?? 'glassmorphic';
  const platforms = platformsRes.data ?? [];
  const snapshots = [...(snapshotsRes.data ?? [])].reverse();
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
