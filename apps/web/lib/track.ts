// Server only: uses the service-role client.
import { createAdminClient } from '@govirall/db/admin';

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Product events, written to public.user_events. These are the funnel:
 * read them in Admin > Funnel or straight from the table.
 *
 * Server-side events are tracked where the thing actually happens, so they
 * count web and app alike. Client-only moments (paywall_viewed, upgrade_clicked)
 * come in through POST /api/events, which only accepts CLIENT_EVENTS.
 */
export const EVENTS = [
  'signed_up', // written by the signup trigger (migration 023)
  'onboarding_completed',
  'account_connected',
  'account_connect_failed',
  'content_generated',
  'chat_message_sent',
  'draft_saved',
  'limit_reached',
  'paywall_viewed',
  'upgrade_clicked',
  'checkout_started',
  'subscribed',
  'subscription_canceled',
  'payment_failed',
  'brief_opened',
  'brief_sent',
  'hook_checked',
] as const;
export type EventName = (typeof EVENTS)[number];

export const CLIENT_EVENTS: readonly EventName[] = ['paywall_viewed', 'upgrade_clicked'];

export type TrackContext = { device?: 'web' | 'ios' | 'android' | 'server'; userAgent?: string | null };

/** Fire-and-forget. Never throws and never blocks the request on failure. */
export async function track(
  userId: string | null,
  event: EventName,
  properties: Record<string, unknown> = {},
  ctx: TrackContext = {},
  admin: Admin = createAdminClient(),
): Promise<void> {
  try {
    const { error } = await admin.from('user_events').insert({
      user_id: userId,
      event_name: event,
      properties,
      device: ctx.device ?? 'server',
      user_agent: ctx.userAgent ? ctx.userAgent.slice(0, 300) : null,
    });
    if (error) console.warn('[track] insert failed', event, error.message);
  } catch (err) {
    console.warn('[track] failed', event, err);
  }
}

/** Device from the request: the app sends X-Client: ios|android; everything else is web. */
export function deviceFrom(headers: Headers): TrackContext {
  const c = headers.get('x-client');
  const device = c === 'ios' || c === 'android' ? c : 'web';
  return { device, userAgent: headers.get('user-agent') };
}

/** Marks the user active. Throttled in SQL: writes at most once every 10 minutes. */
export async function touchLastSeen(userId: string, admin: Admin = createAdminClient()): Promise<boolean> {
  try {
    const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data } = await admin
      .from('users')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('id', userId)
      .or(`last_seen_at.is.null,last_seen_at.lt.${cutoff}`)
      .select('id');
    // true = first activity in 10+ minutes (a new visit)
    return Array.isArray(data) && data.length > 0;
  } catch {
    // never block a request on this
    return false;
  }
}

/**
 * Record activity and, on a new visit, refresh any of the user's accounts not
 * synced in 12h. Run inside after() so it never delays the response. This is
 * what keeps numbers fresh for active users on a daily-only cron.
 */
export async function onVisit(userId: string, admin: Admin = createAdminClient()): Promise<void> {
  const fresh = await touchLastSeen(userId, admin);
  if (!fresh) return;
  const { refreshStaleAccounts } = await import('./sync-account');
  await refreshStaleAccounts(userId, admin).catch(() => {});
}
