import { handleRoute, parseBody, ApiError } from '../../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { calcEngagement, previewScore } from '@govirall/core';
import { scrapeWithRetry } from '@/lib/scrape-with-retry';
import { recomputeSmo } from '@/lib/recompute-smo';
import { z } from 'zod';
import { deviceFrom, track } from '@/lib/track';

export const maxDuration = 40;

const AddPlatformInput = z.object({
  platform: z.enum(['instagram', 'tiktok', 'youtube', 'linkedin', 'x', 'facebook', 'twitch']),
  username: z.string().min(1).max(200),
});

/**
 * POST /api/platforms/add
 * Add a platform by username — scrapes public profile data.
 */
export const POST = handleRoute(async ({ req, userId }) => {
  const { platform, username } = await parseBody(req, AddPlatformInput);

  const admin = createAdminClient();
  const ctx = deviceFrom(req.headers);

  // Check account limit based on subscription tier
  const [{ count: currentCount }, { data: userRow }] = await Promise.all([
    admin.from('platform_accounts').select('*', { count: 'exact', head: true }).eq('user_id', userId).neq('sync_status', 'disconnected'),
    admin.from('users').select('subscription_tier, free_platform_override').eq('id', userId).single(),
  ]);
  const tier = userRow?.subscription_tier ?? 'free';
  const { data: planRow } = await admin.from('subscription_plans').select('max_platforms').eq('tier', tier).single();
  let maxAccounts = planRow?.max_platforms ?? 1;
  if (tier === 'free' && userRow?.free_platform_override != null) {
    maxAccounts = Math.max(maxAccounts, userRow.free_platform_override);
  }
  if (maxAccounts !== -1 && (currentCount ?? 0) >= maxAccounts) {
    void track(userId, 'limit_reached', { resource: 'platforms', limit: maxAccounts, tier }, ctx, admin);
    // 402 LIMIT_REACHED opens the upgrade prompt on the web.
    throw new ApiError(
      402,
      'LIMIT_REACHED',
      `Your ${tier} plan allows up to ${maxAccounts} connected account${maxAccounts === 1 ? '' : 's'}. Upgrade to add more.`,
      { resource: 'platforms', limit: maxAccounts, used: currentCount ?? 0, tier },
    );
  }

  // Scrape public profile: one retry on a quick failure, 25s total.
  const profile = await scrapeWithRetry(platform, username, 25_000);
  if (!profile) {
    void track(userId, 'account_connect_failed', { platform, reason: 'not_found_or_blocked' }, ctx, admin);
    // Show cleaned handle in error, not the raw URL
    const cleanHandle = username.replace(/^@/, '').replace(/^https?:\/\/[^/]+\//, '').replace(/\/$/, '') || username;
    throw ApiError.badRequest(
      `Could not find @${cleanHandle} on ${platform}. Check the username and try again.`,
    );
  }

  // Calculate engagement from scraped posts
  const engagement = calcEngagement(profile.recentPosts, profile.followersCount);

  // Check if this account already exists (avoids ON CONFLICT issues)
  const { data: existing } = await admin
    .from('platform_accounts')
    .select('id')
    .eq('user_id', userId)
    .eq('platform', platform)
    .eq('platform_user_id', profile.handle)
    .maybeSingle();

  const fields = {
    platform_username: profile.handle,
    platform_display_name: profile.displayName,
    avatar_url: profile.avatarUrl || null,
    platform_bio: profile.bio || null,
    follower_count: profile.followersCount ?? null,
    following_count: profile.followingCount ?? null,
    post_count: profile.postsCount ?? null,
    verified: profile.verified,
    engagement_rate: engagement.engagementRate ?? null,
    sync_status: 'healthy' as const,
    disconnected_at: null,
    updated_at: new Date().toISOString(),
  };

  let data, error;
  if (existing) {
    // Update existing account
    ({ data, error } = await admin
      .from('platform_accounts')
      .update(fields)
      .eq('id', existing.id)
      .select('id, platform, platform_username, platform_display_name, avatar_url, platform_bio, follower_count, post_count, sync_status')
      .single());
  } else {
    // Insert new account
    ({ data, error } = await admin
      .from('platform_accounts')
      .insert({
        user_id: userId,
        platform,
        platform_user_id: profile.handle,
        access_token: '__scraped__',
        scopes: [],
        connected_at: new Date().toISOString(),
        ...fields,
      })
      .select('id, platform, platform_username, platform_display_name, avatar_url, platform_bio, follower_count, post_count, sync_status')
      .single());
  }

  if (error) throw ApiError.badRequest(error.message);

  void track(userId, 'account_connected', { platform, followers: profile.followersCount ?? null, isNew: !existing }, ctx, admin);

  // First data point now, so the growth chart isn't empty until two daily syncs
  // have run (finding B7). Needs the widened column from migration 024 for
  // engagement of 10% or more; a failure here never blocks the connect.
  const { error: snapErr } = await admin.from('audience_snapshots').insert({
    user_id: userId,
    platform_account_id: data!.id,
    follower_count: profile.followersCount ?? 0,
    following_count: profile.followingCount ?? 0,
    post_count: profile.postsCount ?? 0,
    engagement_rate: engagement.engagementRate ?? null,
  });
  if (snapErr) console.warn('[platforms/add] first snapshot failed:', snapErr.message);

  // The onboarding reveal shows this right away.
  const preview = previewScore(profile, platform);

  // Compute SMO score for this account in background (don't block the response)
  recomputeSmo(userId, data!.id, admin).catch(() => {});

  return {
    account: data,
    profile: {
      displayName: profile.displayName,
      bio: profile.bio,
      followersCount: profile.followersCount,
      followingCount: profile.followingCount,
      postsCount: profile.postsCount,
      verified: profile.verified,
      engagementRate: engagement.engagementRate,
      recentPostsCount: profile.recentPosts.length,
    },
    preview: {
      score: preview.score,
      confidence: preview.confidence,
      stats: preview.stats,
      issues: preview.issues.slice(0, 3).map((i) => ({ title: i.title, detail: i.detail })),
      strength: preview.strength,
    },
  };
});

