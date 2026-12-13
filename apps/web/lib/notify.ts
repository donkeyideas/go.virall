import { createHmac, timingSafeEqual } from 'node:crypto';
import { neonEditorial as c } from '@govirall/design-tokens';
import type { Brief } from './brief';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

/**
 * Email (Resend REST API) and push (Expo push API). No SDKs: both are one
 * HTTPS call. Email needs RESEND_API_KEY and a verified sending domain;
 * EMAIL_FROM defaults to "Go Virall <brief@govirall.com>".
 *
 * Email HTML can't use CSS variables, so colors come from the Neon Editorial
 * design tokens rather than being typed in here.
 */

export const SITE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.govirall.com').replace(/\/$/, '');

function secret(): string {
  return process.env.UNSUBSCRIBE_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev-only';
}

export function unsubToken(userId: string, key: string): string {
  return createHmac('sha256', secret()).update(`${userId}:${key}`).digest('base64url').slice(0, 32);
}

export function checkUnsubToken(userId: string, key: string, token: string): boolean {
  const want = Buffer.from(unsubToken(userId, key));
  const got = Buffer.from(token || '');
  return want.length === got.length && timingSafeEqual(want, got);
}

export function unsubUrl(userId: string, key: string): string {
  return `${SITE}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&k=${encodeURIComponent(key)}&t=${unsubToken(userId, key)}`;
}

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

export async function sendEmail(opts: { to: string; subject: string; html: string; text: string; unsubscribe?: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const headers: Record<string, string> = {};
  if (opts.unsubscribe) {
    headers['List-Unsubscribe'] = `<${opts.unsubscribe}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Go Virall <brief@govirall.com>',
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
        headers,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error('[email] resend', res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error('[email] resend failed', e);
    return false;
  }
}

/** Push to every app install of this user. Drops tokens Expo says are dead. */
export async function sendPush(userId: string, msg: { title: string; body: string; data?: Record<string, unknown> }, admin: Admin): Promise<number> {
  const { data: rows, error } = await admin.from('push_tokens').select('token').eq('user_id', userId);
  if (error || !rows?.length) return 0;
  const messages = rows.map((r: { token: string }) => ({ to: r.token, title: msg.title, body: msg.body, data: msg.data ?? {}, sound: 'default' }));
  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}) },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(10_000),
    });
    const json = await res.json().catch(() => null);
    const tickets: { status: string; details?: { error?: string } }[] = json?.data ?? [];
    let ok = 0;
    const dead: string[] = [];
    tickets.forEach((t, i) => {
      if (t.status === 'ok') ok++;
      else if (t.details?.error === 'DeviceNotRegistered') dead.push(rows[i].token);
    });
    if (dead.length) await admin.from('push_tokens').delete().in('token', dead);
    return ok;
  } catch (e) {
    console.error('[push] expo failed', e);
    return 0;
  }
}

// ── Templates ──────────────────────────────────────────────────────────────

function esc(s: string | null | undefined): string {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

const FONT_BODY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";

function shell(inner: string, footer: string): string {
  return `<!doctype html><html><body style="margin:0;padding:0;background:${c.paper2};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.paper2};padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${c.paper};border:1.5px solid ${c.ink};">
<tr><td style="padding:18px 24px;border-bottom:1.5px solid ${c.ink};font-family:${FONT_DISPLAY};font-size:20px;font-weight:bold;color:${c.ink};">Go Virall</td></tr>
${inner}
<tr><td style="padding:16px 24px;border-top:1.5px solid ${c.ink};font-family:${FONT_BODY};font-size:12px;line-height:1.5;color:${c.muted};">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:${c.ink};color:${c.paper};font-family:${FONT_BODY};font-size:15px;font-weight:bold;text-decoration:none;padding:12px 20px;">${esc(label)}</a>`;
}

export function briefEmail(brief: Brief, userId: string): { subject: string; html: string; text: string; unsubscribe: string } {
  const unsub = unsubUrl(userId, 'morning_brief_email');
  const p = brief.accounts.find((a) => a.topPost?.multiple && a.topPost.multiple >= 1.5)?.topPost ?? null;
  const pad = 'padding:20px 24px;';
  const body = `font-family:${FONT_BODY};font-size:15px;line-height:1.55;color:${c.ink};`;

  const lines = brief.lines.map((l) => `<p style="margin:0 0 8px;${body}">${esc(l)}</p>`).join('');
  const post = p
    ? `<tr><td style="${pad}border-top:1px solid ${c.line2};">
<p style="margin:0 0 6px;font-family:${FONT_BODY};font-size:13px;color:${c.muted};">Your best post right now</p>
<p style="margin:0 0 6px;${body}">${esc((p.caption ?? '').slice(0, 140) || 'Untitled post')}</p>
<p style="margin:0;font-family:${FONT_BODY};font-size:14px;color:${c.colorPrimary};font-weight:bold;">${p.likes.toLocaleString('en-US')} likes, ${p.comments.toLocaleString('en-US')} comments${p.multiple ? ` (${p.multiple}x your normal)` : ''}</p>
</td></tr>`
    : '';
  const idea = brief.idea
    ? `<tr><td style="${pad}border-top:1px solid ${c.line2};">
<p style="margin:0 0 6px;font-family:${FONT_BODY};font-size:13px;color:${c.muted};">Post idea for today</p>
<p style="margin:0 0 6px;font-family:${FONT_DISPLAY};font-size:19px;line-height:1.3;color:${c.ink};">"${esc(brief.idea.hook)}"</p>
<p style="margin:0;${body}color:${c.muted};">${esc(brief.idea.why)}</p>
</td></tr>`
    : '';

  const html = shell(
    `<tr><td style="${pad}">
<p style="margin:0 0 12px;font-family:${FONT_DISPLAY};font-size:26px;line-height:1.25;color:${c.ink};">${esc(brief.headline)}</p>
${lines}
</td></tr>${post}${idea}
<tr><td style="${pad}border-top:1px solid ${c.line2};">${button(`${SITE}/brief?from=email`, 'Open today')}</td></tr>`,
    `You get this because Morning Brief emails are on. <a href="${unsub}" style="color:${c.muted};">Turn them off</a> or change it in Settings.`,
  );

  const text = [
    brief.headline,
    ...brief.lines,
    p ? `\nYour best post right now: ${(p.caption ?? '').slice(0, 140)} - ${p.likes} likes, ${p.comments} comments${p.multiple ? ` (${p.multiple}x your normal)` : ''}` : '',
    brief.idea ? `\nPost idea for today: "${brief.idea.hook}"\n${brief.idea.why}` : '',
    `\nOpen today: ${SITE}/brief?from=email`,
    `\nTurn off these emails: ${unsub}`,
  ].filter(Boolean).join('\n');

  return { subject: brief.headline.length <= 70 ? brief.headline : 'Your Morning Brief', html, text, unsubscribe: unsub };
}

export function welcomeEmail(name: string | null, userId: string, hasAccount: boolean): { subject: string; html: string; text: string; unsubscribe: string } {
  const unsub = unsubUrl(userId, 'morning_brief_email');
  const hi = name ? `Hi ${esc(name.split(' ')[0])},` : 'Hi,';
  const body = `font-family:${FONT_BODY};font-size:15px;line-height:1.6;color:${c.ink};margin:0 0 12px;`;
  const next = hasAccount
    ? "Tomorrow morning you'll get your first Morning Brief: what changed overnight, which post is working, and one idea for the day."
    : "Connect an Instagram, TikTok or YouTube account and you'll start getting a Morning Brief: what changed overnight, which post is working, and one idea for the day.";
  const html = shell(
    `<tr><td style="padding:20px 24px;">
<p style="margin:0 0 14px;font-family:${FONT_DISPLAY};font-size:26px;line-height:1.25;color:${c.ink};">You're in.</p>
<p style="${body}">${hi}</p>
<p style="${body}">${next}</p>
<p style="${body}">Three things worth doing today:</p>
<p style="${body}">1. Check your score and the one fix that would move it most.<br>2. Ask the AI strategist what to post this week.<br>3. Write your next caption in Compose and see its Viral Score before you post.</p>
<p style="margin:18px 0 0;">${button(`${SITE}/today?from=welcome`, hasAccount ? 'See your dashboard' : 'Connect an account')}</p>
</td></tr>`,
    `Sent once, when you finish setup. <a href="${unsub}" style="color:${c.muted};">Turn off Morning Brief emails</a>.`,
  );
  const text = `${name ? `Hi ${name.split(' ')[0]},` : 'Hi,'}\n\n${next}\n\nThree things worth doing today:\n1. Check your score and the one fix that would move it most.\n2. Ask the AI strategist what to post this week.\n3. Write your next caption in Compose and see its Viral Score before you post.\n\n${SITE}/today?from=welcome\n\nTurn off Morning Brief emails: ${unsub}`;
  return { subject: "You're in. Here's what happens next", html, text, unsubscribe: unsub };
}

/**
 * Welcome email, sent once (users.welcome_sent_at). Safe to call from anywhere
 * onboarding completes; never throws.
 */
export async function sendWelcomeOnce(userId: string, admin: Admin): Promise<void> {
  try {
    if (!emailConfigured()) return;
    const { data: u, error } = await admin.from('users').select('display_name, welcome_sent_at').eq('id', userId).maybeSingle();
    if (error || !u || u.welcome_sent_at) return;
    // Claim first so two calls can't both send.
    const { data: claimed } = await admin.from('users').update({ welcome_sent_at: new Date().toISOString() }).eq('id', userId).is('welcome_sent_at', null).select('id');
    if (!claimed?.length) return;
    const { data: authUser } = await admin.auth.admin.getUserById(userId);
    const email = authUser?.user?.email;
    if (!email) return;
    const { count } = await admin.from('platform_accounts').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('disconnected_at', null);
    const m = welcomeEmail(u.display_name ?? null, userId, (count ?? 0) > 0);
    await sendEmail({ to: email, ...m });
  } catch (e) {
    console.error('[welcome] failed', e);
  }
}
