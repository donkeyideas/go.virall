import type { Metadata } from 'next';
import Link from 'next/link';
import { TOOLS } from '@/lib/tools-content';
import { StoreBadges } from '@/components/marketing/StoreBadges';

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.govirall.com';

export const metadata: Metadata = {
  title: { absolute: 'Free Tools for Creators: Hooks, Viral Score, Ideas | Go Virall' },
  description:
    'Free creator tools, no signup: hook checker, viral score, engagement rate and influencer rate calculators, content ideas and an AI caption generator.',
  keywords: ['free tools for creators', 'creator tools', 'hook checker', 'viral score', 'engagement rate calculator', 'caption generator', 'content ideas'],
  alternates: { canonical: `${BASE}/tools` },
};

const GROUPS: { title: string; slugs: string[] }[] = [
  { title: 'Before you post', slugs: ['hook-checker', 'viral-score', 'caption-generator'] },
  { title: 'When you are stuck', slugs: ['content-ideas'] },
  { title: 'Numbers and money', slugs: ['engagement-rate-calculator', 'influencer-rate-calculator'] },
];

export default function ToolsHub() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Free tools for creators',
    itemListElement: TOOLS.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: `${BASE}/tools/${t.slug}` })),
  };

  return (
    <main className="tl-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="tl-head">
        <h1>Free tools for creators</h1>
        <p>
          Check your hook, score a draft, get post ideas and captions, and work out your engagement rate and what to
          charge brands. No account needed.
        </p>
      </header>

      {GROUPS.map((g) => (
        <section key={g.title} className="tl-section">
          <h2>{g.title}</h2>
          <div className="tl-hub">
            {g.slugs.map((s) => {
              const t = TOOLS.find((x) => x.slug === s)!;
              return (
                <Link key={s} href={`/tools/${s}`} className="tl-hub-card">
                  <strong>{t.name}</strong>
                  <span>{t.blurb}</span>
                  <em>Try it free</em>
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      <section className="tl-section tl-ink">
        <h2>All of it, for your own account</h2>
        <p>
          The Go Virall app connects to your accounts and puts these to work every day: an idea of the day from your own
          posts, hook checks in the post planner, your engagement tracked week to week, and a media kit for brands.
        </p>
        <div className="tl-cta-row">
          <Link href="/signup" className="tl-btn tl-btn-lime">Start free</Link>
        </div>
        <div style={{ marginTop: 20 }}>
          <StoreBadges />
        </div>
      </section>
    </main>
  );
}
