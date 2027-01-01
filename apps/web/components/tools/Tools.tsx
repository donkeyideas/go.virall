'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';

/* The free tools on /tools. Styles live in globals.css (tl-*). */

const PLATFORMS = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'facebook', label: 'Facebook' },
] as const;

const FORMATS: Record<string, { id: string; label: string }[]> = {
  instagram: [{ id: 'reel', label: 'Reel' }, { id: 'carousel', label: 'Carousel' }, { id: 'static', label: 'Photo post' }, { id: 'story', label: 'Story' }],
  tiktok: [{ id: 'short', label: 'Video' }, { id: 'carousel', label: 'Photo carousel' }],
  youtube: [{ id: 'short', label: 'Short' }, { id: 'long-video', label: 'Long video' }],
  x: [{ id: 'static', label: 'Post' }, { id: 'thread', label: 'Thread' }, { id: 'short', label: 'Video' }],
  linkedin: [{ id: 'static', label: 'Post' }, { id: 'carousel', label: 'Carousel' }, { id: 'article', label: 'Article' }],
  facebook: [{ id: 'reel', label: 'Reel' }, { id: 'static', label: 'Post' }, { id: 'story', label: 'Story' }],
};

async function callTool<T>(body: Record<string, unknown>): Promise<{ left: number; result: T }> {
  let res: Response;
  try {
    res = await fetch('/api/public/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Network error. Check your connection and try again.');
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.data) throw new Error(j?.error?.message ?? 'Something went wrong. Try again in a minute.');
  return j.data;
}

function PlatformSelect({ value, onChange, only }: { value: string; onChange: (v: string) => void; only?: string[] }) {
  return (
    <label className="tl-field">
      <span>Platform</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {PLATFORMS.filter((p) => !only || only.includes(p.id)).map((p) => (
          <option key={p.id} value={p.id}>{p.label}</option>
        ))}
      </select>
    </label>
  );
}

function Err({ msg }: { msg: string }) {
  if (!msg) return null;
  const limit = /free runs|busy today/.test(msg);
  return (
    <p className="tl-err" role="alert">
      {msg} {limit && <Link href="/signup">Make a free account</Link>}
    </p>
  );
}

function Left({ n, what }: { n: number | null; what: string }) {
  if (n === null) return null;
  return <p className="tl-left">{n > 0 ? `${n} free ${what}${n === 1 ? '' : 's'} left today.` : `That was your last free ${what} today.`} <Link href="/signup">Get unlimited with a free account</Link></p>;
}

function Bar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <span className="tl-bar" aria-hidden="true">
      <span style={{ width: `${v}%`, background: v >= 70 ? 'var(--lime)' : v >= 40 ? '#f5c542' : 'var(--hot, #ff3e88)' }} />
    </span>
  );
}

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="tl-link"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        });
      }}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

export function ToolCard({ children }: { children: ReactNode }) {
  return <div className="tl-card">{children}</div>;
}

/* ---------- Hook checker ---------- */

type HookResult = { top: { id: string; name: string; fix: string; rewrite: string }; checks: { id: string; name: string; pass: boolean; note: string }[] };

export function HookCheckerTool() {
  const [platform, setPlatform] = useState('instagram');
  const [hook, setHook] = useState('');
  const [caption, setCaption] = useState('');
  const [res, setRes] = useState<HookResult | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy || hook.trim().length < 3) return;
    setBusy(true);
    setErr('');
    try {
      const d = await callTool<HookResult>({ tool: 'hook-check', platform, hook, caption });
      setRes(d.result);
      setLeft(d.left);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  const passed = res ? res.checks.filter((c) => c.pass).length : 0;

  return (
    <ToolCard>
      <form onSubmit={run}>
        <PlatformSelect value={platform} onChange={setPlatform} />
        <label className="tl-field">
          <span>Your opening line (the hook)</span>
          <textarea rows={2} maxLength={300} value={hook} onChange={(e) => setHook(e.target.value)} placeholder="I grew 4,000 followers in 30 days by posting less" />
        </label>
        <label className="tl-field">
          <span>Rest of the post or script (optional)</span>
          <textarea rows={3} maxLength={1500} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Paste the caption or what you say after the hook" />
        </label>
        <button className="tl-btn" disabled={busy || hook.trim().length < 3}>{busy ? 'Checking...' : 'Check my hook'}</button>
      </form>
      <Err msg={err} />
      {res && (
        <div className="tl-result">
          <p className="tl-big">{passed} of {res.checks.length} checks passed</p>
          <div className="tl-win">
            <p className="tl-muted">Biggest win: {res.top.name}</p>
            <p>{res.top.fix}</p>
            {res.top.rewrite && (
              <>
                <p className="tl-quote">{`\u201C${res.top.rewrite}\u201D`}</p>
                <Copy text={res.top.rewrite} />
              </>
            )}
          </div>
          <ul className="tl-checks">
            {res.checks.map((c) => (
              <li key={c.id}>
                <b className={c.pass ? 'tl-yes' : 'tl-no'}>{c.pass ? 'Yes' : 'Not yet'}</b>
                <span><strong>{c.name}.</strong> {c.note}</span>
              </li>
            ))}
          </ul>
          <Left n={left} what="check" />
        </div>
      )}
    </ToolCard>
  );
}

/* ---------- Viral score ---------- */

type ScoreResult = { score: number; signals: { key: string; label: string; value: number; tip: string }[]; improvements: { label: string; delta: number; action: string }[] };

export function ViralScoreTool() {
  const [platform, setPlatform] = useState('instagram');
  const [format, setFormat] = useState('reel');
  const [hook, setHook] = useState('');
  const [caption, setCaption] = useState('');
  const [res, setRes] = useState<ScoreResult | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  function pickPlatform(p: string) {
    setPlatform(p);
    setFormat(FORMATS[p][0].id);
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy || hook.trim().length < 3) return;
    setBusy(true);
    setErr('');
    try {
      const d = await callTool<ScoreResult>({ tool: 'viral-score', platform, format, hook, caption });
      setRes(d.result);
      setLeft(d.left);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <ToolCard>
      <form onSubmit={run}>
        <div className="tl-row">
          <PlatformSelect value={platform} onChange={pickPlatform} />
          <label className="tl-field">
            <span>Format</span>
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              {FORMATS[platform].map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
        </div>
        <label className="tl-field">
          <span>Hook</span>
          <textarea rows={2} maxLength={300} value={hook} onChange={(e) => setHook(e.target.value)} placeholder="3 things I wish I knew before my first brand deal" />
        </label>
        <label className="tl-field">
          <span>Caption with hashtags (optional)</span>
          <textarea rows={4} maxLength={2200} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Paste your caption. Hashtags count too." />
        </label>
        <button className="tl-btn" disabled={busy || hook.trim().length < 3}>{busy ? 'Scoring...' : 'Score my post'}</button>
      </form>
      <Err msg={err} />
      {res && (
        <div className="tl-result">
          <p className="tl-score">{res.score}<small>/100</small></p>
          <ul className="tl-signals">
            {res.signals.map((s) => (
              <li key={s.key}>
                <span className="tl-sig-top"><strong>{s.label}</strong><span>{s.value}</span></span>
                <Bar value={s.value} />
                <span className="tl-muted">{s.tip}</span>
              </li>
            ))}
          </ul>
          {res.improvements.length > 0 && (
            <div className="tl-win">
              <p className="tl-muted">Fix these first</p>
              <ol>
                {res.improvements.map((i) => <li key={i.label}>{i.action} <span className="tl-muted">(up to +{i.delta})</span></li>)}
              </ol>
            </div>
          )}
          <p className="tl-note">This free score reads the draft only. In the app it also looks at your account: how often you post and what has worked for you before.</p>
          <Left n={left} what="score" />
        </div>
      )}
    </ToolCard>
  );
}

/* ---------- Engagement rate (runs in the browser) ---------- */

const ER_GUIDE: Record<string, [number, number]> = {
  instagram: [1, 3.5],
  tiktok: [3, 9],
  youtube: [2, 6],
  x: [0.5, 2],
  linkedin: [1.5, 4],
  facebook: [0.5, 2],
};

export function EngagementRateTool() {
  const [platform, setPlatform] = useState('instagram');
  const [followers, setFollowers] = useState('');
  const [likes, setLikes] = useState('');
  const [comments, setComments] = useState('');
  const [shares, setShares] = useState('');
  const [saves, setSaves] = useState('');
  const [posts, setPosts] = useState('1');

  const num = (s: string) => Math.max(0, Number(String(s).replace(/[, ]/g, '')) || 0);
  const f = num(followers);
  const n = Math.max(1, num(posts));
  const total = num(likes) + num(comments) + num(shares) + num(saves);
  const rate = f > 0 ? (total / n / f) * 100 : null;
  const [lo, hi] = ER_GUIDE[platform];
  const verdict = rate === null ? '' : rate < lo ? 'Below what most accounts on this platform see.' : rate > hi ? 'Above what most accounts on this platform see. Brands like this number.' : 'Right in the normal range for this platform.';

  return (
    <ToolCard>
      <div className="tl-row">
        <PlatformSelect value={platform} onChange={setPlatform} />
        <label className="tl-field"><span>Followers</span><input inputMode="numeric" value={followers} onChange={(e) => setFollowers(e.target.value)} placeholder="12,400" /></label>
      </div>
      <div className="tl-row">
        <label className="tl-field"><span>Likes</span><input inputMode="numeric" value={likes} onChange={(e) => setLikes(e.target.value)} placeholder="540" /></label>
        <label className="tl-field"><span>Comments</span><input inputMode="numeric" value={comments} onChange={(e) => setComments(e.target.value)} placeholder="38" /></label>
      </div>
      <div className="tl-row">
        <label className="tl-field"><span>Shares (optional)</span><input inputMode="numeric" value={shares} onChange={(e) => setShares(e.target.value)} placeholder="12" /></label>
        <label className="tl-field"><span>Saves (optional)</span><input inputMode="numeric" value={saves} onChange={(e) => setSaves(e.target.value)} placeholder="20" /></label>
      </div>
      <label className="tl-field tl-narrow"><span>Across how many posts</span><input inputMode="numeric" value={posts} onChange={(e) => setPosts(e.target.value)} /></label>
      {rate !== null && (
        <div className="tl-result">
          <p className="tl-score">{rate.toFixed(2)}<small>%</small></p>
          <p>{verdict}</p>
          <p className="tl-muted">Typical range on {PLATFORMS.find((p) => p.id === platform)!.label}: about {lo}% to {hi}% of followers per post. It changes a lot with account size: smaller accounts usually run higher.</p>
          <p className="tl-note">Go Virall works this out for every post on its own once you add your account, and tracks it week to week. <Link href="/signup">Try it free</Link></p>
        </div>
      )}
    </ToolCard>
  );
}

/* ---------- Rate calculator (runs in the browser) ---------- */

// Dollars per 1,000 followers for one standard sponsored post. A starting point
// built from the common industry rule of thumb (about $100 per 10K followers on
// Instagram), adjusted per platform. Not a quote.
const PER_K: Record<string, number> = { instagram: 10, tiktok: 7, youtube: 20, x: 2, linkedin: 10, facebook: 6 };
const KINDS: Record<string, { id: string; label: string; x: number }[]> = {
  instagram: [{ id: 'reel', label: 'Reel', x: 1.3 }, { id: 'post', label: 'Feed post or carousel', x: 1 }, { id: 'story', label: 'Story (3 frames)', x: 0.6 }],
  tiktok: [{ id: 'video', label: 'Video', x: 1 }],
  youtube: [{ id: 'integration', label: 'Mention inside a video (60 to 90 seconds)', x: 1 }, { id: 'dedicated', label: 'Whole video about the brand', x: 2.2 }, { id: 'short', label: 'Short', x: 0.5 }],
  x: [{ id: 'post', label: 'Post', x: 1 }, { id: 'thread', label: 'Thread', x: 1.6 }],
  linkedin: [{ id: 'post', label: 'Post', x: 1 }, { id: 'carousel', label: 'Document or carousel', x: 1.3 }],
  facebook: [{ id: 'reel', label: 'Reel', x: 1.2 }, { id: 'post', label: 'Post', x: 1 }],
};

function money(n: number) {
  const step = n >= 10000 ? 500 : n >= 1000 ? 50 : 5;
  return `$${Math.max(10, Math.round(n / step) * step).toLocaleString('en-US')}`;
}

export function RateCalculatorTool() {
  const [platform, setPlatform] = useState('instagram');
  const [kind, setKind] = useState('reel');
  const [followers, setFollowers] = useState('');
  const [er, setEr] = useState('');
  const [usage, setUsage] = useState(false);

  const out = useMemo(() => {
    const f = Math.max(0, Number(followers.replace(/[, ]/g, '')) || 0);
    if (f < 500) return null;
    const k = KINDS[platform].find((x) => x.id === kind) ?? KINDS[platform][0];
    const mid = ER_GUIDE[platform].reduce((a, b) => a + b) / 2;
    const e = Number(er) > 0 ? Math.min(2, Math.max(0.6, Number(er) / mid)) : 1;
    const base = (f / 1000) * PER_K[platform] * k.x * e * (usage ? 1.3 : 1);
    return { low: base * 0.7, high: base * 1.5 };
  }, [platform, kind, followers, er, usage]);

  function pick(p: string) {
    setPlatform(p);
    setKind(KINDS[p][0].id);
  }

  return (
    <ToolCard>
      <div className="tl-row">
        <PlatformSelect value={platform} onChange={pick} />
        <label className="tl-field">
          <span>What the brand wants</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS[platform].map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </label>
      </div>
      <div className="tl-row">
        <label className="tl-field"><span>Followers</span><input inputMode="numeric" value={followers} onChange={(e) => setFollowers(e.target.value)} placeholder="25,000" /></label>
        <label className="tl-field"><span>Engagement rate % (optional)</span><input inputMode="decimal" value={er} onChange={(e) => setEr(e.target.value)} placeholder="3.2" /></label>
      </div>
      <label className="tl-check"><input type="checkbox" checked={usage} onChange={(e) => setUsage(e.target.checked)} /> The brand wants to use the video in its own ads</label>
      {out && (
        <div className="tl-result">
          <p className="tl-score tl-range">{money(out.low)} <small>to</small> {money(out.high)}</p>
          <p>A fair starting range for one {(KINDS[platform].find((k) => k.id === kind) ?? KINDS[platform][0]).label.toLowerCase()}. Quote near the top if your engagement is strong, your niche pays well (finance, tech, beauty), or the brand wants it fast.</p>
          <p className="tl-note">This is an estimate from common industry rules of thumb, not a quote. Go Virall&apos;s media kit shows brands your real numbers, so you can back the price up. <Link href="/signup">Make your media kit free</Link></p>
        </div>
      )}
      {!out && <p className="tl-muted">Type your follower count to see a range.</p>}
    </ToolCard>
  );
}

/* ---------- Ideas and captions (AI) ---------- */

type Idea = { title?: string; hook?: string; angle?: string; format?: string; principleName?: string | null; why?: string };
type Caption = { text?: string; callToAction?: string; hashtags?: string[]; principleName?: string | null; why?: string };

function Why({ name, why }: { name?: string | null; why?: string }) {
  if (!name && !why) return null;
  return <p className="tl-why"><strong>Why it works{name ? `: ${name}.` : '.'}</strong> {why}</p>;
}

export function IdeasTool() {
  const [platform, setPlatform] = useState('instagram');
  const [topic, setTopic] = useState('');
  const [res, setRes] = useState<Idea[] | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy || topic.trim().length < 2) return;
    setBusy(true);
    setErr('');
    try {
      const d = await callTool<Idea[]>({ tool: 'ideas', platform, topic });
      setRes(d.result);
      setLeft(d.left);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <ToolCard>
      <form onSubmit={run}>
        <PlatformSelect value={platform} onChange={setPlatform} />
        <label className="tl-field">
          <span>What's your account about?</span>
          <input maxLength={160} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Home workouts for busy parents" />
        </label>
        <button className="tl-btn" disabled={busy || topic.trim().length < 2}>{busy ? 'Thinking...' : 'Give me 3 ideas'}</button>
      </form>
      <Err msg={err} />
      {res && (
        <div className="tl-result">
          {res.map((i, n) => (
            <div key={n} className="tl-item">
              <p className="tl-item-title">{i.title}</p>
              {i.hook && <p className="tl-quote">{`\u201C${i.hook}\u201D`}</p>}
              {i.angle && <p className="tl-muted">{i.angle}</p>}
              <Why name={i.principleName} why={i.why} />
            </div>
          ))}
          <p className="tl-note">In the app, ideas are built from your own posts and what your audience reacts to, with a fresh idea of the day every morning.</p>
          <Left n={left} what="set" />
        </div>
      )}
    </ToolCard>
  );
}

export function CaptionTool() {
  const [platform, setPlatform] = useState('instagram');
  const [topic, setTopic] = useState('');
  const [res, setRes] = useState<Caption[] | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy || topic.trim().length < 2) return;
    setBusy(true);
    setErr('');
    try {
      const d = await callTool<Caption[]>({ tool: 'captions', platform, topic });
      setRes(d.result);
      setLeft(d.left);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <ToolCard>
      <form onSubmit={run}>
        <PlatformSelect value={platform} onChange={setPlatform} />
        <label className="tl-field">
          <span>What's the post about?</span>
          <textarea rows={3} maxLength={300} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Before and after of my kitchen redo, spent $900 total" />
        </label>
        <button className="tl-btn" disabled={busy || topic.trim().length < 2}>{busy ? 'Writing...' : 'Write 2 captions'}</button>
      </form>
      <Err msg={err} />
      {res && (
        <div className="tl-result">
          {res.map((c, n) => {
            const full = [c.text, c.callToAction, (c.hashtags ?? []).join(' ')].filter(Boolean).join('\n\n');
            return (
              <div key={n} className="tl-item">
                <p className="tl-pre">{full}</p>
                <Copy text={full} />
                <Why name={c.principleName} why={c.why} />
              </div>
            );
          })}
          <p className="tl-note">In the app, captions are written in your voice from your past posts, and you can score them before you post.</p>
          <Left n={left} what="set" />
        </div>
      )}
    </ToolCard>
  );
}
