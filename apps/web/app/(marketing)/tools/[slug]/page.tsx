import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TOOLS, TOOL_BY_SLUG, type ToolSlug } from '@/lib/tools-content';
import { StoreBadges } from '@/components/marketing/StoreBadges';
import {
  CaptionTool,
  EngagementRateTool,
  HookCheckerTool,
  IdeasTool,
  RateCalculatorTool,
  ViralScoreTool,
} from '@/components/tools/Tools';

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.govirall.com';

export const dynamicParams = false;

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = TOOL_BY_SLUG.get(slug as ToolSlug);
  if (!t) return {};
  return {
    title: { absolute: t.title },
    description: t.description,
    keywords: t.keywords,
    alternates: { canonical: `${BASE}/tools/${t.slug}` },
    openGraph: { title: t.title, description: t.description, url: `${BASE}/tools/${t.slug}`, type: 'website' },
  };
}

const WIDGET: Record<ToolSlug, () => React.ReactNode> = {
  'hook-checker': () => <HookCheckerTool />,
  'viral-score': () => <ViralScoreTool />,
  'engagement-rate-calculator': () => <EngagementRateTool />,
  'influencer-rate-calculator': () => <RateCalculatorTool />,
  'content-ideas': () => <IdeasTool />,
  'caption-generator': () => <CaptionTool />,
};

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = TOOL_BY_SLUG.get(slug as ToolSlug);
  if (!t) notFound();

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: t.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `${t.name} by Go Virall`,
      url: `${BASE}/tools/${t.slug}`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Any',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: t.description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE}/` },
        { '@type': 'ListItem', position: 2, name: 'Free tools', item: `${BASE}/tools` },
        { '@type': 'ListItem', position: 3, name: t.name, item: `${BASE}/tools/${t.slug}` },
      ],
    },
  ];

  return (
    <main className="tl-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="tl-crumbs" aria-label="Breadcrumb">
        <Link href="/tools">Free tools</Link> <span aria-hidden="true">/</span> <span>{t.name}</span>
      </nav>
      <header className="tl-head">
        <h1>{t.h1}</h1>
        <p>{t.intro}</p>
        <p className="tl-free">{t.ai ? 'Free, no signup. A few runs a day.' : 'Free, no signup.'}</p>
      </header>

      {WIDGET[t.slug]()}

      <section className="tl-section">
        <h2>How it works</h2>
        <ol className="tl-steps">
          {t.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
      </section>

      <section className="tl-section tl-ink">
        <h2>Get this for your own account, every day</h2>
        <p>
          Go Virall connects to your Instagram, TikTok, YouTube, X, LinkedIn and Facebook accounts and tells you
          what to post today, checks your hooks before you post, and tracks what is working. Free to start.
        </p>
        <div className="tl-cta-row">
          <Link href="/signup" className="tl-btn tl-btn-lime">Start free</Link>
        </div>
        <div style={{ marginTop: 20 }}>
          <StoreBadges />
        </div>
      </section>

      <section className="tl-section">
        <h2>Questions people ask</h2>
        <div className="tl-faq">
          {t.faqs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="tl-section">
        <h2>More free tools</h2>
        <ul className="tl-related">
          {t.related.map((r) => {
            const o = TOOL_BY_SLUG.get(r)!;
            return (
              <li key={r}>
                <Link href={`/tools/${r}`}>{o.name}</Link>
                <span>{o.blurb}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
