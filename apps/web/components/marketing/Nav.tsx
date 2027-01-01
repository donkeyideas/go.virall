import type { CSSProperties } from 'react';
import Link from 'next/link';

// Stories is out of the nav until the testimonials on it are confirmed real.
const NAV_LINKS = [
  { label: 'Product', href: '/product' },
  { label: 'Free tools', href: '/tools' },
  { label: 'Intelligence', href: '/intelligence' },
  { label: 'Creators', href: '/creators' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Blog', href: '/blog' },
];

const pill: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 16px',
  border: '1.5px solid var(--ink)',
  borderRadius: 999,
  fontWeight: 600,
  fontSize: 13,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
};

/**
 * Marketing nav. Desktop: logo, links, Sign in, Start free.
 * Under 860px: logo, Start free, and a Menu button that opens the links and
 * Sign in. No client JS: the menu is a <details> element. Styles in globals.css (mk-*).
 */
export function MarketingNav() {
  return (
    <nav className="mk-nav">
      <Link href="/" className="mk-logo" aria-label="Go Virall home">
        Go Virall
        <span className="mk-logo-dot" aria-hidden="true" />
      </Link>

      <ul className="mk-links">
        {NAV_LINKS.map((item) => (
          <li key={item.label}>
            <Link href={item.href}>{item.label}</Link>
          </li>
        ))}
      </ul>

      <div className="mk-actions">
        <Link href="/signin" className="mk-signin" style={{ ...pill, background: 'transparent', color: 'var(--ink)' }}>
          Sign in
        </Link>
        <Link href="/signup" style={{ ...pill, background: 'var(--ink)', color: 'var(--paper)' }}>
          Start free
        </Link>
        <details className="mk-menu">
          <summary style={{ ...pill, background: 'transparent', color: 'var(--ink)' }}>Menu</summary>
          <div className="mk-menu-panel">
            {NAV_LINKS.map((item) => (
              <Link key={item.label} href={item.href}>
                {item.label}
              </Link>
            ))}
            <Link href="/signin">Sign in</Link>
          </div>
        </details>
      </div>
    </nav>
  );
}
