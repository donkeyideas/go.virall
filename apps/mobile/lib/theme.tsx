import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { glassmorphicTokens } from './tokens/glassmorphic';
import { glassmorphicLightTokens } from './tokens/glassmorphic-light';
import { neonEditorialTokens } from './tokens/neon-editorial';
import { neonEditorialDarkTokens } from './tokens/neon-editorial-dark';
import type { NeumorphicTheme } from './tokens/neumorphic';

// ── Types ──────────────────────────────────────────────────────────────
export type ThemeName = 'glassmorphic' | 'glassmorphic-light' | 'neon-editorial' | 'neon-editorial-dark';
export type ThemeStyle = 'glassmorphic' | 'neon-editorial';
export type ColorMode = 'dark' | 'light';

export type GlassmorphicTheme = typeof glassmorphicTokens;
export type GlassmorphicLightTheme = typeof glassmorphicLightTokens;
export type NeonEditorialTheme = typeof neonEditorialTokens;
export type NeonEditorialDarkTheme = typeof neonEditorialDarkTokens;
export type { NeumorphicTheme };

export type ThemeTokens = GlassmorphicTheme | GlassmorphicLightTheme | NeonEditorialTheme | NeonEditorialDarkTheme | NeumorphicTheme;

// Helper type guards — match BOTH dark and light variants of each style
export function isGlass(t: ThemeTokens): t is GlassmorphicTheme | GlassmorphicLightTheme {
  return t.name === 'glassmorphic' || t.name === 'glassmorphic-light';
}
export function isEditorial(t: ThemeTokens): t is NeonEditorialTheme | NeonEditorialDarkTheme {
  return t.name === 'neon-editorial' || t.name === 'neon-editorial-dark';
}
export function isNeumorphic(t: ThemeTokens): t is NeumorphicTheme {
  return false;
}
export function isDark(t: ThemeTokens): boolean {
  return t.name === 'glassmorphic' || t.name === 'neon-editorial-dark';
}

// ── Helpers ───────────────────────────────────────────────────────────
export function getStyle(theme: ThemeName): ThemeStyle {
  return theme.startsWith('glassmorphic') ? 'glassmorphic' : 'neon-editorial';
}
export function getMode(theme: ThemeName): ColorMode {
  if (theme === 'glassmorphic' || theme === 'neon-editorial-dark') return 'dark';
  return 'light';
}
export function buildThemeName(style: ThemeStyle, mode: ColorMode): ThemeName {
  if (style === 'glassmorphic') return mode === 'dark' ? 'glassmorphic' : 'glassmorphic-light';
  return mode === 'dark' ? 'neon-editorial-dark' : 'neon-editorial';
}

// ── Theme map ──────────────────────────────────────────────────────────
const THEME_MAP: Record<ThemeName, ThemeTokens> = {
  'glassmorphic': glassmorphicTokens,
  'glassmorphic-light': glassmorphicLightTokens,
  'neon-editorial': neonEditorialTokens,
  'neon-editorial-dark': neonEditorialDarkTokens,
};

// ── Context ────────────────────────────────────────────────────────────
/** Light / Dark / System (Dec 2026): one design, Neon Editorial, in light or dark. */
export type Appearance = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  theme: ThemeName;
  tokens: ThemeTokens;
  /** Kept for older screens: picks light or dark from the theme name given. */
  setTheme: (t: ThemeName) => void;
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
  ready: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = '@govirall/theme';
const APPEARANCE_KEY = '@govirall/appearance';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(APPEARANCE_KEY), AsyncStorage.getItem(STORAGE_KEY)]).then(([a, old]) => {
      if (a === 'light' || a === 'dark' || a === 'system') {
        setAppearanceState(a);
      } else if (old) {
        // People who picked a theme before keep its brightness.
        setAppearanceState(old === 'glassmorphic' || old === 'neon-editorial-dark' ? 'dark' : 'light');
      }
      setReady(true);
    });
  }, []);

  const setAppearance = useCallback((a: Appearance) => {
    setAppearanceState(a);
    AsyncStorage.setItem(APPEARANCE_KEY, a);
  }, []);

  const setTheme = useCallback((t: ThemeName) => {
    setAppearance(getMode(t));
  }, [setAppearance]);

  const mode: ColorMode = appearance === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance;
  const theme = buildThemeName('neon-editorial', mode);
  const tokens = useMemo(() => THEME_MAP[theme], [theme]);

  return (
    <ThemeContext.Provider value={{ theme, tokens, setTheme, appearance, setAppearance, ready }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

export function useTokens(): ThemeTokens {
  return useTheme().tokens;
}

/** Everyone is on the Neon Editorial design now (light or dark), so screens built for it can use its full token set. */
export type EditorialTokens = NeonEditorialTheme | NeonEditorialDarkTheme;
export function useEditorialTokens(): EditorialTokens {
  const t = useTheme().tokens;
  return (isEditorial(t) ? t : THEME_MAP['neon-editorial']) as EditorialTokens;
}
