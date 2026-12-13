'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { getMyKit, saveMyKit, type KitForm } from '@/lib/actions/media-kit';

/**
 * Settings > Media kit. The public page fills in followers, engagement,
 * growth and top posts by itself; this is only the part a creator writes.
 */
export function MediaKitEditor({ cardStyle, headingStyle, itemStyle }: { cardStyle: CSSProperties; headingStyle: CSSProperties; itemStyle: CSSProperties }) {
  const [form, setForm] = useState<KitForm | null>(null);
  const [handle, setHandle] = useState<string | null>(null);
  const [exists, setExists] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    getMyKit().then((r) => {
      if ('error' in r) return setMsg({ ok: false, text: r.error });
      setForm(r.kit);
      setHandle(r.handle);
      setExists(r.exists);
    });
  }, []);

  if (!form) return <div style={cardStyle}><p style={{ color: 'var(--muted)', fontSize: 13 }}>Loading...</p></div>;

  const url = handle ? `${typeof window !== 'undefined' ? window.location.origin : 'https://www.govirall.com'}/kit/${handle}` : null;
  const field: CSSProperties = { width: '100%', padding: '10px 12px', fontSize: 14, color: 'var(--fg)', background: 'var(--input-bg)', border: '1px solid var(--input-border)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit' };
  const label: CSSProperties = { fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 };
  const set = <K extends keyof KitForm>(k: K, v: KitForm[K]) => setForm({ ...form, [k]: v });

  async function save() {
    if (!form) return;
    setSaving(true);
    setMsg(null);
    const r = await saveMyKit(form);
    setSaving(false);
    if ('error' in r) return setMsg({ ok: false, text: r.error });
    setExists(true);
    setHandle(r.handle);
    setMsg({ ok: true, text: form.public ? 'Saved. Your page is live.' : 'Saved. Your page is hidden.' });
  }

  return (
    <div style={cardStyle}>
      <h2 style={headingStyle}>Media kit</h2>
      <p style={{ fontSize: 14, color: 'var(--muted)', margin: '0 0 18px', lineHeight: 1.5 }}>
        A page to send brands. Followers, engagement, growth and your top posts fill in by themselves and stay current. Add the rest here.
      </p>

      {exists && url && form.public && (
        <div style={{ ...itemStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
          <a href={url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14, color: 'var(--fg)', fontWeight: 600, wordBreak: 'break-all' }}>{url.replace(/^https?:\/\//, '')}</a>
          <button
            type="button"
            onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
            style={{ fontSize: 13, padding: '6px 12px', cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--line)', borderRadius: 'var(--radius-md)' }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gap: 14 }}>
        <div>
          <label style={label} htmlFor="mk-headline">One line about you</label>
          <input id="mk-headline" style={field} maxLength={140} value={form.headline} onChange={(e) => set('headline', e.target.value)} placeholder="Home cooking for busy people, 3 recipes a week" />
        </div>
        <div>
          <label style={label} htmlFor="mk-bio">About</label>
          <textarea id="mk-bio" style={{ ...field, minHeight: 110, resize: 'vertical' }} maxLength={1500} value={form.long_bio} onChange={(e) => set('long_bio', e.target.value)} placeholder="Who follows you, what you make, brands you've worked with." />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div>
            <label style={label} htmlFor="mk-email">Contact email</label>
            <input id="mk-email" type="email" style={field} value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} />
          </div>
          <div>
            <label style={label} htmlFor="mk-book">Booking link (optional)</label>
            <input id="mk-book" style={field} value={form.booking_url} onChange={(e) => set('booking_url', e.target.value)} placeholder="https://calendly.com/you" />
          </div>
        </div>

        <div>
          <span style={label}>Rates (optional)</span>
          <div style={{ display: 'grid', gap: 8 }}>
            {form.rate_cards.map((r, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 140px auto', gap: 8 }}>
                <input aria-label="Deliverable" style={field} value={r.deliverable} placeholder="1 Reel + 3 Stories" onChange={(e) => set('rate_cards', form.rate_cards.map((x, j) => (j === i ? { ...x, deliverable: e.target.value } : x)))} />
                <input aria-label="Price" style={field} value={r.price} placeholder="$400" onChange={(e) => set('rate_cards', form.rate_cards.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                <button type="button" aria-label="Remove rate" onClick={() => set('rate_cards', form.rate_cards.filter((_, j) => j !== i))} style={{ padding: '0 12px', cursor: 'pointer', background: 'transparent', color: 'var(--muted)', border: '1px solid var(--line)', borderRadius: 'var(--radius-md)' }}>Remove</button>
              </div>
            ))}
            {form.rate_cards.length < 10 && (
              <button type="button" onClick={() => set('rate_cards', [...form.rate_cards, { deliverable: '', price: '' }])} style={{ justifySelf: 'start', fontSize: 13, padding: '8px 12px', cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px dashed var(--line)', borderRadius: 'var(--radius-md)' }}>
                Add a rate
              </button>
            )}
          </div>
        </div>

        <label style={{ ...itemStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
          <span style={{ fontSize: 13, color: 'var(--fg)' }}>Page is public</span>
          <input type="checkbox" checked={form.public} onChange={(e) => set('public', e.target.checked)} style={{ accentColor: 'var(--color-primary)', width: 18, height: 18 }} />
        </label>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" onClick={save} disabled={saving} style={{ padding: '10px 20px', fontWeight: 600, fontSize: 14, cursor: saving ? 'wait' : 'pointer', background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', border: 'var(--btn-primary-border)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-button)' }}>
            {saving ? 'Saving...' : exists ? 'Save' : 'Create my media kit'}
          </button>
          {msg && <span style={{ fontSize: 13, color: msg.ok ? 'var(--color-good)' : 'var(--color-bad)' }}>{msg.text}</span>}
        </div>
      </div>
    </div>
  );
}
