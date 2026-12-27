/**
 * The dashboard's four destinations (Dec 2026 redesign; it used to be twelve).
 * Old routes redirect in apps/web/proxy.ts, and `match` keeps the right item
 * lit if one is ever reached directly.
 */
export type AppearanceMode = 'light' | 'dark' | 'system';

export const NAV_ITEMS = [
  {
    href: '/today',
    label: 'Today',
    sub: "What to post, how it's going",
    match: ['/today', '/brief'],
    icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  },
  {
    href: '/create',
    label: 'Create',
    sub: 'Ideas, captions, scripts',
    match: ['/create', '/compose', '/studio'],
    icon: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  },
  {
    href: '/growth',
    label: 'Growth',
    sub: 'Score, audience, rivals',
    match: ['/growth', '/smo-score', '/go-virall', '/audience'],
    icon: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  },
  {
    href: '/money',
    label: 'Money',
    sub: 'Media kit, brand deals',
    match: ['/money', '/revenue'],
    icon: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  },
];

export function isActive(item: { match: string[] }, pathname: string | null) {
  if (!pathname) return false;
  return item.match.some((m) => pathname === m || pathname.startsWith(m + '/'));
}

/** Set by the dashboard layout's inline script; applies a mode without a reload. */
export function applyModeNow(mode: AppearanceMode) {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __gvSetMode?: (m: AppearanceMode) => void };
  w.__gvSetMode?.(mode);
}
