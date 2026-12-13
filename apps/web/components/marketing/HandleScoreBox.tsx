'use client';

import { useState, type CSSProperties, type FormEvent } from 'react';
import Link from 'next/link';

const PLATFORMS = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'twitch', label: 'Twitch' },
] as const;

type Preview = {
  platform: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  followers: number;
  score: number;
  confidence: 'high' | 'low';
  topIssue: { title: string; detail: string } | null;
  lockedIssues: number;
  strength: string | null;
};

export const PENDING_CONNECT_KEY = 'gv_pending_connect';

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

/**
 * Homepage hero: type a handle, see your own score before signing up.
 * The handle is carried into signup and connected during onboarding.
 */
export function HandleScoreBox() {
  const [platform, setPlatform] = useState<string>('instagram');
  const [handle, setHandle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Preview | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!handle.trim() || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch('/api/public/handle-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, handle: handle.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.data) {
        setError(json?.error?.message ?? 'Something went wrong. Try again in a minute.');
      } else {
        setResult(json.data as Preview);
        try {
          localStorage.setItem(PENDING_CONNECT_KEY, JSON.stringify({ platform, handle: json.data.handle }));
        } catch {
          // storage blocked: the query string still carries it
        }
      }
    } catch {
      setError('Network error. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  const signupHref = result
    ? `/signup?platform=${encodeURIComponent(result.platform)}&handle=${encodeURIComponent(result.handle)}`
    : '/signup';

  const field: CSSProperties = {
    height: 52,
    border: '1.5px solid var(--ink)',
    borderRadius: 999,
    background: '#fff',
    color: 'var(--ink)',
    fontSize: 15,
    fontFamily: 'inherit',
  };

  return (
    <div className="mk-score" style={{ marginTop: 26, maxWidth: 620 }}>
      <p style={{ fontSize: 16, lineHeight: 1.5, margin: '0 0 14px', color: '#333', maxWidth: 520 }}>
        Type your handle. No login, no password. We read your public profile and show you what&rsquo;s holding it back.
      </p>
      <form onSubmit={submit} className="mk-score-form" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <label className="vh" htmlFor="gv-handle">Your handle</label>
        <input
          id="gv-handle"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="@yourhandle"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={120}
          style={{ ...field, flex: '1 1 220px', padding: '0 20px', minWidth: 0 }}
        />
        <label className="vh" htmlFor="gv-platform">Platform</label>
        <select
          id="gv-platform"
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          style={{ ...field, padding: '0 16px', flex: '0 0 auto' }}
        >
          {PLATFORMS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
        <button
          type="submit"
          disabled={loading || !handle.trim()}
          style={{
            height: 52,
            padding: '0 24px',
            borderRadius: 999,
            border: '1.5px solid var(--ink)',
            background: 'var(--ink)',
            color: 'var(--paper)',
            fontWeight: 700,
            fontSize: 15,
            cursor: loading ? 'wait' : 'pointer',
            opacity: !handle.trim() ? 0.6 : 1,
          }}
        >
          {loading ? 'Reading your profile…' : 'Score my account'}
        </button>
      </form>

      {!result && (
        <div style={{ marginTop: 12, fontSize: 13.5, color: '#555' }}>
          {error ? (
            <span role="alert" style={{ color: 'var(--ink)' }}>{error}</span>
          ) : (
            <>
              Or{' '}
              <Link href="/signup" style={{ color: 'var(--ink)', fontWeight: 600 }}>
                start free without a score
              </Link>
              . No card needed.
            </>
          )}
        </div>
      )}

      {result && (
        <div
          aria-live="polite"
          style={{
            marginTop: 18,
            background: 'var(--ink)',
            color: 'var(--paper)',
            borderRadius: 18,
            padding: 24,
            boxShadow: '6px 6px 0 var(--lime)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <span
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 900,
                fontStyle: 'italic',
                fontSize: 72,
                lineHeight: 0.85,
                color: 'var(--lime)',
                letterSpacing: '-.03em',
              }}
            >
              {result.score}
            </span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, opacity: 0.7 }}>/ 100</span>
          </div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, opacity: 0.7, marginTop: 8 }}>
            @{result.handle} on {PLATFORMS.find((p) => p.id === result.platform)?.label} &middot; {fmt(result.followers)} followers
          </div>

          {result.strength && (
            <p style={{ margin: '16px 0 0', fontSize: 14.5, lineHeight: 1.5, color: 'var(--lime)' }}>{result.strength}</p>
          )}

          <ol style={{ listStyle: 'none', padding: 0, margin: '16px 0 0', display: 'grid', gap: 0 }}>
            {result.topIssue && (
              <li style={{ display: 'grid', gridTemplateColumns: '22px 1fr', gap: 10, padding: '12px 0', borderTop: '1px solid rgba(244,236,222,.18)' }}>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", color: 'var(--lime)', fontSize: 13 }}>1</span>
                <span style={{ fontSize: 14.5, lineHeight: 1.5 }}>
                  <b>{result.topIssue.title}</b> <span style={{ opacity: 0.8 }}>{result.topIssue.detail}</span>
                </span>
              </li>
            )}
            {Array.from({ length: Math.min(2, result.lockedIssues) }).map((_, i) => (
              <li
                key={i}
                aria-hidden="true"
                style={{ display: 'grid', gridTemplateColumns: '22px 1fr', gap: 10, padding: '12px 0', borderTop: '1px solid rgba(244,236,222,.18)' }}
              >
                <span style={{ fontFamily: "'JetBrains Mono', monospace", color: 'var(--lime)', fontSize: 13 }}>{i + 2}</span>
                <span style={{ filter: 'blur(5px)', userSelect: 'none', fontSize: 14.5 }}>
                  {i === 0 ? 'Your best post format and when to repeat it' : 'The posting rhythm your account responds to'}
                </span>
              </li>
            ))}
          </ol>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginTop: 16 }}>
            <Link
              href={signupHref}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '14px 22px',
                borderRadius: 999,
                background: 'var(--lime)',
                color: 'var(--ink)',
                fontWeight: 700,
                fontSize: 14.5,
                textDecoration: 'none',
                border: '1.5px solid var(--lime)',
              }}
            >
              {result.lockedIssues > 0 ? `Create a free account to see all ${result.lockedIssues + 1}` : 'Create a free account to track it'}
            </Link>
            <button
              type="button"
              onClick={() => { setResult(null); setHandle(''); }}
              style={{ background: 'none', border: 'none', color: 'var(--paper)', opacity: 0.7, fontSize: 13.5, cursor: 'pointer', textDecoration: 'underline' }}
            >
              Score another handle
            </button>
          </div>
          {result.confidence === 'low' && (
            <p style={{ margin: '12px 0 0', fontSize: 12.5, opacity: 0.65 }}>
              Based on limited public data. Connecting the account gives a fuller read.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
