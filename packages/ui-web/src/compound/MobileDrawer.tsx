'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS as NAV, isActive, type AppearanceMode } from './nav';
import { ModeSwitch } from './ModeSwitch';

const NAV_ITEMS = [...NAV, { href: '/settings', label: 'Settings', sub: '', match: ['/settings'], icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' }];

type Props = {
  theme: string;
  appearance?: AppearanceMode;
  onAppearance?: (mode: AppearanceMode) => Promise<unknown>;
};

export function MobileDrawer({ theme, appearance = 'system', onAppearance }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isEditorial = theme === 'neon-editorial';

  // Close on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Prevent body scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [open]);

  return (
    <>
      {/* Hamburger button — visible only on mobile via .mobile-only */}
      <button
        className="mobile-only"
        onClick={() => setOpen(true)}
        style={{
          position: 'fixed',
          top: 14,
          left: 14,
          zIndex: 50,
          width: 44,
          height: 44,
          borderRadius: isEditorial ? 10 : 12,
          border: isEditorial ? '1.5px solid var(--ink)' : '1px solid var(--line)',
          background: isEditorial ? 'var(--paper)' : 'rgba(10,6,24,.7)',
          backdropFilter: isEditorial ? 'none' : 'blur(16px)',
          color: 'var(--fg)',
          cursor: 'pointer',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-label="Open menu"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 12h18M3 6h18M3 18h18" />
        </svg>
      </button>

      {/* Backdrop */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 998,
            background: 'rgba(0,0,0,.5)',
            backdropFilter: 'blur(4px)',
          }}
        />
      )}

      {/* Drawer */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          width: 280,
          zIndex: 999,
          transform: open ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform .25s ease',
          background: isEditorial ? 'var(--paper)' : 'rgba(10,6,24,.95)',
          backdropFilter: isEditorial ? 'none' : 'blur(24px)',
          borderRight: isEditorial ? '1.5px solid var(--ink)' : '1px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '18px 20px',
            borderBottom: isEditorial ? '1.5px solid var(--ink)' : '1px solid rgba(255,255,255,.08)',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: isEditorial ? 900 : 400,
              fontStyle: isEditorial ? 'italic' : 'normal',
              fontSize: 22,
              color: 'var(--fg)',
            }}
          >
            Go Virall
          </span>
          <button
            onClick={() => setOpen(false)}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              border: 'none',
              background: 'transparent',
              color: 'var(--fg)',
              cursor: 'pointer',
              display: 'grid',
              placeItems: 'center',
            }}
            aria-label="Close menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Nav items */}
        <nav style={{ padding: '12px 12px', display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(item, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: isEditorial ? 8 : 10,
                  fontSize: 14,
                  fontWeight: isEditorial ? 500 : 400,
                  color: active
                    ? isEditorial ? 'var(--paper)' : 'var(--fg)'
                    : 'var(--muted)',
                  background: active
                    ? isEditorial ? 'var(--ink)' : 'rgba(255,255,255,.10)'
                    : 'transparent',
                  textDecoration: 'none',
                  transition: 'all .15s',
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  style={{ width: 18, height: 18, stroke: 'currentColor', fill: 'none', strokeWidth: 1.6, flexShrink: 0 }}
                >
                  <path d={item.icon} />
                </svg>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div style={{ padding: '0 24px 28px' }}>
          <ModeSwitch value={appearance} onChange={onAppearance} size="md" />
        </div>
      </div>
    </>
  );
}
