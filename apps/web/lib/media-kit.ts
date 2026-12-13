import { createAdminClient } from '@govirall/db/admin';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

export type RateCard = { deliverable: string; price: string };

export type KitData = {
  user: { display_name: string | null; handle: string; avatar_url: string | null; bio: string | null };
  kit: {
    headline: string | null;
    long_bio: string | null;
    contact_email: string | null;
    booking_url: string | null;
    rate_cards: RateCard[];
    last_refreshed_at: string | null;
  };
  accounts: { platform: string; handle: string | null; followers: number; engagementRate: number | null; growth30d: number | null }[];
  totalFollowers: number;
  topPosts: { platform: string; caption: string | null; likes: number; comments: number; posted_at: string | null }[];
  updatedAt: string | null;
};

/**
 * Everything the public media kit shows. The numbers come live from synced
 * accounts and stored posts, so a brand always sees current stats (and the
 * creator never has to update a PDF). Null if there's no public kit.
 */
export async function loadKit(handle: string, admin: Admin = createAdminClient()): Promise<KitData | null> {
  const clean = handle.replace(/^@/, '').toLowerCase();
  const { data: user } = await admin.from('users').select('id, display_name, avatar_url, handle, bio').eq('handle', clean).maybeSingle();
  if (!user) return null;
  const { data: kit } = await admin.from('media_kits').select('*').eq('user_id', user.id).eq('public', true).maybeSingle();
  if (!kit) return null;

  const since = new Date(Date.now() - 32 * 86400_000).toISOString();
  const [{ data: accts }, { data: posts }] = await Promise.all([
    admin.from('platform_accounts').select('id, platform, platform_username, follower_count, engagement_rate, last_synced_at').eq('user_id', user.id).eq('sync_status', 'healthy').is('disconnected_at', null),
    admin.from('platform_posts').select('platform, caption, likes, comments, posted_at').eq('user_id', user.id).gte('posted_at', new Date(Date.now() - 60 * 86400_000).toISOString()).order('likes', { ascending: false }).limit(6),
  ]);

  const accounts = [];
  let updatedAt: string | null = null;
  for (const a of accts ?? []) {
    const { data: old } = await admin.from('audience_snapshots').select('follower_count').eq('platform_account_id', a.id).lte('captured_at', since.replace(/T.*/, 'T23:59:59Z')).order('captured_at', { ascending: false }).limit(1).maybeSingle();
    const followers = a.follower_count ?? 0;
    accounts.push({
      platform: a.platform,
      handle: a.platform_username,
      followers,
      // stored as a percentage (e.g. 4.25)
      engagementRate: a.engagement_rate != null ? Number(a.engagement_rate) : null,
      growth30d: old?.follower_count ? followers - old.follower_count : null,
    });
    if (a.last_synced_at && (!updatedAt || a.last_synced_at > updatedAt)) updatedAt = a.last_synced_at;
  }
  accounts.sort((x, y) => y.followers - x.followers);

  return {
    user: { display_name: user.display_name, handle: user.handle, avatar_url: user.avatar_url, bio: user.bio },
    kit: {
      headline: kit.headline,
      long_bio: kit.long_bio,
      contact_email: kit.contact_email,
      booking_url: kit.booking_url,
      rate_cards: Array.isArray(kit.rate_cards) ? kit.rate_cards.filter((r: RateCard) => r && r.deliverable) : [],
      last_refreshed_at: kit.last_refreshed_at,
    },
    accounts,
    totalFollowers: accounts.reduce((s, a) => s + a.followers, 0),
    topPosts: (posts ?? []).slice(0, 3),
    updatedAt,
  };
}
