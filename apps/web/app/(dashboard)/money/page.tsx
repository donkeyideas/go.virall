import Link from 'next/link';
import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { HubTabs } from '@/components/HubTabs';
import RevenuePage from '../revenue/page';

const TABS = [
  { id: 'deals', label: 'Brand deals' },
  { id: 'media-kit', label: 'Media kit' },
];

/** Money: brand deals and the media kit. */
export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const active = tab === 'media-kit' ? 'media-kit' : 'deals';
  let handle: string | null = null;
  let biggest = 0;
  if (active === 'media-kit') {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    const admin = createAdminClient();
    const [{ data: u }, { data: accts }] = await Promise.all([
      admin.from('users').select('handle').eq('id', user!.id).maybeSingle(),
      admin.from('platform_accounts_safe').select('follower_count').eq('user_id', user!.id),
    ]);
    handle = u?.handle ?? null;
    biggest = Math.max(0, ...((accts ?? []) as { follower_count: number | null }[]).map((a) => a.follower_count ?? 0));
  }
  return (
    <>
      <HubTabs base="/money" param="tab" tabs={TABS} active={active} />
      {active === 'deals' ? (
        <RevenuePage />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, maxWidth: 1180 }}>
          <div style={{ background: 'var(--card-background)', border: '1.5px solid var(--line)', borderRadius: 18, padding: 22 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, margin: '0 0 4px', color: 'var(--fg)' }}>Your media kit</h2>
            <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 16px' }}>{handle ? `govirall.com/kit/${handle}` : 'Set a handle in Settings to get your link'}</p>
            <p style={{ fontSize: 14.5, margin: '0 0 16px', color: 'var(--fg)' }}>Your live stats, audience and rates on one link you can send to brands.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/settings#media-kit" className="on-lime" style={{ background: '#c8ff3d', color: '#0b0b0b', border: '1.5px solid #0b0b0b', borderRadius: 12, padding: '11px 18px', fontWeight: 600, textDecoration: 'none' }}>Edit media kit</Link>
              {handle && <Link href={`/kit/${handle}`} style={{ border: '1.5px solid var(--line)', color: 'var(--fg)', borderRadius: 12, padding: '11px 18px', fontWeight: 600, textDecoration: 'none' }}>View it</Link>}
            </div>
          </div>
          <div style={{ background: 'var(--card-background)', border: '1.5px solid var(--line)', borderRadius: 18, padding: 22 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, margin: '0 0 4px', color: 'var(--fg)' }}>When brands start asking</h2>
            <p style={{ fontSize: 14.5, margin: 0, color: 'var(--fg)' }}>
              Most creators land their first paid post between 2,000 and 5,000 followers on one account.
              {biggest > 0 ? ` Your biggest account has ${biggest.toLocaleString('en-US')}.` : ''}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
