import { handleRoute, parseBody } from '../_lib/handler';
import { ScorePostInput } from '@govirall/api-types';
import { computeViralScore } from '@govirall/core';
import { createAdminClient } from '@govirall/db/admin';

// POST /api/score -- live score computation (no persistence)
export const POST = handleRoute(async ({ req, userId }) => {
  const body = await parseBody(req, ScorePostInput);
  const { data: u } = body.scheduled_at
    ? await createAdminClient().from('users').select('timezone').eq('id', userId).maybeSingle()
    : { data: null };

  const result = computeViralScore({
    platform: body.platform,
    format: body.format,
    hook: body.hook,
    caption: body.caption,
    hashtags: body.hashtags,
    scheduled_at: body.scheduled_at,
    timezone: u?.timezone ?? null,
  });

  return result;
});
