import { handleRoute, parseBody, ApiError } from '../../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { AddCompetitorInput } from '@govirall/api-types';
import { syncCompetitor } from '@/lib/competitor-sync';

export const maxDuration = 40;

// GET /api/audience/competitors
export const GET = handleRoute(async ({ userId }) => {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('competitors')
    .select('*')
    .eq('user_id', userId)
    .order('added_at', { ascending: false });

  if (error) throw ApiError.badRequest(error.message);

  return data ?? [];
});

// POST /api/audience/competitors
export const POST = handleRoute(async ({ req, userId }) => {
  const body = await parseBody(req, AddCompetitorInput);

  const handle = body.handle.replace(/^@/, '');

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('competitors')
    .insert({
      user_id: userId,
      platform: body.platform,
      platform_user_id: handle,
      handle,
      label: body.label,
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') throw ApiError.badRequest(`You're already tracking @${handle} on ${body.platform}.`);
    throw ApiError.badRequest(error.message);
  }

  // Fetch their numbers and posts right away so the radar isn't empty.
  const synced = await syncCompetitor({ id: data.id, user_id: userId, platform: body.platform, handle }, admin);
  const { data: fresh } = await admin.from('competitors').select('*').eq('id', data.id).single();
  return { ...(fresh ?? data), synced };
});
