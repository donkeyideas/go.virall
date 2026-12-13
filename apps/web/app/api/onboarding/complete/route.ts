import { after } from 'next/server';
import { handleRoute } from '../../_lib/handler';
import { createAdminClient } from '@govirall/db/admin';
import { deviceFrom, track } from '@/lib/track';
import { sendWelcomeOnce } from '@/lib/notify';

/** A real IANA zone name, or null. Used for the Morning Brief's "today". */
function validTz(tz: unknown): string | null {
  if (typeof tz !== 'string' || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

export const POST = handleRoute(async ({ req, userId }) => {
  const admin = createAdminClient();
  const body = await req.json().catch(() => ({}));
  const tz = validTz(body?.timezone);

  const { data: existing } = await admin
    .from('users')
    .select('id, onboarded_at')
    .eq('id', userId)
    .maybeSingle();

  if (existing?.onboarded_at) {
    if (tz) await admin.from('users').update({ timezone: tz }).eq('id', userId);
    return { success: true, onboarded_at: existing.onboarded_at };
  }

  if (existing) {
    const { error } = await admin
      .from('users')
      .update({ onboarded_at: new Date().toISOString(), ...(tz ? { timezone: tz } : {}) })
      .eq('id', userId);

    if (error) throw new Error(`Update failed: ${error.message}`);
  } else {
    const { error } = await admin.from('users').insert({
      id: userId,
      email: '',
      display_name: 'User',
      handle: `user_${userId.slice(0, 8)}`,
      onboarded_at: new Date().toISOString(),
      ...(tz ? { timezone: tz } : {}),
    });

    if (error) throw new Error(`Insert failed: ${error.message}`);
  }

  void track(userId, 'onboarding_completed', {}, deviceFrom(req.headers), admin);
  after(() => sendWelcomeOnce(userId, admin));
  return { success: true };
});
