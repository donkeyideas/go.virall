import { handleRoute, parseBody } from '../../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { z } from 'zod';

const Input = z.object({
  token: z.string().min(10).max(200).regex(/^(ExponentPushToken|ExpoPushToken)\[.+\]$/, 'Not an Expo push token'),
  platform: z.enum(['ios', 'android']),
});

/**
 * POST /api/push/register   { token, platform }
 * Stores the app's Expo push token. A token moves to whoever signed in last
 * on that device.
 * DELETE /api/push/register { token } on sign-out.
 */
export const POST = handleRoute(async ({ req, userId }) => {
  const { token, platform } = await parseBody(req, Input);
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { error } = await admin
    .from('push_tokens')
    .upsert({ token, user_id: userId, platform, last_seen_at: now }, { onConflict: 'token' });
  if (error) return { registered: false };
  return { registered: true };
});

export const DELETE = handleRoute(async ({ req, userId }) => {
  const body = await req.json().catch(() => ({}));
  if (typeof body?.token === 'string') {
    await createAdminClient().from('push_tokens').delete().eq('token', body.token).eq('user_id', userId);
  }
  return { removed: true };
});
