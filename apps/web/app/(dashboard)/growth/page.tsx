import Link from 'next/link';
import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { HubTabs } from '@/components/HubTabs';
import { loadActivity } from '@/lib/activity';
import { nextSteps } from '@/lib/next-steps';
import SmoScorePage from '../smo-score/page';
import GoVirallPage from '../go-virall/page';
import AudiencePage from '../audience/page';

const TABS = [
  { id: 'score', label: 'Score' },
  { id: 'momentum', label: 'Momentum' },
  { id: 'audience', label: 'Audience and rivals' },
];

/** Growth: the score with what to do about each part, momentum, and audience. */
export default async function GrowthPage({ searchParams }: { searchParams: Promise<{ tab?: string; platformAccountId?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as string) : 'score';
  const passOn = Promise.resolve({ platformAccountId: sp.platformAccountId });

  return (
    <>
      <HubTabs base="/growth" param="tab" tabs={TABS} active={tab} />
      {tab === 'score' && (
        <>
          <WhatToDoNext accountId={sp.platformAccountId ?? null} />
          <SmoScorePage searchParams={passOn} />
        </>
      )}
      {tab === 'momentum' && <GoVirallPage searchParams={passOn} />}
      {tab === 'audience' && <AudiencePage />}
    </>
  );
}

async function WhatToDoNext({ accountId }: { accountId: string | null }) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const admin = createAdminClient();
  let smoQ = admin.from('smo_scores').select('factor_profile, factor_content, factor_consistency, factor_engagement, factor_growth, factor_monetization').eq('user_id', user!.id);
  if (accountId) smoQ = smoQ.eq('platform_account_id', accountId);
  const [{ data: smo }, { data: accts }, activity] = await Promise.all([
    smoQ.order('computed_at', { ascending: false }).limit(1).maybeSingle(),
    admin.from('platform_accounts_safe').select('id, platform_username, follower_count, sync_status').eq('user_id', user!.id),
    loadActivity(admin, user!.id, { limit: 60, accountIds: accountId ? [accountId] : undefined }),
  ]);
  if (!smo) return null;
  const big = ((accts ?? []) as { id: string; platform_username: string | null; follower_count: number | null; sync_status: string }[])
    .filter((a) => a.sync_status === 'healthy' && (!accountId || a.id === accountId))
    .sort((a, b) => (b.follower_count ?? 0) - (a.follower_count ?? 0))[0];
  const steps = nextSteps(
    { profile: smo.factor_profile ?? 0, content: smo.factor_content ?? 0, consistency: smo.factor_consistency ?? 0, engagement: smo.factor_engagement ?? 0, growth: smo.factor_growth ?? 0, monetization: smo.factor_monetization ?? 0 },
    { bigHandle: big?.platform_username, postsLast7: activity.filter((p) => Date.now() - Date.parse(p.published_at) < 7 * 86400_000).length },
  )
    // Without readable posts these three are placeholders, so no advice on them.
    .filter((st) => activity.length > 0 || !['content', 'consistency', 'engagement'].includes(st.factor))
    .slice(0, 4);
  if (!steps.length) return null;
  return (
    <section style={{ background: 'var(--card-background)', border: '1.5px solid var(--line)', borderRadius: 18, padding: 22, marginBottom: 28, maxWidth: 1180 }}>
      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, margin: '0 0 4px', color: 'var(--fg)' }}>What to do next</h2>
      <p style={{ color: 'var(--muted)', fontSize: 13.5, margin: '0 0 10px' }}>One step per part of your score, biggest possible gain first.</p>
      <ul className="hub-steps" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {steps.map((s) => (
          <li key={s.factor}>
            <span>
              <b>{s.label} ({s.value}).</b> {s.text}{' '}
              <Link href={s.href} style={{ color: 'var(--fg)', fontWeight: 600 }}>{s.cta}</Link>
            </span>
            <span style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>up to +{s.upTo}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
