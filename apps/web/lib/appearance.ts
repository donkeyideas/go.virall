import type { createAdminClient } from '@govirall/db/admin';

type Admin = ReturnType<typeof createAdminClient>;
export type Appearance = 'light' | 'dark' | 'system';

export function asAppearance(v: unknown): Appearance | null {
  return v === 'light' || v === 'dark' || v === 'system' ? v : null;
}

/** The user's Light / Dark / System choice. Before migration 028 it falls back to the old theme. */
export async function getAppearance(admin: Admin, userId: string, oldTheme?: string | null): Promise<Appearance> {
  const { data, error } = await admin.from('users').select('appearance').eq('id', userId).maybeSingle();
  if (!error) {
    const a = asAppearance((data as { appearance?: string } | null)?.appearance);
    if (a) return a;
  }
  return oldTheme === 'glassmorphic' ? 'dark' : 'light';
}

/**
 * Runs before paint: sets the one design (neon-editorial) and light or dark,
 * following the phone or computer when the choice is System. window.__gvSetMode
 * lets the switch apply a new choice without a reload.
 */
export function modeScript(appearance: Appearance) {
  return `(function(){var d=document.documentElement,m=${JSON.stringify(appearance)},q=window.matchMedia('(prefers-color-scheme: dark)');function a(){d.setAttribute('data-theme','neon-editorial');d.setAttribute('data-mode',m==='dark'||(m==='system'&&q.matches)?'dark':'light');}a();try{q.addEventListener('change',function(){if(m==='system')a();});}catch(e){}window.__gvSetMode=function(n){m=n;a();};})();`;
}
