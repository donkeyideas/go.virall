import { handleRoute, parseBody, ApiError } from '@/app/api/_lib/handler';
import { z } from 'zod';
import { CLIENT_EVENTS, deviceFrom, track, type EventName } from '@/lib/track';

/**
 * POST /api/events — client-side funnel events (web and app).
 * Only CLIENT_EVENTS are accepted; everything else is tracked on the server
 * where it happens, so it can't be faked or double-counted from the client.
 */
const Input = z.object({
  event: z.string().min(1).max(64),
  properties: z.record(z.string(), z.unknown()).optional(),
});

export const POST = handleRoute(async ({ req, userId }) => {
  const body = await parseBody(req, Input);
  if (!CLIENT_EVENTS.includes(body.event as EventName)) {
    throw ApiError.badRequest('Unknown event');
  }
  // Keep properties small: a handful of flat values.
  const props = Object.fromEntries(
    Object.entries(body.properties ?? {})
      .slice(0, 10)
      .map(([k, v]) => [k.slice(0, 40), typeof v === 'string' ? v.slice(0, 120) : typeof v === 'number' || typeof v === 'boolean' ? v : null]),
  );
  await track(userId, body.event as EventName, props, deviceFrom(req.headers));
  return { ok: true };
});
