import type { CSSProperties } from 'react';
import Link from 'next/link';
import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { getOrBuildBrief, type BriefAccount } from '@/lib/brief';
import { track } from '@/lib/track';

export const maxDuration = 40;

const card: CSSProperties = {
  background: 'var(--card-background)',
  border: 'var(--card-border)',
  borderRadius: 'var(--radius-lg)',
  boxShadow: 'var(--shadow-card)',
  backdropFilter: 'var(--card-backdrop)',
  padding: '20px 22px',
};
const label: CSSProperties = { fontSize: 13, color: 'var(--muted)', margin: '0 0 8px' };

function signed(n: number | null): string {
  if (n == null) return '';
  return n > 0 ? `+${n.toLocaleString('en-US')}` : n.toLocaleString('en-US');
}

function AccountRow({ a }: { a: BriefAccount }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, padding: '10px 0', borderTop: '1px solid var(--line-2)' }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>@{a.handle}</div>
        <div style={{ fontSize: 13, color: 'var(--muted)', textTransform: 'capitalize' }}>{a.platform}{a.daysQuiet != null ? ` · last post ${a.daysQuiet === 0 ? 'today' : `${a.daysQuiet}d ago`}` : ''}</div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, color: 'var(--ink)' }}>{a.followers?.toLocaleString('en-US') ?? '-'}</div>
        <div style={{ fontSize: 13, color: (a.delta1d ?? 0) >= 0 ? 'var(--color-good)' : 'var(--color-bad)' }}>
          {a.delta1d != null ? `${signed(a.delta1d)} today` : 'tracking starts today'}
          {a.delta7d != null ? ` · ${signed(a.delta7d)} 7d` : ''}
        </div>
      </div>
    </div>
  );
}

export default async function BriefPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const admin = createAdminClient();
  const { brief, id } = await getOrBuildBrief(user!.id, admin);
  const { from } = await searchParams;
  if (id) await admin.from('briefs').update({ opened_at: new Date().toISOString() }).eq('id', id).is('opened_at', null);
  void track(user!.id, 'brief_opened', { from: from ?? null }, { device: 'web' }, admin);

  const best = brief.accounts.map((a) => a.topPost && { ...a.topPost, platform: a.platform }).filter(Boolean).sort((x, y) => (y!.multiple ?? 0) - (x!.multiple ?? 0))[0] ?? null;
  const dateLabel = new Date(brief.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '8px 0 48px', display: 'grid', gap: 18, color: 'var(--text)' }}>
      <header>
        <p style={label}>Morning Brief, {dateLabel}</p>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 5vw, 40px)', lineHeight: 1.15, margin: 0, color: 'var(--ink)' }}>{brief.headline}</h1>
        {brief.lines.length > 0 && (
          <div style={{ marginTop: 12, display: 'grid', gap: 4 }}>
            {brief.lines.map((l) => <p key={l} style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>{l}</p>)}
          </div>
        )}
      </header>

      {brief.accounts.length === 0 ? (
        <section style={card}>
          <p style={{ margin: '0 0 14px', fontSize: 16 }}>Connect an Instagram, TikTok or YouTube account and this page fills in every morning: followers gained, which post is working, and one idea for the day.</p>
          <Link href="/settings?tab=platforms" style={{ display: 'inline-block', background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', border: 'var(--btn-primary-border)', boxShadow: 'var(--shadow-button)', borderRadius: 'var(--radius-md)', padding: '10px 18px', fontWeight: 600, textDecoration: 'none' }}>Connect an account</Link>
        </section>
      ) : (
        <>
          {best && (
            <section style={card}>
              <p style={label}>Your best post right now</p>
              <div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: '0 0 8px', lineHeight: 1.45 }}>{(best.caption ?? '').slice(0, 180) || 'Untitled post'}</p>
                  <p style={{ margin: 0, fontWeight: 600, color: 'var(--color-primary)' }}>
                    {best.likes.toLocaleString('en-US')} likes, {best.comments.toLocaleString('en-US')} comments
                    {best.multiple ? ` · ${best.multiple}x your normal` : ''}
                  </p>
                </div>
              </div>
            </section>
          )}

          {brief.idea && (
            <section style={card}>
              <p style={label}>Post idea for today</p>
              <p style={{ fontFamily: 'var(--font-display)', fontSize: 22, lineHeight: 1.3, margin: '0 0 8px', color: 'var(--ink)' }}>&ldquo;{brief.idea.hook}&rdquo;</p>
              <p style={{ margin: '0 0 14px', color: 'var(--muted)' }}>{brief.idea.why}</p>
              <Link href={`/compose?hook=${encodeURIComponent(brief.idea.hook)}`} style={{ display: 'inline-block', background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', border: 'var(--btn-primary-border)', boxShadow: 'var(--shadow-button)', borderRadius: 'var(--radius-md)', padding: '10px 18px', fontWeight: 600, textDecoration: 'none' }}>Write it in Compose</Link>
            </section>
          )}

          {brief.outlier && (
            <section style={card}>
              <p style={label}>Breaking out in your niche</p>
              <p style={{ margin: '0 0 6px', fontWeight: 600, color: 'var(--ink)' }}>@{brief.outlier.handle} · {brief.outlier.multiple}x their normal</p>
              <p style={{ margin: '0 0 8px', lineHeight: 1.45 }}>{(brief.outlier.caption ?? '').slice(0, 180) || 'No caption'}</p>
              {brief.outlier.url && <a href={brief.outlier.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, color: 'var(--ink)' }}>Open post</a>}
            </section>
          )}

          {brief.scheduledToday.length > 0 && (
            <section style={card}>
              <p style={label}>Planned for today</p>
              {brief.scheduledToday.map((p) => (
                <div key={p.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line-2)' }}>
                  <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{p.platform}</span>
                  <span style={{ color: 'var(--muted)' }}> · {new Date(p.scheduledAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
                  {p.hook && <div style={{ marginTop: 2 }}>{p.hook}</div>}
                </div>
              ))}
              <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--muted)' }}>Go Virall reminds you; you post it from the app.</p>
            </section>
          )}

          <section style={card}>
            <p style={{ ...label, marginBottom: 2 }}>Your accounts</p>
            {brief.accounts.map((a) => <AccountRow key={a.id} a={a} />)}
          </section>
        </>
      )}

      <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
        This arrives by email{brief.accounts.length ? '' : ' once an account is connected'}. Change it in <Link href="/settings?tab=notifications" style={{ color: 'inherit' }}>Settings</Link>.
      </p>
    </div>
  );
}
