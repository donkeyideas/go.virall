/** "Why it works": the principle an AI result leans on, so creators learn the pattern. */
export function WhyItWorks({ item }: { item: Record<string, unknown> }) {
  const name = typeof item.principleName === 'string' ? item.principleName : null;
  const why = typeof item.why === 'string' ? item.why : null;
  if (!name && !why) return null;
  return (
    <p style={{ fontSize: 13, color: 'var(--fg)', lineHeight: 1.45, margin: '0 0 12px', padding: '10px 12px', borderRadius: 10, background: 'var(--paper-2, rgba(0,0,0,.04))' }}>
      <span style={{ fontWeight: 700 }}>Why it works{name ? `: ${name}.` : '.'}</span> {why}
    </p>
  );
}
