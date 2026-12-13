'use client';

import { useEffect, useState } from 'react';
import { LIMIT_EVENT, trackClient, type LimitError } from '@/lib/limit-prompt';

/**
 * Upgrade prompt shown the moment a free user hits a limit (finding A7: ask
 * where the want is, not in Settings). Mounted once in the dashboard layout;
 * opened by notifyLimit() from any page.
 */
export function LimitPrompt() {
  const [err, setErr] = useState<LimitError | null>(null);
  const [theme, setTheme] = useState('glassmorphic');

  useEffect(() => {
    function onLimit(e: Event) {
      const detail = (e as CustomEvent<LimitError>).detail;
      setTheme(document.documentElement.getAttribute('data-theme') ?? 'glassmorphic');
      setErr(detail);
      trackClient('paywall_viewed', { source: 'limit', resource: detail?.details?.resource });
    }
    window.addEventListener(LIMIT_EVENT, onLimit);
    return () => window.removeEventListener(LIMIT_EVENT, onLimit);
  }, []);

  useEffect(() => {
    if (!err) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setErr(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [err]);

  if (!err) return null;

  const isEditorial = theme === 'neon-editorial';
  const isNeumorphic = theme === 'neumorphic';
  const fg = isEditorial ? 'var(--ink)' : 'var(--fg)';
  const limit = err.details?.limit ?? 0;
  const used = Math.min(err.details?.used ?? limit, limit || 1);
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
  const resource = err.details?.resource;
  const what = resource === 'aiMessages' ? 'strategist messages' : resource === 'platforms' ? 'connected accounts' : 'AI generations';

  function upgrade() {
    trackClient('upgrade_clicked', { source: 'limit', resource: err?.details?.resource });
    setErr(null);
    window.location.assign('/settings?tab=billing&upgrade=creator');
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="limit-title"
      onClick={(e) => { if (e.target === e.currentTarget) setErr(null); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20, background: 'rgba(0,0,0,.55)', backdropFilter: 'blur(8px)',
      }}
    >
      <div
        style={{
          width: '100%', maxWidth: 440, borderRadius: isNeumorphic ? 24 : 20, padding: 28, color: fg,
          ...(isEditorial
            ? { background: 'var(--paper)', border: '2px solid var(--ink)', boxShadow: '6px 6px 0 var(--ink)' }
            : isNeumorphic
            ? { background: 'var(--surface, var(--bg))', boxShadow: 'var(--out-lg)' }
            : { background: 'var(--glass-bg, var(--bg))', border: '1px solid var(--line, rgba(255,255,255,.12))' }),
        }}
      >
        <div style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 11, letterSpacing: '.14em', opacity: 0.7 }}>
          {used} OF {limit} {what.toUpperCase()} USED
        </div>
        <div
          aria-hidden="true"
          style={{ height: 6, borderRadius: 3, marginTop: 10, background: 'var(--line, rgba(127,127,127,.25))', overflow: 'hidden' }}
        >
          <div style={{ width: `${pct}%`, height: '100%', background: isEditorial ? 'var(--hot)' : 'var(--color-primary)' }} />
        </div>
        <h3
          id="limit-title"
          style={{
            fontFamily: 'var(--font-display)', fontWeight: isEditorial ? 900 : 600, fontSize: 24, lineHeight: 1.15,
            margin: '18px 0 10px',
          }}
        >
          You&rsquo;re on a roll.
        </h3>
        <p style={{ fontSize: 14.5, lineHeight: 1.55, opacity: 0.85, margin: 0 }}>{err.message}</p>
        <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: '12px 0 0' }}>
          <b>Creator</b> gives you unlimited AI generations and strategist messages, and up to 10 connected accounts.
        </p>
        <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
          <button
            onClick={upgrade}
            style={{
              height: 44, padding: '0 22px', borderRadius: isNeumorphic ? 14 : 999, border: 'none', fontSize: 14.5,
              fontWeight: 700, cursor: 'pointer',
              ...(isEditorial
                ? { background: 'var(--ink)', color: 'var(--paper)' }
                : isNeumorphic
                ? { background: 'var(--bg)', color: 'var(--color-primary)', boxShadow: 'var(--out-sm)' }
                : { background: 'var(--color-primary)', color: 'var(--color-on-primary, #fff)' }),
            }}
          >
            Upgrade to Creator
          </button>
          <button
            onClick={() => setErr(null)}
            style={{
              height: 44, padding: '0 18px', borderRadius: isNeumorphic ? 14 : 999, fontSize: 14, fontWeight: 500,
              cursor: 'pointer', background: 'transparent', color: fg,
              border: isEditorial ? '1.5px solid var(--ink)' : '1px solid var(--line, rgba(127,127,127,.35))',
            }}
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
