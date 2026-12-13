import { handleRoute } from '../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { getOrBuildBrief } from '@/lib/brief';
import { deviceFrom, track } from '@/lib/track';

export const maxDuration = 40;

/**
 * GET /api/brief
 * Today's Morning Brief for the signed-in user (built on first request of the
 * day, then cached in `briefs`). Opening it is tracked for the funnel.
 */
export const GET = handleRoute(async ({ req, userId }) => {
  const admin = createAdminClient();
  const { brief, id } = await getOrBuildBrief(userId, admin);
  if (id) {
    await admin.from('briefs').update({ opened_at: new Date().toISOString() }).eq('id', id).is('opened_at', null);
  }
  const from = req.nextUrl.searchParams.get('from');
  void track(userId, 'brief_opened', { from }, deviceFrom(req.headers), admin);
  return { brief };
});
