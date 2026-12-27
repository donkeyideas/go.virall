import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { ComposeClient } from './compose-client';

export default async function ComposePage({ searchParams }: { searchParams: Promise<{ hook?: string; post?: string }> }) {
  // ?hook= from the Morning Brief idea: start a fresh post with that first line.
  // ?post= from a reminder: open that planned post.
  const { hook, post } = await searchParams;
  const initialHook = typeof hook === 'string' ? hook.slice(0, 200) : undefined;
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const admin = createAdminClient();
  const [{ data: profile }, { data: latestDraft }, { data: platforms }] = await Promise.all([
    admin
      .from('users')
      .select('theme, mission')
      .eq('id', user!.id)
      .single(),
    admin
      .from('posts')
      .select('id, platform, format, hook, caption, hashtags, status')
      .eq('user_id', user!.id)
      .eq('status', 'draft')
      .order('created_at', { ascending: false })
      .limit(1)
      .single(),
    admin
      .from('platform_accounts_safe')
      .select('id, platform, platform_username, follower_count')
      .eq('user_id', user!.id),
  ]);

  const theme = 'neon-editorial'; // one design; light/dark comes from data-mode

  let opened: typeof latestDraft = null;
  if (typeof post === 'string' && /^[0-9a-f-]{36}$/i.test(post)) {
    const { data } = await admin.from('posts').select('id, platform, format, hook, caption, hashtags, status').eq('id', post).eq('user_id', user!.id).maybeSingle();
    opened = data;
  }

  return (
    <ComposeClient
      theme={theme}
      draft={opened ?? (initialHook ? undefined : latestDraft ?? undefined)}
      initialHook={initialHook}
      mission={profile?.mission ?? null}
      connectedPlatforms={platforms ?? []}
    />
  );
}
