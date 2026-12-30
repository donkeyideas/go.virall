import { z } from 'zod';
import { handleRoute, parseBody, ApiError } from '../../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { checkHook } from '@govirall/core';
import { getUsage } from '@/lib/usage-limits';
import { deviceFrom, track } from '@/lib/track';

export const maxDuration = 40;

const Input = z.object({
  platform: z.string().min(1).max(30),
  hook: z.string().min(3).max(400),
  caption: z.string().max(5000).optional().nullable(),
});

/**
 * POST /api/score/hook-check
 * AI read of a draft against the principles behind posts that spread
 * (payoff first, curiosity gap, specific proof, emotion, worth saving, one idea),
 * plus the one change that would help most and a rewritten opening line.
 * Free plan: 5 a day; it doesn't use up AI generations. Paid: 50 a day.
 */
export const POST = handleRoute(async ({ req, userId }) => {
  const body = await parseBody(req, Input);
  const admin = createAdminClient();
  const ctx = deviceFrom(req.headers);

  const usage = await getUsage(admin, userId, 'contentGens');
  const perDay = usage.limit < 0 ? 50 : 5;
  const { count } = await admin
    .from('user_events')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('event_name', 'hook_checked')
    .gte('created_at', new Date(Date.now() - 24 * 3600_000).toISOString());
  if ((count ?? 0) >= perDay) {
    throw ApiError.badRequest(
      usage.limit < 0
        ? 'That is 50 hook checks today. More tomorrow.'
        : 'That is 5 hook checks today. Creator gets 50 a day, or come back tomorrow.',
    );
  }

  const result = await checkHook({ platform: body.platform, hook: body.hook, caption: body.caption });
  if (!result) throw ApiError.badRequest('The hook check is busy. Try again in a minute.');

  void track(userId, 'hook_checked', { platform: body.platform, top: result.top.id }, ctx, admin);
  return result;
});
