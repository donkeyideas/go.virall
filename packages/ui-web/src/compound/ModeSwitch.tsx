'use client';

import { useState } from 'react';
import { applyModeNow, type AppearanceMode } from './nav';

const OPTIONS: { id: AppearanceMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

/** Light / Dark / System. Applies at once, then saves. */
export function ModeSwitch({
  value,
  onChange,
  size = 'sm',
}: {
  value: AppearanceMode;
  onChange?: (mode: AppearanceMode) => Promise<unknown> | void;
  size?: 'sm' | 'md';
}) {
  const [mode, setMode] = useState<AppearanceMode>(value);
  const pad = size === 'md' ? '11px 8px' : '7px 6px';
  return (
    <div
      role="group"
      aria-label="Appearance"
      style={{ display: 'flex', border: '1.5px solid var(--ink)', borderRadius: 12, overflow: 'hidden' }}
    >
      {OPTIONS.map((o) => {
        const on = mode === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              setMode(o.id);
              applyModeNow(o.id);
              void onChange?.(o.id);
            }}
            style={{
              flex: 1,
              border: 'none',
              padding: pad,
              font: 'inherit',
              fontSize: size === 'md' ? 14 : 12.5,
              fontWeight: 600,
              cursor: 'pointer',
              background: on ? 'var(--ink)' : 'transparent',
              color: on ? 'var(--paper)' : 'var(--ink)',
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
