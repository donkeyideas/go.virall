'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StrategistCard } from '@govirall/ui-web';
import { anotherIdea } from '@/lib/actions/brief';

import type { TodayData } from '@/lib/today-data';
export type { TodayData };

const PLATFORM: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', x: 'X', facebook: 'Facebook', twitch: 'Twitch' };

function greeting(h: number) {
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
function ago(iso: string) {
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86400_000);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short' });
}
function signed(n: number) {
  return `${n > 0 ? '+' : ''}${n.toLocaleString('en-US')}`;
}
function minutesAgo(iso: string | null) {
  if (!iso) return null;
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} hr ago` : `${Math.round(h / 24)} days ago`;
}

const card: React.CSSProperties = { background: 'var(--card-background)', border: '1.5px solid var(--line)', borderRadius: 18, padding: 22, minWidth: 0 };
const h3: React.CSSProperties = { fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 20, lineHeight: 1.2, margin: '0 0 4px', color: 'var(--fg)' };
const meta: React.CSSProperties = { color: 'var(--muted)', fontSize: 13.5, marginBottom: 14 };
const big: React.CSSProperties = { fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 52, lineHeight: 1, letterSpacing: '-.02em', color: 'var(--fg)' };
const fix: React.CSSProperties = { marginTop: 14, padding: '12px 14px', borderRadius: 12, background: 'var(--paper-2)', fontSize: 14, color: 'var(--fg)' };
const btn: React.CSSProperties = { font: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 18px', borderRadius: 12, fontWeight: 600, fontSize: 14.5, textDecoration: 'none', cursor: 'pointer' };

export function TodayView({ data }: { data: TodayData }) {
  const router = useRouter();
  const [idea, setIdea] = useState(data.idea);
  const [ideaMsg, setIdeaMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const [chatOpen, setChatOpen] = useState(false);
  const firstName = data.name;
  const sync = minutesAgo(data.lastSync);

  /* ── Brand-new user: one job, connect an account ── */
  if (data.accounts.length === 0) {
    return (
      <div className="today" style={{ maxWidth: 1180 }}>
        <Header date={data.dateLabel} title={<>Welcome, <b style={{ fontStyle: 'normal', fontWeight: 900 }}>{firstName}.</b></>} />
        <section className="today-hero" style={{ gridTemplateColumns: '1fr' }}>
          <div>
            <div className="today-k">One step before your first idea</div>
            <h2 className="today-hook">Connect your account so we can read your posts</h2>
            <p className="today-why">We look at what you&apos;ve posted and what got replies, then give you one idea a day built on what already works for you. It takes about 20 seconds, and we never post for you.</p>
            <div className="today-acts">
              <Link href="/settings#platforms" className="today-btn on-lime" style={{ ...btn }}>Connect an account</Link>
            </div>
          </div>
        </section>
        <div className="today-grid3">
          <div style={card}>
            <h3 style={h3}>What you&apos;ll see here</h3>
            <div style={meta}>Every morning</div>
            <ul className="today-list">
              <li><span>One post idea, with why it fits you</span></li>
              <li><span>Your score and the fastest way to raise it</span></li>
              <li><span>Which of your posts is working right now</span></li>
            </ul>
          </div>
          <div style={card}>
            <h3 style={h3}>Your score</h3>
            <div style={meta}>Shows up after you connect</div>
            <div style={{ ...big, color: 'var(--muted)' }}>--</div>
          </div>
          <div style={card}>
            <h3 style={h3}>Try the writer now</h3>
            <div style={meta}>No account needed</div>
            <p style={{ margin: '0 0 14px', fontSize: 14.5, color: 'var(--fg)' }}>Tell it what you post about and get captions in your style.</p>
            <Link href="/create?mode=caption" style={{ ...btn, border: '1.5px solid var(--line)', color: 'var(--fg)' }}>Open Create</Link>
          </div>
        </div>
      </div>
    );
  }

  const f = data.followers;
  const max = f && f.spark.length > 1 ? Math.max(...f.spark) : 0;
  const min = f && f.spark.length > 1 ? Math.min(...f.spark) : 0;
  const pts =
    f && f.spark.length > 1
      ? f.spark.map((v, i) => `${(i / (f.spark.length - 1)) * 300},${max === min ? 34 : 60 - ((v - min) / (max - min)) * 52}`).join(' ')
      : null;
  const postsThisWeek = data.week.reduce((s, d) => s + d.count, 0);
  const big1 = data.accounts[0];

  return (
    <div className="today" style={{ maxWidth: 1180 }}>
      <Header
        date={data.dateLabel}
        title={<>{greeting(data.hour)}, <b style={{ fontStyle: 'normal', fontWeight: 900 }}>{firstName}.</b></>}
        right={
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }} className="today-acct">
            {data.accounts.length > 1 && (
              <select
                aria-label="Account"
                value={data.selectedId ?? ''}
                onChange={(e) => router.push(e.target.value ? `/today?account=${e.target.value}` : '/today')}
                style={{ maxWidth: '100%', font: 'inherit', fontWeight: 600, fontSize: 14, border: '1.5px solid var(--line)', borderRadius: 12, background: 'var(--card-background)', color: 'var(--fg)', padding: '9px 12px' }}
              >
                <option value="">All {data.accounts.length} accounts, {data.accounts.reduce((s, a) => s + a.followers, 0).toLocaleString('en-US')} followers</option>
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.id}>@{(a.handle ?? '').replace(/^@/, '')} on {PLATFORM[a.platform] ?? a.platform}, {a.followers.toLocaleString('en-US')}</option>
                ))}
              </select>
            )}
            {sync && <div style={{ fontSize: 13.5, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-good)' }} />Synced {sync}</div>}
          </div>
        }
      />

      {/* The idea */}
      {idea && (
        <section className="today-hero">
          <div>
            <div className="today-k">Post this today{idea.target ? ` on ${idea.target}` : ''}</div>
            <h2 className="today-hook">&ldquo;{idea.hook}&rdquo;</h2>
            <p className="today-why">{idea.principle ? <span style={{ color: '#c8ff3d', fontWeight: 600 }}>{idea.principle}. </span> : null}{idea.why}</p>
            <div className="today-acts">
              <Link href={`/create?mode=schedule&hook=${encodeURIComponent(idea.hook)}`} className="today-btn on-lime" style={btn}>Write it for me</Link>
              <button
                type="button"
                className="today-btn-o"
                style={btn}
                onClick={() => {
                  navigator.clipboard?.writeText(idea.hook).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});
                }}
              >
                {copied ? 'Copied' : 'Copy the hook'}
              </button>
              <button
                type="button"
                className="today-btn-o"
                style={{ ...btn, opacity: pending ? 0.6 : 1 }}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    setIdeaMsg('');
                    const r = await anotherIdea();
                    if ('error' in r && r.error) setIdeaMsg(r.error);
                    else if ('idea' in r && r.idea) setIdea({ hook: r.idea.hook, why: r.idea.why, principle: r.idea.principle ?? null, target: idea.target });
                  })
                }
              >
                {pending ? 'Thinking...' : 'Give me another idea'}
              </button>
            </div>
            {ideaMsg && <p style={{ marginTop: 12, fontSize: 13.5, color: 'var(--lime)' }}>{ideaMsg}</p>}
          </div>
          {data.why.length > 0 && (
            <div className="today-whycol">
              {data.why.map((w) => (
                <div key={w.small}>
                  <div className="today-whybig">{w.big}</div>
                  <div style={{ opacity: 0.75 }}>{w.small}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="today-grid3">
        {/* Score */}
        <div style={card}>
          <h3 style={h3}>Your score</h3>
          <div style={meta}>How set up you are to grow, out of 100</div>
          {data.score ? (
            <>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                <div style={big}>{data.score.value}</div>
                <div style={{ fontSize: 14, color: data.score.delta7 ? (data.score.delta7 > 0 ? 'var(--color-good)' : 'var(--color-bad)') : 'var(--muted)', fontWeight: data.score.delta7 ? 600 : 400, maxWidth: '30ch' }}>
                  {data.score.delta7 ? `${signed(data.score.delta7)} this week` : data.score.line}
                </div>
              </div>
              {data.score.step && (
                <div style={fix}>
                  <b style={{ display: 'block', marginBottom: 2 }}>Fastest way to raise it</b>
                  {data.score.step.label} is {data.score.step.value}. {data.score.step.text}
                  <div style={{ marginTop: 8 }}>
                    <Link href={data.score.step.href} style={{ color: 'var(--fg)', fontWeight: 600 }}>{data.score.step.cta}</Link>
                    <span style={{ color: 'var(--muted)' }}> (up to +{data.score.step.upTo} points)</span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p style={{ fontSize: 14.5, color: 'var(--muted)', margin: 0 }}>Your first score shows up after the next sync.</p>
          )}
        </div>

        {/* Followers */}
        <div style={card}>
          <h3 style={h3}>Followers</h3>
          <div style={meta}>{data.selectedId ? 'This account' : 'All accounts'}{f?.since ? `, since ${new Date(f.since.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}</div>
          <div style={big}>{(f?.current ?? 0).toLocaleString('en-US')}</div>
          <div style={{ fontSize: 14, marginTop: 4, color: f?.delta7 ? (f.delta7 > 0 ? 'var(--color-good)' : 'var(--color-bad)') : 'var(--muted)', fontWeight: f?.delta7 ? 600 : 400 }}>
            {f?.delta7 != null && f.delta7 !== 0
              ? `${signed(f.delta7)} this week`
              : f?.since
                ? `${f.current - f.since.count === 0 ? 'No change' : signed(f.current - f.since.count)} since ${new Date(f.since.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                : 'Weekly change shows after 7 days of tracking'}
          </div>
          {pts && (
            <svg viewBox="0 0 300 64" preserveAspectRatio="none" aria-label="Followers over the last 30 days" style={{ width: '100%', height: 64, marginTop: 10, color: 'var(--fg)' }}>
              <polyline points={pts} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </svg>
          )}
        </div>

        {/* Posts this week */}
        <div style={card}>
          <h3 style={h3}>Your posts this week</h3>
          <div style={meta}>What happened after you posted</div>
          {data.posts.length ? (
            <ul className="today-list">
              {data.posts.map((p) => (
                <li key={p.id}>
                  <span style={{ minWidth: 0 }}>
                    &ldquo;{p.caption}&rdquo;
                    <em>{p.handle ? `@${p.handle.replace(/^@/, '')}` : PLATFORM[p.platform] ?? p.platform}, {ago(p.at)}</em>
                  </span>
                  <span className="m">{p.likes + p.comments} {p.likes + p.comments === 1 ? 'reaction' : 'reactions'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ fontSize: 14.5, color: 'var(--muted)', margin: 0 }}>No posts in the last 7 days. The idea above is a good one to restart with.</p>
          )}
        </div>
      </div>

      <div className="today-row2">
        <div style={card}>
          <h3 style={h3}>Your week</h3>
          <div style={meta}>{postsThisWeek} post{postsThisWeek === 1 ? '' : 's'} in the last 7 days. Three a week keeps your account in front of people.</div>
          <div className="today-week">
            {data.week.map((d) => (
              <div key={d.key} className={`today-day${d.count ? ' done' : ''}${d.label === 'Today' ? ' now' : ''}`}>
                <span style={{ fontWeight: 600, color: 'var(--muted)' }}>{d.label}</span>
                {d.count ? <span style={{ fontWeight: 600 }}>{d.count === 1 ? 'Posted' : `Posted ${d.count}`}</span> : null}
                {d.count && d.where ? <span className="h">@{d.where.replace(/^@/, '')}</span> : null}
                {!d.count && d.label === 'Today' && idea ? <span style={{ fontWeight: 600 }}>Post today&apos;s idea</span> : null}
              </div>
            ))}
          </div>
        </div>
        <div style={card}>
          <h3 style={h3}>Where your followers are</h3>
          <div style={meta}>{data.accounts.length > 5 ? `Top 5 of ${data.accounts.length} accounts` : 'Your accounts'}</div>
          <ul className="today-list">
            {data.accounts.slice(0, 5).map((a) => (
              <li key={a.id}>
                <span>@{(a.handle ?? '').replace(/^@/, '')}, {PLATFORM[a.platform] ?? a.platform}</span>
                <span className="m">{a.followers.toLocaleString('en-US')}</span>
              </li>
            ))}
          </ul>
          {big1 && data.accounts.length > 1 && (
            <div style={{ ...fix, marginTop: 12 }}>Post first where people already follow you: @{(big1.handle ?? '').replace(/^@/, '')}.</div>
          )}
        </div>
      </div>

      {/* AI strategist: a panel, not a block on the page */}
      <button type="button" className="today-ask on-lime" onClick={() => setChatOpen(true)} aria-haspopup="dialog">
        Ask Virall AI
      </button>
      {chatOpen && (
        <div className="today-chat" role="dialog" aria-label="Virall AI">
          <button type="button" onClick={() => setChatOpen(false)} className="today-chat-x" aria-label="Close">Close</button>
          <StrategistCard
            theme="neon-editorial"
            messages={data.chat.length ? data.chat : [{ role: 'ai', text: `Hi ${firstName}. Ask me what to post today, or what's holding your account back.` }]}
            quickActions={['What should I post today?', 'Why did my last post flop?', 'Plan my week']}
          />
        </div>
      )}
    </div>
  );
}

function Header({ date, title, right }: { date: string; title: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20, marginBottom: 26, flexWrap: 'wrap' }}>
      <div>
        <div style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 6 }}>{date}</div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 400, fontSize: 'clamp(34px, 4vw, 52px)', lineHeight: 1.02, letterSpacing: '-.02em', margin: 0, color: 'var(--fg)' }}>{title}</h1>
      </div>
      {right}
    </div>
  );
}
