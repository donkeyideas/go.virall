'use client';

import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { completeOnboarding, getOnboardingContext } from '@/lib/actions/onboarding';
import { notifyLimit } from '@/lib/limit-prompt';

/**
 * Onboarding, rebuilt around the one thing everything depends on: a connected
 * account (finding B1). Mirrors the app: connect, see your score, pick a goal.
 * The theme picker moved to Settings; new users start on Neon Editorial,
 * the look of the site they signed up from.
 */

type Mission = 'grow-audience' | 'monetize' | 'launch-product' | 'community' | 'land-deals';

const MISSIONS: { id: Mission; label: string; sub: string }[] = [
  { id: 'grow-audience', label: 'Grow my audience', sub: 'More followers and reach' },
  { id: 'monetize', label: 'Make money from my content', sub: 'Turn a following into income' },
  { id: 'land-deals', label: 'Land brand deals', sub: 'Sponsorships and partnerships' },
  { id: 'community', label: 'Build a community', sub: 'Deeper engagement, loyal fans' },
  { id: 'launch-product', label: 'Launch a product', sub: 'Courses, digital products, a shop' },
];

const PLATFORMS = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'twitch', label: 'Twitch' },
];

const PENDING_CONNECT_KEY = 'gv_pending_connect';

type Preview = {
  score: number;
  confidence: 'high' | 'low';
  stats: {
    followers: number;
    engagementRate: number | null;
    typicalRate: number;
    postsLast30d: number | null;
    daysSinceLastPost: number | null;
  };
  issues: { title: string; detail: string }[];
  strength: string | null;
};

type Connected = { platform: string; handle: string; displayName: string; followers: number; preview: Preview | null };

function fmt(n: number | null | undefined) {
  if (n == null) return '–';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

const ink = 'var(--ink)';
const paper = 'var(--paper)';
const mono = "'JetBrains Mono', monospace";
const display = "'Fraunces', serif";

const btn: CSSProperties = {
  height: 52, padding: '0 26px', borderRadius: 999, border: `1.5px solid ${ink}`, background: ink, color: paper,
  fontWeight: 700, fontSize: 15, cursor: 'pointer',
};
const ghost: CSSProperties = { background: 'none', border: 'none', color: ink, opacity: 0.7, fontSize: 14, cursor: 'pointer', textDecoration: 'underline' };

export default function OnboardingPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [platform, setPlatform] = useState('instagram');
  const [handle, setHandle] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [connected, setConnected] = useState<Connected | null>(null);
  const [mission, setMission] = useState<Mission>('grow-audience');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'neon-editorial');
    (async () => {
      let pending: { platform: string; handle: string } | null = null;
      try {
        const raw = localStorage.getItem(PENDING_CONNECT_KEY);
        if (raw) pending = JSON.parse(raw);
      } catch { /* ignore */ }
      const ctx = await getOnboardingContext().catch(() => null);
      if (ctx && !('error' in ctx)) {
        pending = pending ?? ctx.pending;
        const acct = ctx.accounts[0];
        if (acct) {
          // Already connected (started in the app): go straight to the goal.
          setConnected({ platform: acct.platform, handle: acct.platform_username, displayName: acct.platform_username, followers: acct.follower_count ?? 0, preview: null });
          setStep(3);
        }
      }
      if (pending) {
        if (PLATFORMS.some((p) => p.id === pending!.platform)) setPlatform(pending.platform);
        setHandle(pending.handle);
      }
      setReady(true);
    })();
  }, []);

  async function connect(e: FormEvent) {
    e.preventDefault();
    if (!handle.trim() || connecting) return;
    setConnecting(true);
    setConnectError(null);
    try {
      const res = await fetch('/api/platforms/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, username: handle.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.data) {
        notifyLimit(json?.error);
        setConnectError(json?.error?.message ?? 'We couldn’t connect that account. Try again in a minute.');
        return;
      }
      const d = json.data;
      setConnected({
        platform,
        handle: d.account?.platform_username ?? handle.trim(),
        displayName: d.profile?.displayName ?? handle.trim(),
        followers: d.profile?.followersCount ?? 0,
        preview: d.preview ?? null,
      });
      try { localStorage.removeItem(PENDING_CONNECT_KEY); } catch { /* ignore */ }
      setStep(2);
    } catch {
      setConnectError('Network error. Check your connection and try again.');
    } finally {
      setConnecting(false);
    }
  }

  async function finish() {
    setSaving(true);
    setSaveError(null);
    const result = await completeOnboarding({ theme: 'neon-editorial', mission, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }).catch((e) => ({ error: String(e) }));
    if ('error' in result && result.error) {
      setSaveError(result.error);
      setSaving(false);
      return;
    }
    // Chose a paid plan on the pricing page before signing up: go to checkout.
    try {
      const raw = localStorage.getItem('gv_pending_plan');
      if (raw) {
        localStorage.removeItem('gv_pending_plan');
        const p = JSON.parse(raw) as { tier?: string; interval?: string };
        if (p.tier && ['creator', 'pro', 'agency'].includes(p.tier)) {
          window.location.href = `/settings?tab=billing&upgrade=${p.tier}&interval=${p.interval === 'year' ? 'year' : 'month'}`;
          return;
        }
      }
    } catch { /* ignore */ }
    window.location.href = '/today';
  }

  const steps = ['Connect', 'Your score', 'Your goal'];

  return (
    <main style={{ minHeight: '100vh', background: paper, color: ink, padding: '40px 20px 60px' }}>
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        <div style={{ fontFamily: display, fontWeight: 900, fontStyle: 'italic', fontSize: 24, marginBottom: 36 }}>Go Virall</div>

        <ol aria-label="Progress" style={{ display: 'flex', gap: 8, listStyle: 'none', padding: 0, margin: '0 0 28px' }}>
          {steps.map((s, i) => (
            <li key={s} style={{ flex: 1 }}>
              <div style={{ height: 4, borderRadius: 2, background: i + 1 <= step ? ink : 'rgba(11,11,11,.15)' }} />
              <div style={{ fontFamily: mono, fontSize: 10.5, letterSpacing: '.14em', marginTop: 8, opacity: i + 1 === step ? 1 : 0.5 }}>
                {i + 1}. {s.toUpperCase()}
              </div>
            </li>
          ))}
        </ol>

        {step === 1 && (
          <section>
            <h1 style={{ fontFamily: display, fontWeight: 300, fontStyle: 'italic', fontSize: 'clamp(40px, 7vw, 60px)', lineHeight: 0.95, letterSpacing: '-.02em', margin: 0 }}>
              Which account <b style={{ fontStyle: 'normal', fontWeight: 900 }}>are we growing?</b>
            </h1>
            <p style={{ fontSize: 16, lineHeight: 1.55, margin: '16px 0 24px', maxWidth: 520 }}>
              Type the handle. No login, no password. We read the public profile and show you your score in a few seconds.
            </p>

            <div role="radiogroup" aria-label="Platform" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={platform === p.id}
                  onClick={() => setPlatform(p.id)}
                  style={{
                    height: 40, padding: '0 16px', borderRadius: 999, border: `1.5px solid ${ink}`, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                    background: platform === p.id ? ink : 'transparent', color: platform === p.id ? paper : ink,
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <form onSubmit={connect} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <label className="vh" htmlFor="ob-handle">Handle</label>
              <input
                id="ob-handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@yourhandle"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus={ready}
                style={{ flex: '1 1 260px', minWidth: 0, height: 52, padding: '0 20px', borderRadius: 999, border: `1.5px solid ${ink}`, background: '#fff', color: ink, fontSize: 16 }}
              />
              <button type="submit" disabled={connecting || !handle.trim()} style={{ ...btn, flex: '0 0 auto', opacity: !handle.trim() ? 0.6 : 1, cursor: connecting ? 'wait' : 'pointer' }}>
                {connecting ? 'Reading your profile…' : 'Connect'}
              </button>
            </form>

            {connecting && (
              <p style={{ fontSize: 13.5, marginTop: 12, opacity: 0.7 }}>
                This takes up to 20 seconds. Some platforms make us knock twice.
              </p>
            )}
            {connectError && (
              <div role="alert" style={{ marginTop: 14, padding: '14px 16px', border: `1.5px solid ${ink}`, borderRadius: 14, background: '#fff', fontSize: 14.5, lineHeight: 1.5 }}>
                {connectError}
                <div style={{ fontSize: 13, opacity: 0.7, marginTop: 6 }}>
                  Check the spelling and that the account is public. Instagram and TikTok sometimes block us for a minute; trying again usually works.
                </div>
              </div>
            )}

            <div style={{ marginTop: 28 }}>
              <button type="button" onClick={() => setStep(3)} style={ghost}>
                Skip for now. I&rsquo;ll connect later in Settings.
              </button>
            </div>
          </section>
        )}

        {step === 2 && connected && (
          <section>
            <div style={{ fontFamily: mono, fontSize: 12, letterSpacing: '.1em', opacity: 0.7 }}>
              @{connected.handle} &middot; {fmt(connected.followers)} FOLLOWERS
            </div>
            {connected.preview ? (
              <>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 8 }}>
                  <span style={{ fontFamily: display, fontWeight: 900, fontStyle: 'italic', fontSize: 120, lineHeight: 0.85, letterSpacing: '-.04em' }}>
                    {connected.preview.score}
                  </span>
                  <span style={{ fontFamily: mono, fontSize: 13, opacity: 0.6 }}>/ 100</span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                  {[
                    connected.preview.stats.engagementRate != null && `Engagement ${connected.preview.stats.engagementRate}% (typical ${connected.preview.stats.typicalRate}%)`,
                    connected.preview.stats.postsLast30d != null && `About ${connected.preview.stats.postsLast30d} posts a month`,
                    connected.preview.stats.daysSinceLastPost != null && `Last post ${connected.preview.stats.daysSinceLastPost}d ago`,
                  ]
                    .filter(Boolean)
                    .map((t) => (
                      <span key={String(t)} style={{ fontFamily: mono, fontSize: 12, padding: '6px 10px', border: `1px solid ${ink}`, borderRadius: 6 }}>{t}</span>
                    ))}
                </div>

                {connected.preview.strength && (
                  <p style={{ margin: '20px 0 0', fontSize: 16, lineHeight: 1.5, background: 'var(--lime)', padding: '12px 14px', borderRadius: 10 }}>
                    {connected.preview.strength}
                  </p>
                )}

                <h2 style={{ fontFamily: display, fontWeight: 900, fontSize: 24, margin: '28px 0 6px' }}>
                  {connected.preview.issues.length ? 'What’s holding it back' : 'Nothing obvious holding it back'}
                </h2>
                <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {connected.preview.issues.map((iss, i) => (
                    <li key={i} style={{ display: 'grid', gridTemplateColumns: '28px 1fr', gap: 10, padding: '14px 0', borderTop: '1px solid rgba(11,11,11,.15)' }}>
                      <span style={{ fontFamily: display, fontStyle: 'italic', fontSize: 22, lineHeight: 1 }}>{i + 1}</span>
                      <span style={{ fontSize: 15, lineHeight: 1.5 }}>
                        <b>{iss.title}</b> <span style={{ opacity: 0.8 }}>{iss.detail}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                {connected.preview.confidence === 'low' && (
                  <p style={{ fontSize: 13, opacity: 0.65, marginTop: 8 }}>
                    Based on limited public data. It sharpens as we read more of your posts.
                  </p>
                )}
              </>
            ) : (
              <p style={{ fontSize: 16, marginTop: 12 }}>Connected. Your numbers are on the dashboard.</p>
            )}

            <div style={{ marginTop: 28 }}>
              <button type="button" onClick={() => setStep(3)} style={btn}>
                Next: pick your goal
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section>
            <h1 style={{ fontFamily: display, fontWeight: 300, fontStyle: 'italic', fontSize: 'clamp(36px, 6vw, 52px)', lineHeight: 0.95, letterSpacing: '-.02em', margin: 0 }}>
              What matters most <b style={{ fontStyle: 'normal', fontWeight: 900 }}>right now?</b>
            </h1>
            <p style={{ fontSize: 15.5, lineHeight: 1.5, margin: '14px 0 22px' }}>
              Your AI strategist and your daily ideas lean toward this. You can change it any time.
            </p>
            <div role="radiogroup" aria-label="Goal" style={{ display: 'grid', gap: 10 }}>
              {MISSIONS.map((m) => {
                const on = mission === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setMission(m.id)}
                    style={{
                      textAlign: 'left', padding: '16px 18px', borderRadius: 14, border: `1.5px solid ${ink}`, cursor: 'pointer',
                      background: on ? ink : '#fff', color: on ? paper : ink, boxShadow: on ? '4px 4px 0 var(--lime)' : 'none',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{m.label}</div>
                    <div style={{ fontSize: 13.5, opacity: 0.75, marginTop: 2 }}>{m.sub}</div>
                  </button>
                );
              })}
            </div>
            {saveError && <p role="alert" style={{ marginTop: 14, fontSize: 14 }}>{saveError}</p>}
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 24, flexWrap: 'wrap' }}>
              <button type="button" onClick={finish} disabled={saving} style={{ ...btn, cursor: saving ? 'wait' : 'pointer' }}>
                {saving ? 'Setting up…' : connected ? 'Take me to my dashboard' : 'Finish'}
              </button>
              {!connected && (
                <button type="button" onClick={() => setStep(1)} style={ghost}>Back: connect an account</button>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
