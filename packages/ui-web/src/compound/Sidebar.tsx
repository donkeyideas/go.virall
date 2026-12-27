'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS, isActive, type AppearanceMode } from './nav';
import { ModeSwitch } from './ModeSwitch';

type Props = {
  theme: string;
  /** Free users only: live Creator price. Null hides the card. */
  upgrade?: { price: string } | null;
  appearance?: AppearanceMode;
  onAppearance?: (mode: AppearanceMode) => Promise<unknown>;
  displayName?: string;
  avatarUrl?: string;
};

/**
 * Four destinations (Today, Create, Growth, Money). Settings lives behind the
 * account row at the bottom, next to Light / Dark / System.
 */
export function Sidebar({ upgrade, appearance = 'system', onAppearance, displayName, avatarUrl }: Props) {
  const pathname = usePathname();
  const initial = (displayName ?? '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <aside
      style={{
        borderRight: '1.5px solid var(--line)',
        background: 'var(--paper)',
        position: 'sticky',
        top: 0,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        padding: '22px 14px 16px',
        gap: 4,
        overflowY: 'auto',
      }}
    >
      <Link href="/today" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px 22px', textDecoration: 'none', color: 'var(--fg)' }}>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 26, letterSpacing: '-.02em' }}>Go Virall</span>
        <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--hot)' }} />
      </Link>

      <nav aria-label="Main" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {NAV_ITEMS.map((item) => {
          const on = isActive(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? 'page' : undefined}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '11px 12px',
                borderRadius: 12,
                textDecoration: 'none',
                background: on ? 'var(--ink)' : 'transparent',
                color: on ? 'var(--paper)' : 'var(--fg)',
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 19, height: 19, flex: 'none', stroke: 'currentColor', fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
                <path d={item.icon} />
              </svg>
              <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
                <span style={{ fontWeight: 600, fontSize: 15 }}>{item.label}</span>
                <span style={{ fontSize: 12.5, opacity: 0.7 }}>{item.sub}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 16 }}>
        <ModeSwitch value={appearance} onChange={onAppearance} />

        {upgrade ? (
          <div style={{ border: '1.5px solid var(--line)', borderRadius: 14, padding: 14, fontSize: 13.5, color: 'var(--fg)' }}>
            <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 2 }}>Try Creator free</div>
            Unlimited AI writing, rival tracking and your daily idea. 7 days free, then {upgrade.price}/mo.
            <div style={{ marginTop: 10 }}>
              <Link href="/settings#billing" style={{ color: 'var(--fg)', fontWeight: 600 }}>Start free trial</Link>
            </div>
          </div>
        ) : null}

        <Link
          href="/settings"
          title="Settings, connected accounts, plan"
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, textDecoration: 'none', color: 'var(--fg)', background: pathname?.startsWith('/settings') ? 'var(--paper-2)' : 'transparent' }}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" width={34} height={34} style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
          ) : (
            <span style={{ width: 34, height: 34, borderRadius: '50%', background: '#0b0b0b', color: 'var(--lime)', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 800, fontSize: 15, flex: 'none', border: '1.5px solid var(--line)' }}>
              {initial}
            </span>
          )}
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName || 'Your account'}</span>
            <span style={{ display: 'block', fontSize: 12.5, color: 'var(--muted)' }}>Settings and accounts</span>
          </span>
        </Link>
      </div>
    </aside>
  );
}
