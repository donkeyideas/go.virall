import { handleRoute, parseBody, ApiError } from '../../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { syncPlatformAccount } from '@/lib/sync-account';
import { z } from 'zod';

export const maxDuration = 40;

const RefreshInput = z.object({
  platformAccountId: z.string().uuid(),
});

/**
 * POST /api/platforms/refresh
 * Re-scrape a single platform account and update all metrics.
 * Uses the shared sync (lib/sync-account.ts): posts are stored, and a failed
 * scrape backs off instead of marking the account 'error' forever.
 */
export const POST = handleRoute(async ({ req, userId }) => {
  const { platformAccountId } = await parseBody(req, RefreshInput);
  const admin = createAdminClient();

  const { data: account } = await admin
    .from('platform_accounts')
    .select('id, user_id, platform, platform_username, platform_user_id, sync_status')
    .eq('id', platformAccountId)
    .eq('user_id', userId)
    .neq('sync_status', 'disconnected')
    .single();

  if (!account) throw ApiError.notFound('Account not found or disconnected');

  const result = await syncPlatformAccount(account, admin, 30_000);
  if (!result) {
    const handle = account.platform_username || account.platform_user_id;
    throw ApiError.badRequest(`Couldn't reach @${handle} on ${account.platform} right now. Your numbers are kept and we'll retry automatically.`);
  }

  const { data: updated } = await admin
    .from('platform_accounts')
    .select('id, platform, platform_username, platform_display_name, avatar_url, follower_count, following_count, post_count, verified, sync_status')
    .eq('id', platformAccountId)
    .single();

  return {
    account: updated,
    engagementRate: result.engagementRate,
    syncedAt: result.syncedAt,
  };
});
