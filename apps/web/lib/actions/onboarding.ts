'use server';

import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { after } from 'next/server';
import { track } from '@/lib/track';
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

export async function completeOnboarding(data: {
  theme: string;
  mission: string;
  timezone?: string;
}) {
  // 1. Verify authenticated
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const { theme, mission } = data;
  const admin = createAdminClient();

  // 2. Check if user row exists
  const { data: existing } = await admin
    .from('users')
    .select('id, handle, onboarded_at')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) {
    // Row exists — just update the fields we need
    const { error } = await admin
      .from('users')
      .update({
        theme: theme || 'glassmorphic',
        mission: mission || 'grow-audience',
        onboarded_at: new Date().toISOString(),
        ...(validTz(data.timezone) ? { timezone: validTz(data.timezone) } : {}),
      })
      .eq('id', user.id);

    if (error) return { error: `Update failed: ${error.message}` };
  } else {
    // No row (the signup trigger skipped it) — insert with admin, using the same
    // collision-proof handle function as the trigger (migration 022).
    const seed = (user.email ?? 'user').split('@')[0];
    const { data: madeHandle } = await admin.rpc('make_unique_handle', { seed });
    const fallback = seed.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24).padEnd(3, '_');
    const handle =
      typeof madeHandle === 'string' && madeHandle
        ? madeHandle
        : `${fallback}_${Math.random().toString(36).slice(2, 6)}`;

    const { error } = await admin.from('users').insert({
      id: user.id,
      email: user.email ?? '',
      display_name:
        user.user_metadata?.display_name ??
        user.email?.split('@')[0] ??
        'User',
      handle,
      theme: theme || 'glassmorphic',
      mission: mission || 'grow-audience',
      onboarded_at: new Date().toISOString(),
    });

    if (error) return { error: `Insert failed: ${error.message}` };
  }

  // 3. Verify it was actually saved
  const { data: verify } = await admin
    .from('users')
    .select('id, onboarded_at')
    .eq('id', user.id)
    .maybeSingle();

  if (!verify?.onboarded_at) {
    return {
      error: `Verification failed: row ${verify ? 'exists but onboarded_at is null' : 'does not exist'}. User ID: ${user.id}`,
    };
  }

  void track(user.id, 'onboarding_completed', { mission: mission || null }, { device: 'web' }, admin);
  const uid = user.id;
  after(() => sendWelcomeOnce(uid, admin));
  return { success: true };
}

/**
 * What onboarding needs up front: the handle scored on the homepage (kept in
 * user metadata at signup) and whether an account is already connected
 * (people who started in the app).
 */
export async function getOnboardingContext() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' as const };

  const admin = createAdminClient();
  const { data: accounts } = await admin
    .from('platform_accounts')
    .select('id, platform, platform_username, follower_count')
    .eq('user_id', user.id)
    .is('disconnected_at', null)
    .limit(5);

  const pc = user.user_metadata?.pending_connect as { platform?: string; handle?: string } | undefined;
  return {
    pending: pc?.platform && pc?.handle ? { platform: pc.platform, handle: pc.handle } : null,
    accounts: accounts ?? [],
  };
}
