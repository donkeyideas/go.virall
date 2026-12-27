import type { Metadata } from 'next';
import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { redirect } from 'next/navigation';
import { DashboardShell } from '@govirall/ui-web';
import { LimitPrompt } from '@/components/LimitPrompt';
import { after } from 'next/server';
import { onVisit } from '@/lib/track';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/signin');
  }

  // Use admin client to bypass RLS for profile lookup
  // (auth already verified above)
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from('users')
    .select('display_name, avatar_url, handle, theme, onboarded_at, role, subscription_tier')
    .eq('id', user.id)
    .single();

  if (!profile?.onboarded_at) {
    redirect('/onboarding');
  }

  // Activity for the funnel ("came back"), throttled to one write per 10
  // minutes. A new visit also refreshes accounts not synced in 12h, after the
  // page has been sent.
  const visitor = user.id;
  after(() => onVisit(visitor));

  const theme = profile?.theme ?? 'glassmorphic';

  // Upgrade card only for free users, with the live Creator price.
  let upgrade: { price: string } | null = null;
  if ((profile?.subscription_tier ?? 'free') === 'free') {
    const { data: plan } = await admin
      .from('subscription_plans')
      .select('price_monthly')
      .eq('tier', 'creator')
      .maybeSingle();
    const cents = Number(plan?.price_monthly ?? 1900);
    upgrade = { price: `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}` };
  }

  return (
    <>
      {/* Apply the user's theme to <html> before paint to avoid a flash of the
          static root-layout default (the root layout no longer reads cookies). */}
      <script
        dangerouslySetInnerHTML={{
          __html: `document.documentElement.setAttribute('data-theme', ${JSON.stringify(
            theme,
          )});`,
        }}
      />
      <DashboardShell
        theme={theme}
        displayName={profile?.display_name ?? user.email ?? ''}
        avatarUrl={profile?.avatar_url ?? undefined}
        handle={profile?.handle ?? undefined}
        isAdmin={profile?.role === 'admin'}
        upgrade={upgrade}
      >
        {children}
        <LimitPrompt />
      </DashboardShell>
    </>
  );
}
