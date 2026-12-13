import type { Metadata } from 'next';
import Link from 'next/link';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Social Media Analytics Tool | Go Virall Product Features',
  description:
    'Score your drafts, track your public numbers, and get AI captions and scripts in your voice across 7 platforms. No password needed.',
  keywords: [
    'social media analytics tool',
    'draft scorer',
    'cross-platform creator metrics',
    'hook checker',
    'creator platform',
    'social media analytics',
    'viral score',
  ],
};

const FEATURES = [
  {
    id: 'viral-score',
    number: '01',
    title: 'Viral Score',
    headline: 'Check the hook before you post.',
    description:
      'Check your draft before you publish. Score every piece of content 0\u2013100 with our draft scorer. It grades the hook, caption, format and posting time for Instagram, TikTok, YouTube, X, LinkedIn, Facebook and Twitch.',
    color: 'var(--ink)',
    bg: 'var(--paper)',
    stats: ['0\u2013100 score', '7 platforms', 'One fix per draft'],
  },
  {
    id: 'ai-studio',
    number: '02',
    title: 'AI Studio',
    headline: 'Four tools. Your voice.',
    description:
      'Generate scripts, captions, content ideas, and bios powered by AI that knows your account, bio and goal, and writes in your tone \u2014 not generic filler.',
    color: 'var(--paper)',
    bg: 'var(--ink)',
    stats: ['Post Ideas', 'Captions', 'Scripts', 'Bio Generator'],
  },
  {
    id: 'audience',
    number: '03',
    title: 'Audience Intelligence',
    headline: 'Know your people.',
    description:
      'Followers, engagement and posting rhythm for your accounts and the ones you watch \u2014 pitch brands with receipts, not guesses.',
    color: 'var(--ink)',
    bg: 'var(--lime)',
    stats: ['Followers', 'Engagement rate', 'Posting rhythm'],
  },
  {
    id: 'smo-score',
    number: '04',
    title: 'SMO Score',
    headline: 'Your social health check.',
    description:
      'Your Social Media Optimization score \u2014 a comprehensive health check across all connected platforms. Track consistency, engagement quality, growth velocity, and content diversity in one number.',
    color: 'var(--ink)',
    bg: 'var(--paper)',
    stats: ['Consistency', 'Engagement', 'Growth', 'Diversity'],
  },
  {
    id: 'revenue',
    number: '05',
    title: 'Revenue Tracking',
    headline: 'Every dollar, one view.',
    description:
      'Track deals, brand partnerships, and income across all your creator revenue streams. 9-stage deal pipeline, contract management, milestone tracking, and payout visibility.',
    color: 'var(--paper)',
    bg: 'var(--cobalt)',
    stats: ['Deal pipeline', 'Contract mgmt', 'Payout tracking'],
  },
];

export default function ProductPage() {
  return (
    <main>
      {/* Hero */}
      <section style={{ padding: '100px 28px 60px', textAlign: 'center' }}>
        <div
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 12,
            letterSpacing: '.2em',
            opacity: 0.5,
            marginBottom: 20,
          }}
        >
          PRODUCT
        </div>
        <h1
          style={{
            fontFamily: "'Fraunces', serif",
            fontWeight: 300,
            fontStyle: 'italic',
            fontSize: 'clamp(48px, 8vw, 110px)',
            lineHeight: 0.9,
            letterSpacing: '-.03em',
            maxWidth: 900,
            margin: '0 auto',
          }}
        >
          Your <span style={{ fontWeight: 900, fontStyle: 'normal' }}>unfair</span>{' '}
          advantage.
        </h1>
        <p
          style={{
            fontSize: 16,
            lineHeight: 1.6,
            maxWidth: 560,
            margin: '28px auto 0',
            color: '#555',
          }}
        >
          The social media analytics tool built for creators. Cross-platform creator metrics, an AI content strategist, audience intelligence, and a draft scorer that checks the hook before you post.
        </p>
      </section>

      {/* Feature Sections */}
      {FEATURES.map((f) => (
        <section
          key={f.id}
          id={f.id}
          style={{
            padding: '80px 28px',
            background: f.bg,
            color: f.color,
            borderTop: '1.5px solid var(--ink)',
          }}
        >
          <div style={{ maxWidth: 900, margin: '0 auto' }}>
            <div
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 11,
                letterSpacing: '.2em',
                opacity: 0.5,
                marginBottom: 14,
              }}
            >
              {f.number} &mdash; {f.title.toUpperCase()}
            </div>
            <h2
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 900,
                fontSize: 'clamp(36px, 5vw, 64px)',
                lineHeight: 0.95,
                letterSpacing: '-.02em',
                marginBottom: 18,
              }}
            >
              {f.headline}
            </h2>
            <p
              style={{
                fontSize: 16,
                lineHeight: 1.6,
                maxWidth: 600,
                opacity: 0.85,
              }}
            >
              {f.description}
            </p>
            <div
              style={{
                display: 'flex',
                gap: 16,
                marginTop: 28,
                flexWrap: 'wrap',
              }}
            >
              {f.stats.map((s) => (
                <span
                  key={s}
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 11,
                    letterSpacing: '.1em',
                    padding: '8px 14px',
                    border: `1.5px solid currentColor`,
                    borderRadius: 999,
                    opacity: 0.7,
                  }}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </section>
      ))}

      {/* CTA */}
      <section
        style={{
          padding: '80px 28px',
          textAlign: 'center',
          borderTop: '1.5px solid var(--ink)',
        }}
      >
        <h3
          style={{
            fontFamily: "'Fraunces', serif",
            fontWeight: 900,
            fontStyle: 'italic',
            fontSize: 'clamp(36px, 5vw, 64px)',
            letterSpacing: '-.02em',
            marginBottom: 24,
          }}
        >
          Start for free.
        </h3>
        <Link
          href="/signup"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '14px 28px',
            border: '1.5px solid var(--ink)',
            borderRadius: 999,
            fontWeight: 600,
            fontSize: 15,
            background: 'var(--ink)',
            color: 'var(--paper)',
            textDecoration: 'none',
          }}
        >
          Start free &mdash; no card &rarr;
        </Link>
        <nav
          style={{
            marginTop: 40,
            display: 'flex',
            justifyContent: 'center',
            gap: 28,
            fontSize: 13,
            fontFamily: "'JetBrains Mono', monospace",
            letterSpacing: '.1em',
          }}
        >
          <Link href="/intelligence" style={{ color: 'inherit', textDecoration: 'underline', opacity: 0.6 }}>
            Social Intelligence
          </Link>
          <Link href="/creators" style={{ color: 'inherit', textDecoration: 'underline', opacity: 0.6 }}>
            For Creators
          </Link>
          <Link href="/pricing" style={{ color: 'inherit', textDecoration: 'underline', opacity: 0.6 }}>
            Pricing
          </Link>
        </nav>
      </section>
    </main>
  );
}
