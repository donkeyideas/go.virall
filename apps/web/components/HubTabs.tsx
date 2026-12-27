import Link from 'next/link';

/** Tabs across the top of Create, Growth and Money. Plain links, so each tab has its own URL. */
export function HubTabs({ base, param, tabs, active }: { base: string; param: string; tabs: { id: string; label: string }[]; active: string }) {
  return (
    <nav className="hub-tabs" aria-label="Sections">
      {tabs.map((t, i) => (
        <Link key={t.id} href={i === 0 ? base : `${base}?${param}=${t.id}`} className="hub-tab" aria-current={t.id === active ? 'page' : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
