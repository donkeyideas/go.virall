import { handleRoute } from '../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { buildTodayData } from '@/lib/today-data';

export const maxDuration = 40;

/** GET /api/today?account=<id> -- the Today screen for the app, same data as the website. */
export const GET = handleRoute(async ({ req, userId }) => {
  return buildTodayData(createAdminClient(), userId, req.nextUrl.searchParams.get('account'));
});
