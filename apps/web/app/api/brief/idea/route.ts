import { handleRoute, ApiError } from '../../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { newIdeaFor } from '@/lib/another-idea';

export const maxDuration = 40;

/** POST /api/brief/idea -- "Give me another idea" from the app. */
export const POST = handleRoute(async ({ userId }) => {
  const r = await newIdeaFor(createAdminClient(), userId);
  if ('error' in r && r.error) throw ApiError.badRequest(r.error);
  return r;
});
