import type { CSSProperties } from 'react';
import { createAdminClient } from '@govirall/db/admin';

export const dynamic = 'force-dynamic';

type Cohort = {
  cohort_week: string;
  signups: number;
  finished_onboarding: number;
  connected_account: number;
  used_a_feature: number;
  hit_a_limit: number;
  saw_paywall: number;
  eligible_d1: number;
  returned_d1: number;
  eligible_d7: number;
  returned_d7: number;
  paying: number;
};

const fg = 'var(--fg, #e2e4ea)';
const muted = 'var(--admin-muted, #6b6e7b)';
const surface = 'var(--admin-surface, #1a1b20)';
const border = 'var(--admin-border, #2a2b33)';
const bar = 'var(--admin-accent, var(--color-primary, #8b5cf6))';

function pct(n: number, d: number) {
  if (!d) return '–';
  const p = (n / d) * 100;
  return `${p > 0 && p < 1 ? p.toFixed(1) : Math.round(p)}%`;
}

function weekLabel(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/**
 * Admin > Funnel. Weekly signup cohorts from admin_funnel_cohorts() (migration 023).
 * Return rates only count users old enough to be measured (eligible_d1 / eligible_d7).
 */
export default async function AdminFunnelPage() {
  const admin = createAdminClient();
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const [{ data, error }, { data: events }, previewsRes] = await Promise.all([
    admin.rpc('admin_funnel_cohorts', { weeks: 12 }),
    admin
      .from('user_events')
      .select('event_name')
      .gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString())
      .limit(20000),
    // Homepage score box (migration 024). Count is null if the table doesn't exist yet.
    admin.from('handle_previews').select('id', { count: 'exact', head: true }).eq('ok', true).gte('created_at', weekAgo),
  ]);
  const homepageScores = previewsRes.error ? null : previewsRes.count ?? 0;

  if (error) {
    return (
      <div style={{ padding: 32, color: fg }}>
        <h1 style={{ fontFamily: 'Fraunces, serif', fontSize: 28, margin: 0 }}>Funnel</h1>
        <p style={{ color: muted, marginTop: 12, maxWidth: 560, lineHeight: 1.5 }}>
          The funnel needs migration <code>023_funnel_tracking.sql</code>. Run it in Supabase, SQL Editor, then reload this page.
        </p>
        <p style={{ color: muted, fontSize: 12 }}>Error: {error.message}</p>
      </div>
    );
  }

  const rows = (data ?? []) as Cohort[];
  const sum = (k: keyof Cohort) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
  const total = {
    signups: sum('signups'),
    onboarded: sum('finished_onboarding'),
    connected: sum('connected_account'),
    used: sum('used_a_feature'),
    limited: sum('hit_a_limit'),
    paywall: sum('saw_paywall'),
    paying: sum('paying'),
    e1: sum('eligible_d1'),
    r1: sum('returned_d1'),
    e7: sum('eligible_d7'),
    r7: sum('returned_d7'),
  };

  const steps: { label: string; n: number; note?: string }[] = [
    { label: 'Signed up', n: total.signups },
    { label: 'Finished onboarding', n: total.onboarded },
    { label: 'Connected an account', n: total.connected, note: 'everything depends on this step' },
    { label: 'Used a feature', n: total.used, note: 'generated, chatted or saved a draft' },
    { label: 'Hit a free limit', n: total.limited, note: 'tracked from Phase 1 on' },
    { label: 'Saw the upgrade prompt', n: total.paywall, note: 'tracked from Phase 1 on' },
    { label: 'Paying now', n: total.paying },
  ];

  const counts = new Map<string, number>();
  for (const e of events ?? []) counts.set(e.event_name, (counts.get(e.event_name) ?? 0) + 1);
  const eventRows = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  const th: CSSProperties = { textAlign: 'right', padding: '10px 12px', fontWeight: 600, fontSize: 12, color: muted, borderBottom: `1px solid ${border}`, whiteSpace: 'nowrap' };
  const td: CSSProperties = { textAlign: 'right', padding: '10px 12px', fontSize: 13, borderBottom: `1px solid ${border}`, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

  return (
    <div style={{ padding: 32, color: fg, display: 'grid', gap: 28 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28, fontFamily: 'Fraunces, serif', fontWeight: 700, letterSpacing: '-0.02em' }}>Funnel</h1>
        <p style={{ color: muted, margin: '8px 0 0', fontSize: 14 }}>
          Last 12 weeks of signups, {total.signups.toLocaleString()} people. Day 1 return: {pct(total.r1, total.e1)}. Day 7 return: {pct(total.r7, total.e7)}.
        </p>
        {homepageScores !== null && (
          <p style={{ color: muted, margin: '4px 0 0', fontSize: 14 }}>
            Homepage handle scores in the last 7 days: {homepageScores.toLocaleString()}.
          </p>
        )}
      </header>

      <section style={{ background: surface, border: `1px solid ${border}`, borderRadius: 4, padding: 22 }}>
        <div style={{ display: 'grid', gap: 10 }}>
          {steps.map((s) => {
            const w = total.signups ? Math.max(0.5, (s.n / total.signups) * 100) : 0;
            return (
              <div key={s.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 220px) 1fr 110px', gap: 14, alignItems: 'center' }}>
                <div style={{ fontSize: 13.5 }}>
                  {s.label}
                  {s.note && <div style={{ fontSize: 11.5, color: muted }}>{s.note}</div>}
                </div>
                <div style={{ height: 18, background: border, borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${w}%`, height: '100%', background: bar }} />
                </div>
                <div style={{ fontSize: 13, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {s.n.toLocaleString()} <span style={{ color: muted }}>{pct(s.n, total.signups)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section style={{ background: surface, border: `1px solid ${border}`, borderRadius: 4, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...th, textAlign: 'left' }}>Week of</th>
              <th style={th}>Signups</th>
              <th style={th}>Onboarded</th>
              <th style={th}>Connected</th>
              <th style={th}>Used</th>
              <th style={th}>Day 1 back</th>
              <th style={th}>Day 7 back</th>
              <th style={th}>Hit limit</th>
              <th style={th}>Paying</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={9} style={{ ...td, textAlign: 'left', color: muted }}>No signups in the last 12 weeks.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.cohort_week}>
                <td style={{ ...td, textAlign: 'left' }}>{weekLabel(r.cohort_week)}</td>
                <td style={td}>{Number(r.signups).toLocaleString()}</td>
                <td style={td}>{pct(Number(r.finished_onboarding), Number(r.signups))}</td>
                <td style={td}>{pct(Number(r.connected_account), Number(r.signups))}</td>
                <td style={td}>{pct(Number(r.used_a_feature), Number(r.signups))}</td>
                <td style={td}>{Number(r.eligible_d1) ? pct(Number(r.returned_d1), Number(r.eligible_d1)) : 'too new'}</td>
                <td style={td}>{Number(r.eligible_d7) ? pct(Number(r.returned_d7), Number(r.eligible_d7)) : 'too new'}</td>
                <td style={td}>{Number(r.hit_a_limit).toLocaleString()}</td>
                <td style={td}>{Number(r.paying).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section style={{ background: surface, border: `1px solid ${border}`, borderRadius: 4, padding: 22 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 600 }}>Events, last 7 days</h2>
        {eventRows.length === 0 ? (
          <p style={{ color: muted, margin: 0, fontSize: 13 }}>No events yet. They start arriving once Phase 1 is deployed.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
            {eventRows.map(([name, n]) => (
              <div key={name} style={{ border: `1px solid ${border}`, borderRadius: 4, padding: '10px 12px' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 12, color: muted }}>{name}</div>
                <div style={{ fontSize: 20, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{n.toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
        <p style={{ color: muted, fontSize: 12, margin: '14px 0 0' }}>
          Day 1 and Day 7 back count any activity at least that long after signup. Before Phase 1 only sign-ins were recorded, so older cohorts read low.
        </p>
      </section>
    </div>
  );
}
