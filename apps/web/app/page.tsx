import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd, softwareAppSchema } from '../lib/seo/json-ld';
import { getPublicPlans } from '../lib/actions/admin/plans';
import { MarketingFooter } from '../components/marketing/Footer';
import { MarketingNav } from '../components/marketing/Nav';
import { HandleScoreBox } from '../components/marketing/HandleScoreBox';
import { CustomPlanCard } from '../components/marketing/CustomPlanCard';
import { TOOL_BY_SLUG, type ToolSlug } from '../lib/tools-content';

// ISR: cache the data/RSC layer for anonymous traffic (revalidate daily)
export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Go Virall — AI Social Intelligence for Creators',
  description:
    'Check your hooks before you post, track your public numbers across 7 platforms, and get AI-written captions and scripts in your voice. No password needed. Free to start.',
  keywords: [
    'social intelligence platform',
    'creator analytics',
    'instagram analytics',
    'tiktok analytics',
    'AI caption generator',
    'hook checker',
    'creator tools',
    'social media analytics',
    'viral score',
    'content creator platform',
    'AI content studio',
    'influencer analytics',
    'social media optimization',
    'audience intelligence',
    'creator economy',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Go Virall — AI Social Intelligence for Creators',
    description:
      'Check your hooks before you post, track your numbers across 7 platforms, and get AI captions and scripts in your voice. Free to start.',
    type: 'website',
  },
};

export default async function LandingPage() {
  const allPlans = await getPublicPlans();
  const plans = allPlans.filter((p) => p.tier === 'free' || p.tier === 'creator');
  const trialDays = Math.max(0, Math.min(30, Number(process.env.TRIAL_DAYS ?? 7) || 0));
  return (
    <main data-theme="neon-editorial" style={{ background: 'var(--paper)', color: 'var(--ink)', fontFamily: 'var(--font-inter), Inter, sans-serif', overflowX: 'hidden' }}>
      <JsonLd data={softwareAppSchema()} />
      <MarketingNav />

      {/* Ticker */}
      <div
        style={{
          borderBottom: '1px solid var(--rule)',
          background: 'var(--ink)',
          color: 'var(--paper)',
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 12,
          padding: '10px 0',
          letterSpacing: '.08em',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            gap: 40,
            animation: 'ticker-scroll 40s linear infinite',
          }}
        >
          {[0, 1].map((i) => (
            <span key={i} style={{ display: 'inline-flex', gap: 40 }}>
              <span>THE CREATOR OS</span>
              <span>7 PLATFORMS <em style={{ color: 'var(--lime)', fontStyle: 'normal', fontWeight: 700 }}>SUPPORTED</em></span>
              <span>VIRAL SCORE <em style={{ color: 'var(--lime)', fontStyle: 'normal', fontWeight: 700 }}>0&ndash;100</em></span>
              <span>AI STRATEGIST <em style={{ color: 'var(--lime)', fontStyle: 'normal', fontWeight: 700 }}>BUILT IN</em></span>
              <span>FREE TO START <em style={{ color: 'var(--lime)', fontStyle: 'normal', fontWeight: 700 }}>NO CARD</em></span>
              <span>&mdash;</span>
            </span>
          ))}
        </div>
      </div>

      {/* Hero */}
      <section style={{ padding: '60px 28px 40px', position: 'relative' }}>
        <div className="mk-stack" style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 48, alignItems: 'end' }}>
          <div>
            <div
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12,
                letterSpacing: '.2em',
                display: 'flex',
                gap: 18,
                marginBottom: 28,
                flexWrap: 'wrap',
              }}
            >
              <b>VOL 04 &middot; ED 12</b>
              <span>COVER STORY</span>
              <span>THE CREATOR STACK</span>
            </div>
            <h1
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 300,
                fontStyle: 'italic',
                fontSize: 'clamp(64px, 11vw, 168px)',
                lineHeight: 0.88,
                letterSpacing: '-.035em',
              }}
            >
              Stop<br />
              <span style={{ fontWeight: 900, fontStyle: 'normal' }}>Guessing.</span><br />
              Start{' '}
              <span
                style={{
                  background: 'var(--lime)',
                  padding: '0 .08em',
                  display: 'inline-block',
                  transform: 'rotate(-1deg)',
                  boxShadow: '4px 4px 0 var(--ink)',
                }}
              >
                Growing.
              </span>
            </h1>
            <p style={{ fontSize: 17, lineHeight: 1.5, maxWidth: 560, margin: '22px 0 0', color: '#333' }}>
              We don&apos;t sell followers. We show you what to post to earn real ones: your score, the posts that are working, and one idea every morning.
            </p>
            <HandleScoreBox />
            <div
              style={{
                display: 'flex',
                gap: 28,
                marginTop: 28,
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 11,
                letterSpacing: '.12em',
                color: '#333',
              }}
            >
              {[
                { label: 'PLATFORMS', value: '7' },
                { label: 'AI STUDIO', value: '4 tools' },
                { label: 'VIRAL SCORE', value: '0\u2013100' },
                { label: 'PRICE', value: '$0' },
              ].map((m) => (
                <div key={m.label}>
                  {m.label}
                  <b
                    style={{
                      display: 'block',
                      color: 'var(--ink)',
                      fontSize: 22,
                      fontFamily: "'Fraunces', serif",
                      fontWeight: 900,
                      letterSpacing: '-.01em',
                      marginTop: 4,
                      fontStyle: 'italic',
                    }}
                  >
                    {m.value}
                  </b>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
              <a href="https://apps.apple.com/us/app/go-virall-social-intelligence/id6761445990" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 20px', background: '#000', borderRadius: 12, textDecoration: 'none', color: '#fff', lineHeight: 1.2, border: '1px solid #333' }}>
                <svg width="20" height="24" viewBox="0 0 384 512" fill="#fff"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5c0 26.2 4.8 53.3 14.4 81.2 12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-62.1 24-72.5-24 1.3-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>
                <span><span style={{ fontSize: 9, opacity: 0.8, display: 'block', fontFamily: 'system-ui, sans-serif' }}>Download on the</span><span style={{ fontSize: 16, fontWeight: 600, fontFamily: 'system-ui, sans-serif' }}>App Store</span></span>
              </a>
              <a href="https://play.google.com/store/apps/details?id=com.govirall.app" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 20px', background: '#000', borderRadius: 12, textDecoration: 'none', color: '#fff', lineHeight: 1.2, border: '1px solid #333' }}>
                <svg width="20" height="22" viewBox="0 0 24 24" fill="none"><path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92z" fill="#4285F4"/><path d="M17.545 8.297L14.58 10.01l-.788.788L3.61 1.814l.107-.052 13.828 7.535z" fill="#EA4335"/><path d="m20.061 10.658-2.516-1.361-3.753 3.753 2.516 2.252 3.753-2.044c.583-.319.583-1.6 0-2.6z" fill="#FBBC04"/><path d="M3.717 22.238l10.076-10.032 3.752 2.044-13.72 7.936-.108.052z" fill="#34A853"/></svg>
                <span><span style={{ fontSize: 9, opacity: 0.8, display: 'block', fontFamily: 'system-ui, sans-serif' }}>GET IT ON</span><span style={{ fontSize: 16, fontWeight: 600, fontFamily: 'system-ui, sans-serif' }}>Google Play</span></span>
              </a>
            </div>
          </div>
          <aside>
            <div style={{ position: 'relative', height: 640 }}>
              {/* Sticker */}
              <div
                style={{
                  position: 'absolute',
                  width: 130,
                  height: 130,
                  borderRadius: '50%',
                  background: 'var(--tangerine)',
                  color: 'var(--ink)',
                  display: 'grid',
                  placeItems: 'center',
                  fontFamily: "'Fraunces', serif",
                  fontWeight: 900,
                  fontStyle: 'italic',
                  fontSize: 20,
                  lineHeight: 1,
                  textAlign: 'center',
                  transform: 'rotate(-12deg)',
                  border: '2px solid var(--ink)',
                  zIndex: 3,
                  top: 330,
                  left: -40,
                  animation: 'sticker-spin 16s linear infinite',
                }}
              >
                <span style={{ display: 'block', padding: 10 }}>NEW<br />Viral Score<br />v4</span>
              </div>

              {/* Card 1 - Viral Score */}
              <div
                style={{
                  position: 'absolute',
                  borderRadius: 14,
                  background: 'var(--hot)',
                  color: '#fff',
                  padding: 20,
                  boxShadow: '0 30px 60px -20px rgba(0,0,0,.4)',
                  border: '1px solid rgba(255,255,255,.08)',
                  top: 0,
                  right: 0,
                  width: 280,
                  transform: 'rotate(3deg)',
                }}
              >
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '.18em', opacity: 0.7, marginBottom: 14 }}>HOOK CHECK &middot; SAMPLE DRAFT</div>
                <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontStyle: 'italic', fontSize: 52, lineHeight: 0.9, letterSpacing: '-.03em' }}>72</div>
                <SparkBars heights={[20, 45, 30, 70, 55, 85, 65, 100]} color="#fff" />
                <h3 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 20, lineHeight: 1, marginTop: 10, letterSpacing: '-.02em' }}>Lead with a number: +8</h3>
              </div>

              {/* Card 2 - Followers */}
              <div
                style={{
                  position: 'absolute',
                  borderRadius: 14,
                  background: 'var(--lime)',
                  color: 'var(--ink)',
                  padding: 20,
                  boxShadow: '0 30px 60px -20px rgba(0,0,0,.4)',
                  border: '1px solid rgba(255,255,255,.08)',
                  top: 180,
                  left: 0,
                  width: 260,
                  transform: 'rotate(-4deg)',
                }}
              >
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '.18em', opacity: 0.7, marginBottom: 14 }}>FOLLOWERS &middot; 30D</div>
                <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontStyle: 'italic', fontSize: 52, lineHeight: 0.9, letterSpacing: '-.03em' }}>148.2K</div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, marginTop: 6, opacity: 0.7 }}>+12.4% WoW &middot; #IG</div>
                <SparkBars heights={[40, 50, 65, 55, 80, 72, 90, 100]} color="var(--ink)" />
              </div>

              {/* Card 3 - Revenue */}
              <div
                style={{
                  position: 'absolute',
                  borderRadius: 14,
                  background: 'var(--cobalt)',
                  color: '#fff',
                  padding: 20,
                  boxShadow: '0 30px 60px -20px rgba(0,0,0,.4)',
                  border: '1px solid rgba(255,255,255,.08)',
                  bottom: 60,
                  right: 40,
                  width: 300,
                  transform: 'rotate(2deg)',
                }}
              >
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '.18em', opacity: 0.7, marginBottom: 14 }}>REVENUE &middot; THIS MONTH</div>
                <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontStyle: 'italic', fontSize: 52, lineHeight: 0.9, letterSpacing: '-.03em' }}>$12.8K</div>
                <h3 style={{ fontFamily: "'Fraunces', serif", fontWeight: 500, fontSize: 16, marginTop: 8, lineHeight: 1, letterSpacing: '-.02em' }}>3 active deals &middot; 1 pending</h3>
              </div>

              {/* Card 4 - AI Strategist */}
              <div
                style={{
                  position: 'absolute',
                  borderRadius: 14,
                  background: 'var(--paper)',
                  color: 'var(--ink)',
                  padding: 20,
                  boxShadow: '0 30px 60px -20px rgba(0,0,0,.4)',
                  border: '1.5px solid var(--ink)',
                  bottom: 0,
                  left: 60,
                  width: 240,
                  transform: 'rotate(-2deg)',
                }}
              >
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '.18em', opacity: 0.7, marginBottom: 14 }}>AI STRATEGIST</div>
                <h3 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 22, lineHeight: 1, letterSpacing: '-.02em' }}>
                  &ldquo;Reels under 15s get <span style={{ background: 'var(--lime)', padding: '0 4px' }}>3.4&times;</span> more shares for you.&rdquo;
                </h3>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Big Rule Divider */}
      <div
        style={{
          borderTop: '1.5px solid var(--ink)',
          margin: '80px 28px 0',
          position: 'relative',
          height: 40,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 11,
          letterSpacing: '.3em',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: 12,
        }}
      >
        <span>01</span>
        <span>PLATFORMS SUPPORTED</span>
        <span>NO PASSWORD NEEDED</span>
      </div>

      {/* Platform Marquee */}
      <section
        style={{
          padding: '40px 0',
          overflow: 'hidden',
          borderTop: '1px solid var(--rule)',
          borderBottom: '1px solid var(--rule)',
          background: 'var(--cream)',
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: 60,
            animation: 'platform-marquee 30s linear infinite',
            alignItems: 'center',
            whiteSpace: 'nowrap',
          }}
        >
          {[
            { name: 'Instagram', color: 'var(--hot)' },
            { name: 'TikTok', color: 'var(--ink)' },
            { name: 'YouTube', color: '#ff3b3b' },
            { name: 'X\u200b\u00b7\u200bTwitter', color: 'var(--cobalt)' },
            { name: 'LinkedIn', color: '#0a66c2' },
            { name: 'Facebook', color: '#1877f2' },
            { name: 'Twitch', color: '#9146ff' },
            { name: 'Instagram', color: 'var(--hot)' },
            { name: 'TikTok', color: 'var(--ink)' },
            { name: 'YouTube', color: '#ff3b3b' },
            { name: 'X\u200b\u00b7\u200bTwitter', color: 'var(--cobalt)' },
            { name: 'LinkedIn', color: '#0a66c2' },
            { name: 'Facebook', color: '#1877f2' },
            { name: 'Twitch', color: '#9146ff' },
          ].map((p, i) => (
            <span
              key={i}
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 900,
                fontSize: 46,
                letterSpacing: '-.02em',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span style={{ width: 14, height: 14, borderRadius: '50%', background: p.color, display: 'inline-block' }} />
              {p.name}
            </span>
          ))}
        </div>
      </section>

      {/* Social Proof */}
      <section style={{ padding: '40px 28px', borderBottom: '1px solid var(--rule)' }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 40, flexWrap: 'wrap' }}>
          {[
            { value: '7', label: 'Platforms supported' },
            { value: '4', label: 'AI content tools' },
            { value: '0-100', label: 'Viral Score range' },
            { value: '24/7', label: 'AI strategist access' },
          ].map((stat) => (
            <div key={stat.label} style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 32, fontStyle: 'italic', letterSpacing: '-.02em' }}>
                {stat.value}
              </div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, letterSpacing: '.15em', color: '#666', marginTop: 4 }}>
                {stat.label.toUpperCase()}
              </div>
            </div>
          ))}
        </div>
        <p style={{ textAlign: 'center', marginTop: 20, fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '.1em', color: '#888' }}>
          AVAILABLE ON WEB, IOS &amp; ANDROID &mdash; FREE TO START
        </p>
      </section>

      {/* Free tools */}
      <section className="hp-tools">
        <div className="hp-tools-inner">
          <div className="hp-tools-head">
            <h2>Try it free. No account.</h2>
            <p>Check a hook, score a draft or price a brand deal right now.</p>
          </div>
          <div className="tl-hub">
            {(['hook-checker', 'viral-score', 'influencer-rate-calculator'] as ToolSlug[]).map((slug) => {
              const t = TOOL_BY_SLUG.get(slug)!;
              return (
                <Link key={slug} href={`/tools/${slug}`} className="tl-hub-card">
                  <strong>{t.name}</strong>
                  <span>{t.blurb}</span>
                  <em>Try it free</em>
                </Link>
              );
            })}
          </div>
          <Link href="/tools" className="hp-tools-all">See all free tools</Link>
        </div>
      </section>

      {/* Features Section */}
      <section style={{ padding: '90px 28px' }}>
        <div className="mk-stack"
          style={{
            display: 'grid',
            gridTemplateColumns: '120px 1fr 1fr',
            gap: 32,
            alignItems: 'end',
            marginBottom: 50,
          }}
        >
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '.2em', paddingTop: 4 }}>02 / FEATURES</div>
          <h2
            style={{
              fontFamily: "'Fraunces', serif",
              fontWeight: 300,
              fontStyle: 'italic',
              fontSize: 'clamp(48px, 7vw, 96px)',
              lineHeight: 0.92,
              letterSpacing: '-.03em',
            }}
          >
            Your <span style={{ fontStyle: 'normal', fontWeight: 900 }}>unfair</span><br />advantage.
          </h2>
          <p style={{ fontSize: 15, lineHeight: 1.55, color: '#333', maxWidth: 340, justifySelf: 'end' }}>
            Every lever you need to grow an audience &mdash; your public numbers across platforms, an AI strategist that knows your account, captions and scripts in your voice, and a hook check before you post.
          </p>
        </div>

        <div className="mk-stack" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 20 }}>
          {/* Feature 1 - Viral Score (wide, tall, dark) */}
          <article
            style={{
              gridColumn: 'span 8',
              padding: 28,
              border: '1.5px solid var(--ink)',
              borderRadius: 16,
              background: 'var(--ink)',
              color: 'var(--paper)',
              position: 'relative',
              minHeight: 420,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: '.2em', opacity: 0.6 }}>01 &mdash; VIRAL SCORE</div>
              <h4 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 34, lineHeight: 1, letterSpacing: '-.02em', margin: '14px 0 10px' }}>
                Check the hook<br />before you post.
              </h4>
              <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.85, maxWidth: 320 }}>
                Score every draft 0&ndash;100 on hook, caption, format and timing for each platform, and see the one change that moves it most.
              </p>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginBottom: 8 }}>
                <span style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontStyle: 'italic', fontSize: 120, letterSpacing: '-.04em', lineHeight: 0.8, color: 'var(--lime)' }}>75</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '.15em', opacity: 0.7 }}>/ 100 &middot; SAMPLE DRAFT &middot; &ldquo;Morning Routine Reel&rdquo;</span>
              </div>
              <BarViz heights={[30, 52, 44, 70, 62, 85, 74, 90, 100, 88, 95]} color="var(--lime)" />
            </div>
          </article>

          {/* Feature 2 - Strategist (lime) */}
          <article
            style={{
              gridColumn: 'span 4',
              padding: 28,
              border: '1.5px solid var(--ink)',
              borderRadius: 16,
              background: 'var(--lime)',
              position: 'relative',
              minHeight: 320,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: '.2em', opacity: 0.6 }}>02 &mdash; STRATEGIST</div>
              <h4 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 34, lineHeight: 1, letterSpacing: '-.02em', margin: '14px 0 10px' }}>
                An AI in<br />your corner.
              </h4>
              <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.85, maxWidth: 320 }}>
                Analyzes your content history. Generates captions in your voice, flags high-potential ideas, and suggests optimal timing.
              </p>
            </div>
            <div
              style={{
                marginTop: 18,
                padding: '14px 16px',
                background: 'var(--ink)',
                color: 'var(--paper)',
                borderRadius: 12,
                border: '1.5px solid var(--ink)',
              }}
            >
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, letterSpacing: '.15em', opacity: 0.5, marginBottom: 8 }}>AI INSIGHT</div>
              <p style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontStyle: 'italic', fontSize: 16, lineHeight: 1.3, letterSpacing: '-.01em' }}>
                &ldquo;Your Reels under 15s get <span style={{ color: 'var(--lime)' }}>3.4&times;</span> more shares. Double down on short-form.&rdquo;
              </p>
            </div>
          </article>

          {/* Feature 3 - Audience */}
          <article
            style={{
              gridColumn: 'span 4',
              padding: 28,
              border: '1.5px solid var(--ink)',
              borderRadius: 16,
              background: 'var(--paper)',
              position: 'relative',
              minHeight: 320,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: '.2em', opacity: 0.6 }}>03 &mdash; AUDIENCE</div>
              <h4 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 34, lineHeight: 1, letterSpacing: '-.02em', margin: '14px 0 10px' }}>
                Know your<br />people.
              </h4>
              <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.85, maxWidth: 320 }}>
                Followers, engagement and posting rhythm for you and the accounts you watch. Pitch brands with real numbers.
              </p>
            </div>
            <div className="mk-stack" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 18 }}>
              {[
                { label: 'FOLLOWERS', value: '48.2K' },
                { label: 'AVG LIKES', value: '3.1K' },
                { label: 'ENG. RATE', value: '6.8%' },
                { label: 'POSTS / WK', value: '4' },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{
                    padding: '10px 12px',
                    border: '1px solid var(--rule)',
                    borderRadius: 10,
                  }}
                >
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, letterSpacing: '.15em', opacity: 0.5, marginBottom: 4 }}>{s.label}</div>
                  <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 20, letterSpacing: '-.02em' }}>{s.value}</div>
                </div>
              ))}
            </div>
          </article>

          {/* Feature 4 - Deals (hot) */}
          <article
            style={{
              gridColumn: 'span 4',
              padding: 28,
              border: '1.5px solid var(--ink)',
              borderRadius: 16,
              background: 'var(--hot)',
              color: '#fff',
              position: 'relative',
              minHeight: 320,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: '.2em', opacity: 0.6 }}>04 &mdash; DEALS</div>
              <h4 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 34, lineHeight: 1, letterSpacing: '-.02em', margin: '14px 0 10px' }}>
                $ on autopilot.
              </h4>
              <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.85, maxWidth: 320 }}>
                9-stage deal pipeline. Contracts, milestones, payouts &mdash; one view.
              </p>
            </div>
            <div>
              <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontStyle: 'italic', fontSize: 56, letterSpacing: '-.03em' }}>$12.8K</div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, opacity: 0.8, letterSpacing: '.12em' }}>THIS MONTH &middot; +9.6%</div>
            </div>
          </article>

          {/* Feature 5 - Trends (wide, default) */}
          <article
            style={{
              gridColumn: 'span 4',
              padding: 28,
              border: '1.5px solid var(--ink)',
              borderRadius: 16,
              background: 'var(--paper)',
              position: 'relative',
              minHeight: 320,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: '.2em', opacity: 0.6 }}>05 &mdash; TRENDS</div>
              <h4 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 34, lineHeight: 1, letterSpacing: '-.02em', margin: '14px 0 10px' }}>
                Catch the wave early.
              </h4>
              <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.85, maxWidth: 320 }}>
                Surface emerging topics in your niche across platforms &mdash; so you can ride the wave while it&apos;s still building.
              </p>
            </div>
            <BarViz heights={[20, 28, 22, 45, 38, 68, 52, 80, 70, 92, 85, 100, 70]} color="var(--ink)" height={80} />
          </article>
        </div>
      </section>

      {/* How It Works */}
      <section
        style={{
          padding: '120px 28px',
          background: 'var(--ink)',
          color: 'var(--paper)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 12,
            letterSpacing: '.2em',
            opacity: 0.5,
            marginBottom: 28,
          }}
        >
          HOW IT WORKS
        </div>
        <div
          style={{
            fontFamily: "'Fraunces', serif",
            fontWeight: 300,
            fontStyle: 'italic',
            fontSize: 'clamp(40px, 5.6vw, 76px)',
            lineHeight: 1.05,
            letterSpacing: '-.02em',
            maxWidth: 1100,
          }}
        >
          Connect your platforms.{' '}
          <b style={{ fontWeight: 900, fontStyle: 'normal', background: 'var(--lime)', color: 'var(--ink)', padding: '0 .1em' }}>
            Score your content.
          </b>{' '}
          Ship what works.
        </div>
        <div className="mk-stack" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32, marginTop: 60 }}>
          {[
            { step: '01', title: 'Connect', desc: 'Type your Instagram, TikTok or YouTube handle. No login, no password.' },
            { step: '02', title: 'Analyze', desc: 'See your SMO Score, check your hooks, and get AI content ideas for your account.' },
            { step: '03', title: 'Create & Ship', desc: 'Use the AI Studio to write scripts, captions, and bios. Post with confidence.' },
          ].map((s) => (
            <div key={s.step}>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: '.2em', color: 'var(--lime)', marginBottom: 12 }}>{s.step}</div>
              <h4 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 28, letterSpacing: '-.02em', marginBottom: 8 }}>{s.title}</h4>
              <p style={{ fontSize: 14, lineHeight: 1.55, opacity: 0.7 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Creator platform — SEO section */}
      <section style={{ padding: '80px 28px 40px', borderTop: '1.5px solid rgba(243,239,230,.2)' }}>
        <div style={{ maxWidth: 800, margin: '0 auto' }}>
          <div
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 12,
              letterSpacing: '.2em',
              opacity: 0.5,
              marginBottom: 20,
              color: 'var(--ink)',
            }}
          >
            FOR CREATORS WITHOUT A TEAM
          </div>
          <h2
            style={{
              fontFamily: "'Fraunces', serif",
              fontWeight: 300,
              fontStyle: 'italic',
              fontSize: 'clamp(32px, 4vw, 52px)',
              lineHeight: 1.1,
              letterSpacing: '-.02em',
              marginBottom: 20,
            }}
          >
            Social intelligence,{' '}
            <span style={{ fontWeight: 900, fontStyle: 'normal' }}>built for solo creators.</span>
          </h2>
          <p style={{ fontSize: 16, lineHeight: 1.7, opacity: 0.8, marginBottom: 20 }}>
            Go Virall gives creators who run everything themselves the tools a social team would. Type your handle and see your public numbers across Instagram, TikTok, YouTube, X, LinkedIn, Facebook and Twitch in one dashboard. Check a hook before you post it.
          </p>
          <p style={{ fontSize: 16, lineHeight: 1.7, opacity: 0.8 }}>
            Get captions, scripts and bios written for your account, an AI strategist that knows your goal, and a simple place to track brand deals and invoices. Free to start, no card needed.
          </p>
          <div style={{ display: 'flex', gap: 24, marginTop: 28, flexWrap: 'wrap' }}>
            <Link
              href="/product"
              style={{ color: 'var(--ink)', fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '.1em', textDecoration: 'underline', opacity: 0.6 }}
            >
              Explore Features
            </Link>
            <Link
              href="/intelligence"
              style={{ color: 'var(--ink)', fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '.1em', textDecoration: 'underline', opacity: 0.6 }}
            >
              Social Intelligence
            </Link>
            <Link
              href="/creators"
              style={{ color: 'var(--ink)', fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '.1em', textDecoration: 'underline', opacity: 0.6 }}
            >
              For Creators
            </Link>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section style={{ padding: '90px 28px' }}>
        <div className="mk-stack"
          style={{
            display: 'grid',
            gridTemplateColumns: '120px 1fr 1fr',
            gap: 32,
            alignItems: 'end',
            marginBottom: 50,
          }}
        >
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '.2em', paddingTop: 4 }}>03 / PRICING</div>
          <h2
            style={{
              fontFamily: "'Fraunces', serif",
              fontWeight: 300,
              fontStyle: 'italic',
              fontSize: 'clamp(48px, 7vw, 96px)',
              lineHeight: 0.92,
              letterSpacing: '-.03em',
            }}
          >
            Invest<br />in your<span style={{ fontStyle: 'normal', fontWeight: 900 }}> growth.</span>
          </h2>
          <p style={{ fontSize: 15, lineHeight: 1.55, color: '#333', maxWidth: 340, justifySelf: 'end' }}>
            No contracts. No credit card for the free plan. Upgrade when you&apos;re ready.
          </p>
        </div>

        <div className="grid-pricing mk-stack" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, maxWidth: 1080, margin: '0 auto' }}>
          {plans.map((plan, i) => (
            <PricingTier
              key={plan.tier}
              name={plan.name}
              price={`$${(plan.priceMonthly / 100).toFixed(0)}`}
              tagline={plan.tagline}
              features={plan.features}
              cta={plan.priceMonthly === 0 ? 'Start free &rarr;' : trialDays ? `Start ${trialDays}-day free trial &rarr;` : 'Get started &rarr;'}
              href={plan.priceMonthly === 0 ? '/signup' : `/signup?plan=${plan.tier}`}
              popular={i === 1}
            />
          ))}
          <CustomPlanCard />
        </div>
      </section>

      <MarketingFooter />
    </main>
  );
}

function SparkBars({ heights, color }: { heights: number[]; color: string }) {
  return (
    <div style={{ height: 32, marginTop: 8, display: 'flex', alignItems: 'flex-end', gap: 3 }}>
      {heights.map((h, i) => (
        <i key={i} style={{ flex: 1, height: `${h}%`, background: color, opacity: 0.8, borderRadius: 2, display: 'block' }} />
      ))}
    </div>
  );
}

function BarViz({ heights, color, height = 110 }: { heights: number[]; color: string; height?: number }) {
  return (
    <div style={{ marginTop: 18, display: 'flex', alignItems: 'flex-end', gap: 6, height }}>
      {heights.map((h, i) => (
        <i key={i} style={{ flex: 1, height: `${h}%`, background: color, borderRadius: '4px 4px 0 0', opacity: 0.9, display: 'block' }} />
      ))}
    </div>
  );
}

function PricingTier({
  name,
  price,
  tagline,
  features,
  cta,
  href,
  popular,
}: {
  name: string;
  price: string;
  tagline: string;
  features: string[];
  cta: string;
  href: string;
  popular?: boolean;
}) {
  return (
    <div
      style={{
        border: '1.5px solid var(--ink)',
        borderRadius: 20,
        padding: 28,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        background: popular ? 'var(--ink)' : 'var(--paper)',
        color: popular ? 'var(--paper)' : 'var(--ink)',
        position: 'relative',
        minHeight: 440,
        ...(popular ? { transform: 'translateY(-14px)' } : {}),
      }}
    >
      {popular && (
        <span
          style={{
            position: 'absolute',
            top: -11,
            left: 24,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10,
            letterSpacing: '.15em',
            padding: '4px 10px',
            background: 'var(--lime)',
            color: 'var(--ink)',
            borderRadius: 999,
            fontWeight: 700,
          }}
        >
          MOST LOVED
        </span>
      )}
      <div>
        <h5 style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontSize: 32, letterSpacing: '-.02em' }}>{name}</h5>
        <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 900, fontStyle: 'italic', fontSize: 72, letterSpacing: '-.04em', lineHeight: 0.9 }}>
          {price}<sub style={{ fontSize: 14, fontStyle: 'normal', fontWeight: 500, opacity: 0.7, verticalAlign: 'top' }}>/mo</sub>
        </div>
      </div>
      <p style={{ fontSize: 13, lineHeight: 1.5, opacity: 0.8 }} dangerouslySetInnerHTML={{ __html: tagline }} />
      <ul
        style={{
          listStyle: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          fontSize: 13,
          paddingTop: 16,
          borderTop: '1px solid currentColor',
        }}
      >
        {features.map((f) => (
          <li key={f} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', lineHeight: 1.4 }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", flexShrink: 0 }}>&rarr;</span>
            {f}
          </li>
        ))}
      </ul>
      <div style={{ marginTop: 'auto' }}>
        <Link
          href={href}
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
            color: popular ? 'var(--ink)' : 'var(--ink)',
            textDecoration: 'none',
          }}
          dangerouslySetInnerHTML={{ __html: cta }}
        />
      </div>
    </div>
  );
}

