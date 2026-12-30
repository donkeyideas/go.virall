'use client';

import { useState } from 'react';

type Check = { id: string; name: string; pass: boolean; note: string };
type Result = { top: { id: string; name: string; fix: string; rewrite: string }; checks: Check[] };

/**
 * "Check my hook": an AI read of the draft against the principles behind posts
 * that spread, with the one change that helps most and a rewritten opening line.
 */
export function HookCheck({ platform, hook, caption, onUse }: { platform: string; hook: string; caption: string; onUse: (rewrite: string) => void }) {
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = hook.trim().length >= 3;

  async function run() {
    setBusy(true);
    setErr('');
    try {
      const r = await fetch('/api/score/hook-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, hook, caption }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error?.message ?? 'The hook check is busy. Try again in a minute.');
      setRes((j?.data ?? j) as Result);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Try again in a minute.');
    }
    setBusy(false);
  }

  return (
    <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--rule, rgba(0,0,0,.12))' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--fg)' }}>Hook check</div>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Why would someone stop, save or share this?</div>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={!ready || busy}
          style={{ font: 'inherit', fontWeight: 600, fontSize: 13, padding: '8px 14px', borderRadius: 10, border: '1.5px solid var(--line)', background: ready ? 'var(--ink)' : 'transparent', color: ready ? 'var(--paper)' : 'var(--muted)', cursor: ready && !busy ? 'pointer' : 'default', whiteSpace: 'nowrap', opacity: busy ? 0.6 : 1 }}
        >
          {busy ? 'Checking...' : res ? 'Check again' : 'Check my hook'}
        </button>
      </div>
      {!ready && !res && <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>Write an opening line first.</p>}
      {err && <p style={{ fontSize: 13, color: 'var(--color-bad)', margin: '6px 0 0' }}>{err}</p>}
      {res && (
        <>
          <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--paper-2, rgba(0,0,0,.04))', marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>Biggest win: {res.top.name}</div>
            <div style={{ fontSize: 13.5, color: 'var(--fg)', lineHeight: 1.45 }}>{res.top.fix}</div>
            {res.top.rewrite && (
              <div style={{ marginTop: 10, fontSize: 13.5, color: 'var(--fg)', fontWeight: 600, lineHeight: 1.4 }}>
                &ldquo;{res.top.rewrite}&rdquo;
                <div style={{ marginTop: 8 }}>
                  <button type="button" onClick={() => onUse(res.top.rewrite)} style={{ font: 'inherit', fontSize: 12.5, fontWeight: 600, background: 'none', border: 'none', padding: 0, color: 'var(--fg)', textDecoration: 'underline', cursor: 'pointer' }}>
                    Use this opening
                  </button>
                </div>
              </div>
            )}
          </div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {res.checks.map((c) => (
              <li key={c.id} style={{ display: 'grid', gridTemplateColumns: '18px 1fr', gap: 8, fontSize: 12.5, color: 'var(--fg)' }}>
                <span aria-label={c.pass ? 'Yes' : 'Not yet'} style={{ fontWeight: 700, color: c.pass ? 'var(--color-good)' : 'var(--muted)' }}>{c.pass ? 'Yes' : '--'}</span>
                <span><b style={{ fontWeight: 600 }}>{c.name}.</b> <span style={{ color: 'var(--muted)' }}>{c.note}</span></span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
