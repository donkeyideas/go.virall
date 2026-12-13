import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadKit } from '@/lib/media-kit';

// Live stats, refreshed at most every 10 minutes.
export const revalidate = 600;

type P = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { handle } = await params;
  const data = await loadKit(handle);
  if (!data) return { title: 'Media kit not found', robots: { index: false } };
  const name = data.user.display_name || `@${data.user.handle}`;
  return {
    title: `${name} · Media kit`,
    description: data.kit.headline || `${name}'s audience, engagement and rates. Live numbers.`,
  };
}

const PLATFORM: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', x: 'X', facebook: 'Facebook', twitch: 'Twitch' };

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  if (n >= 1_000) return `${(n / 1000).toFixed(1)}K`;
  return n.toLocaleString('en-US');
}

const rule: CSSProperties = { borderTop: '1.5px solid var(--ink)', paddingTop: 18, marginTop: 36 };
const small: CSSProperties = { fontSize: 13, color: 'var(--muted)', margin: '0 0 12px' };

export default async function KitPage({ params }: P) {
  const { handle } = await params;
  const data = await loadKit(handle);
  if (!data) notFound();
  const { user, kit, accounts, totalFollowers, topPosts, updatedAt } = data;
  const name = user.display_name || `@${user.handle}`;
  const bestEng = accounts.find((a) => a.engagementRate != null)?.engagementRate ?? null;
  const growth = accounts.reduce((s, a) => s + (a.growth30d ?? 0), 0);
  const hasGrowth = accounts.some((a) => a.growth30d != null);

  return (
    <div data-theme="neon-editorial" style={{ background: 'var(--paper)', color: 'var(--ink)', minHeight: '100vh', fontFamily: 'var(--font-body)' }}>
      <main style={{ maxWidth: 820, margin: '0 auto', padding: 'clamp(28px, 6vw, 64px) 20px 48px' }}>
        <header style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
          {user.avatar_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar_url} alt="" width={84} height={84} style={{ borderRadius: '50%', border: '1.5px solid var(--ink)', objectFit: 'cover' }} />
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: 'clamp(36px, 7vw, 64px)', lineHeight: 1, letterSpacing: '-.02em', margin: 0 }}>{name}</h1>
            {kit.headline && <p style={{ fontSize: 18, lineHeight: 1.4, margin: '10px 0 0' }}>{kit.headline}</p>}
          </div>
        </header>

        {(kit.long_bio || user.bio) && (
          <p style={{ fontSize: 16, lineHeight: 1.65, margin: '28px 0 0', maxWidth: 640, whiteSpace: 'pre-wrap' }}>{kit.long_bio || user.bio}</p>
        )}

        <section style={rule}>
          <p style={small}>Audience{updatedAt ? `, updated ${new Date(updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 0, border: '1.5px solid var(--ink)' }}>
            <Stat label="Total followers" value={compact(totalFollowers)} />
            <Stat label="Engagement rate" value={bestEng != null ? `${bestEng.toFixed(1)}%` : 'n/a'} />
            <Stat label="Last 30 days" value={hasGrowth ? `${growth >= 0 ? '+' : '-'}${compact(Math.abs(growth))}` : 'n/a'} />
          </div>
          {accounts.length > 0 && (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 18, fontSize: 15 }}>
              <tbody>
                {accounts.map((a, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--line-2)' }}>
                    <td style={{ padding: '10px 0' }}>{PLATFORM[a.platform] ?? a.platform}</td>
                    <td style={{ padding: '10px 0', color: 'var(--muted)' }}>@{a.handle}</td>
                    <td style={{ padding: '10px 0', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{a.followers.toLocaleString('en-US')}</td>
                    <td style={{ padding: '10px 0', textAlign: 'right', color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>{a.engagementRate != null ? `${a.engagementRate.toFixed(1)}%` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {topPosts.length > 0 && (
          <section style={rule}>
            <p style={small}>Recent top posts</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
              {topPosts.map((p, i) => (
                <div key={i} style={{ border: '1.5px solid var(--ink)', padding: 16, boxShadow: 'var(--shadow-card)', background: 'var(--paper)' }}>
                  <p style={{ fontSize: 14, lineHeight: 1.45, margin: '0 0 10px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>{p.caption || 'Untitled post'}</p>
                  <p style={{ fontSize: 13, margin: 0, fontWeight: 600 }}>{compact(p.likes)} likes · {compact(p.comments)} comments</p>
                  <p style={{ fontSize: 12, margin: '4px 0 0', color: 'var(--muted)' }}>{PLATFORM[p.platform] ?? p.platform}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {kit.rate_cards.length > 0 && (
          <section style={rule}>
            <p style={small}>Rates</p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
              <tbody>
                {kit.rate_cards.map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--line-2)' }}>
                    <td style={{ padding: '12px 0' }}>{r.deliverable}</td>
                    <td style={{ padding: '12px 0', textAlign: 'right', fontFamily: 'var(--font-display)', fontSize: 20 }}>{r.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {(kit.contact_email || kit.booking_url) && (
          <section style={{ ...rule, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {kit.contact_email && (
              <a href={`mailto:${kit.contact_email}?subject=${encodeURIComponent(`Partnership with ${name}`)}`} style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '13px 22px', fontWeight: 600, textDecoration: 'none', boxShadow: 'var(--shadow-button)' }}>
                Email {user.display_name?.split(' ')[0] || 'me'}
              </a>
            )}
            {kit.booking_url && (
              <a href={kit.booking_url} target="_blank" rel="noopener noreferrer" style={{ border: '1.5px solid var(--ink)', color: 'var(--ink)', padding: '12px 22px', fontWeight: 600, textDecoration: 'none' }}>
                Book a call
              </a>
            )}
          </section>
        )}

        <footer style={{ marginTop: 56, fontSize: 12, color: 'var(--muted)' }}>
          Numbers are pulled live from public profiles. Made with <a href="https://www.govirall.com/?ref=kit" style={{ color: 'inherit' }}>Go Virall</a>.
        </footer>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: '18px 20px', borderRight: '1px solid var(--line-2)' }}>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 40, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8 }}>{label}</div>
    </div>
  );
}
