'use client';

import { useEffect, useState } from 'react';
import { submitContact } from '../../lib/actions/contact';

/**
 * "Talk to us" card on the homepage and pricing page. It replaced the
 * "Custom plan" form, which people read as "buy followers here".
 * Includes a hidden field and a timer that catch bots without bothering people.
 */
export function ContactCard({ popular = false }: { popular?: boolean }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState('help');
  const [startedAt, setStartedAt] = useState(0);
  useEffect(() => setStartedAt(Date.now()), []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const result = await submitContact({
      name: fd.get('name') as string,
      email: fd.get('email') as string,
      topic,
      company: (fd.get('company') as string) || '',
      message: fd.get('message') as string,
      website: (fd.get('website') as string) || '',
      startedAt,
    }).catch(() => ({ error: 'Could not send your message. Please try again.' }));
    setLoading(false);
    if ('error' in result) setError(result.error);
    else setSent(true);
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    border: popular ? '1px solid rgba(255,255,255,.3)' : '1px solid var(--ink)',
    borderRadius: 10,
    fontSize: 13,
    background: popular ? 'rgba(255,255,255,.08)' : 'transparent',
    color: 'inherit',
    outline: 'none',
    fontFamily: 'inherit',
  };

  return (
    <div
      style={{
        border: '1.5px solid var(--ink)',
        borderRadius: 20,
        padding: 28,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        background: popular ? 'var(--ink)' : 'var(--paper)',
        color: popular ? 'var(--paper)' : 'var(--ink)',
        position: 'relative',
        minHeight: 440,
      }}
    >
      <div>
        <h5 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 32, letterSpacing: '-.02em' }}>
          Questions?
        </h5>
        <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontStyle: 'italic', fontSize: 40, letterSpacing: '-.04em', lineHeight: 1, marginTop: 8 }}>
          Talk to us
        </div>
      </div>
      <p style={{ fontSize: 13, lineHeight: 1.5, opacity: 0.8 }}>
        Help with your account, teams and agencies, or partnerships. We don&apos;t sell followers, likes or views.
      </p>

      {sent ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '20px 0' }}>
          <div>
            <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 24, marginBottom: 8 }}>Message sent</div>
            <p style={{ fontSize: 13, opacity: 0.7, lineHeight: 1.5 }}>Check your email: we sent you a confirmation.</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
          <label style={{ fontSize: 12, opacity: 0.8 }} htmlFor="contact-topic">What&apos;s it about?</label>
          <select id="contact-topic" value={topic} onChange={(e) => setTopic(e.target.value)} style={{ ...inputStyle, marginTop: -4 }}>
            <option value="help">Help with my account</option>
            <option value="teams">Teams and agencies</option>
            <option value="partnership">Partnerships and press</option>
            <option value="other">Something else</option>
          </select>
          <input name="name" placeholder="Your name" required aria-label="Your name" style={inputStyle} />
          <input name="email" type="email" placeholder="Email" required aria-label="Email" style={inputStyle} />
          {(topic === 'teams' || topic === 'partnership') && (
            <input name="company" placeholder="Company" aria-label="Company" style={inputStyle} />
          )}
          <textarea name="message" placeholder="How can we help?" required rows={3} aria-label="Message" style={{ ...inputStyle, resize: 'vertical' }} />
          {/* Hidden from people; bots fill it in. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
            <label htmlFor="contact-website">Website</label>
            <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          {error && <p style={{ fontSize: 12, color: 'var(--color-bad, #d42a6a)' }}>{error}</p>}
          <div style={{ marginTop: 'auto' }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 16px',
                border: popular ? '1.5px solid var(--lime)' : '1.5px solid var(--ink)',
                borderRadius: 999,
                fontWeight: 600,
                fontSize: 13,
                background: popular ? 'var(--lime)' : 'transparent',
                color: 'var(--ink)',
                cursor: loading ? 'wait' : 'pointer',
                opacity: loading ? 0.6 : 1,
                fontFamily: 'inherit',
              }}
            >
              {loading ? 'Sending...' : 'Send message'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Old name, still imported by the homepage and pricing page. */
export const CustomPlanCard = ContactCard;
