import { neonEditorial as c } from '@govirall/design-tokens';
import { SITE } from './notify';

/**
 * Contact form helpers. Most messages through the old "Custom plan" form
 * asked us to sell followers/likes/views (Dec 2026 review: 23 of 27), plus
 * some bot junk. These sort a message so the right auto-reply goes out.
 */

/** Asks for followers, likes, views or a "boost" (what Go Virall doesn't sell). */
export function wantsFollowers(text: string): boolean {
  // "likes" only in the plural: "we would like to partner" is not a follower request.
  return /\b(followers?|likes|views?|viewers|subscribers|boost|go viral|more reach|grow (my|his|her)? ?(account|page|channel|tiktok|instagram|social))\b/i.test(text);
}

/** Bot junk: random letter strings with no real words (seen May 2026). */
export function looksLikeSpam(name: string, message: string): boolean {
  const randomish = (s: string) => {
    const t = s.replace(/^Company:\s*/i, '').trim();
    if (t.length < 12) return false;
    const words = t.split(/\s+/);
    const longNoVowelRuns = words.filter((w) => w.length >= 10 && /[A-Z].*[A-Z].*[A-Z]/.test(w) && /[a-z]/.test(w)).length;
    return longNoVowelRuns >= Math.max(1, Math.ceil(words.length / 2));
  };
  if (randomish(name) && randomish(message)) return true;
  if (/https?:\/\/\S+/i.test(message) && (message.match(/https?:\/\//gi)?.length ?? 0) >= 3) return true;
  return false;
}

export const TOPICS = {
  help: 'Help with my account',
  teams: 'Teams and agencies',
  partnership: 'Partnerships and press',
  other: 'Something else',
} as const;
export type Topic = keyof typeof TOPICS;

const FONT_BODY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

function page(title: string, ps: string[], cta: { href: string; label: string }, footer: string): string {
  const p = ps.map((x) => `<p style="font-family:${FONT_BODY};font-size:15px;line-height:1.6;color:${c.ink};margin:0 0 12px;">${x}</p>`).join('');
  return `<!doctype html><html><body style="margin:0;padding:0;background:${c.paper2};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.paper2};padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${c.paper};border:1.5px solid ${c.ink};">
<tr><td style="padding:18px 24px;border-bottom:1.5px solid ${c.ink};font-family:${FONT_DISPLAY};font-size:20px;font-weight:bold;color:${c.ink};">Go Virall</td></tr>
<tr><td style="padding:20px 24px;"><p style="margin:0 0 14px;font-family:${FONT_DISPLAY};font-size:24px;line-height:1.25;color:${c.ink};">${esc(title)}</p>${p}
<p style="margin:18px 0 0;"><a href="${cta.href}" style="display:inline-block;background:${c.ink};color:${c.paper};font-family:${FONT_BODY};font-size:15px;font-weight:bold;text-decoration:none;padding:12px 20px;">${esc(cta.label)}</a></p></td></tr>
<tr><td style="padding:16px 24px;border-top:1.5px solid ${c.ink};font-family:${FONT_BODY};font-size:12px;line-height:1.5;color:${c.muted};">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Honest answer to "can you get me followers?" */
export function followerReplyEmail(name: string | null, hasAccount: boolean) {
  const first = name?.trim().split(/\s+/)[0];
  const hi = first && first.length <= 30 ? `Hi ${esc(first)},` : 'Hi,';
  const title = 'About getting more followers';
  const ps = [
    hi,
    "Thanks for writing in. Straight answer: <b>Go Virall doesn't sell followers, likes or views</b>, and we'd steer you away from anyone who does. Bought followers are fake or inactive accounts. TikTok and Instagram spot them, show your posts to fewer real people, and can ban the account.",
    'What we do instead is help you earn real ones:',
    '1. <b>Your score:</b> how your account is doing and the one change that would help most.<br>2. <b>Morning Brief:</b> every day, which post is working, what changed overnight, and one idea for what to post next.<br>3. <b>AI Studio:</b> write hooks and captions, and check a post before you publish it.',
    hasAccount
      ? 'Your free account is already set up. Connect your TikTok or Instagram and your first Morning Brief arrives the next morning.'
      : "It's free to start. Type your TikTok or Instagram handle on the homepage and you'll see your score in about 10 seconds.",
  ];
  const cta = hasAccount ? { href: `${SITE}/today?from=followers-reply`, label: 'Open Go Virall' } : { href: `${SITE}/?from=followers-reply`, label: 'See my score' };
  const footer = 'You get this email because you contacted Go Virall.';
  const text = [
    first ? `Hi ${first},` : 'Hi,',
    '',
    "Thanks for writing in. Straight answer: Go Virall doesn't sell followers, likes or views, and we'd steer you away from anyone who does. Bought followers are fake or inactive accounts. TikTok and Instagram spot them, show your posts to fewer real people, and can ban the account.",
    '',
    'What we do instead is help you earn real ones:',
    '1. Your score: how your account is doing and the one change that would help most.',
    '2. Morning Brief: every day, which post is working, what changed overnight, and one idea for what to post next.',
    '3. AI Studio: write hooks and captions, and check a post before you publish it.',
    '',
    hasAccount
      ? 'Your free account is already set up. Connect your TikTok or Instagram and your first Morning Brief arrives the next morning.'
      : "It's free to start. Type your TikTok or Instagram handle on the homepage and you'll see your score in about 10 seconds.",
    '',
    `${cta.label}: ${cta.href}`,
  ].join('\n');
  return { subject: 'About getting more followers', html: page(title, ps, cta, footer), text };
}

/** "We got it" for everything else. */
export function ackEmail(name: string | null, topic: Topic) {
  const first = name?.trim().split(/\s+/)[0];
  const hi = first && first.length <= 30 ? `Hi ${esc(first)},` : 'Hi,';
  const title = 'We got your message.';
  const ps = [hi, `Thanks for getting in touch about <b>${esc(TOPICS[topic].toLowerCase())}</b>. A real person reads every message, and we'll reply to this email address within 2 business days.`];
  const text = `${first ? `Hi ${first},` : 'Hi,'}\n\nThanks for getting in touch about ${TOPICS[topic].toLowerCase()}. A real person reads every message, and we'll reply to this email address within 2 business days.\n\n${SITE}`;
  return { subject: 'We got your message', html: page(title, ps, { href: SITE, label: 'Go to Go Virall' }, 'You get this email because you contacted Go Virall.'), text };
}
