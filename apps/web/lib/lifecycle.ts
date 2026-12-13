import { neonEditorial as c } from '@govirall/design-tokens';
import { emailConfigured, sendEmail, unsubUrl, SITE } from './notify';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

/**
 * Billing and lifecycle emails. Each kind goes to a person once per `ref`
 * (email_log has a unique key on user_id + kind + ref), so a retried webhook
 * or an overlapping cron can't double-send.
 *
 * Billing emails (trial ending, payment failed, subscribed) are transactional
 * and always sent. Win-back is marketing and respects product_email.
 */

export type LifecycleKind = 'subscribed' | 'trial_ending' | 'payment_failed' | 'winback';

const FONT_BODY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

function page(title: string, paragraphs: string[], cta: { href: string; label: string } | null, footer: string): string {
  const p = paragraphs.map((x) => `<p style="font-family:${FONT_BODY};font-size:15px;line-height:1.6;color:${c.ink};margin:0 0 12px;">${x}</p>`).join('');
  const btn = cta ? `<p style="margin:18px 0 0;"><a href="${cta.href}" style="display:inline-block;background:${c.ink};color:${c.paper};font-family:${FONT_BODY};font-size:15px;font-weight:bold;text-decoration:none;padding:12px 20px;">${esc(cta.label)}</a></p>` : '';
  return `<!doctype html><html><body style="margin:0;padding:0;background:${c.paper2};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.paper2};padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${c.paper};border:1.5px solid ${c.ink};">
<tr><td style="padding:18px 24px;border-bottom:1.5px solid ${c.ink};font-family:${FONT_DISPLAY};font-size:20px;font-weight:bold;color:${c.ink};">Go Virall</td></tr>
<tr><td style="padding:20px 24px;"><p style="margin:0 0 14px;font-family:${FONT_DISPLAY};font-size:24px;line-height:1.25;color:${c.ink};">${esc(title)}</p>${p}${btn}</td></tr>
<tr><td style="padding:16px 24px;border-top:1.5px solid ${c.ink};font-family:${FONT_BODY};font-size:12px;line-height:1.5;color:${c.muted};">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function textOf(title: string, paragraphs: string[], cta: { href: string; label: string } | null, footer: string): string {
  const strip = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  return [title, '', ...paragraphs.map(strip), cta ? `\n${cta.label}: ${cta.href}` : '', '', strip(footer)].join('\n');
}

function money(cents: number | null | undefined): string {
  if (!cents) return '';
  return `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
}

type Ctx = { userId: string; email: string; name: string | null; plan: string; amountCents?: number | null; interval?: string | null; date?: string | null };

function build(kind: LifecycleKind, x: Ctx) {
  const first = x.name ? esc(x.name.split(' ')[0]) : null;
  const hi = first ? `Hi ${first},` : 'Hi,';
  const price = x.amountCents ? `${money(x.amountCents)}/${x.interval === 'year' ? 'year' : 'month'}` : '';
  const when = x.date ? new Date(x.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : null;
  const billing = `${SITE}/settings?tab=billing`;
  const transactional = 'You get this email because it is about your Go Virall plan.';

  switch (kind) {
    case 'subscribed': {
      const trial = !!x.date;
      const title = trial ? `Your ${x.plan} trial is on.` : `You're on ${x.plan}.`;
      const ps = [
        hi,
        trial
          ? `Everything in ${x.plan} is unlocked until ${when}. ${price ? `After that it's ${price}. ` : ''}We'll email you a few days before, and you can cancel any time in Settings.`
          : `Thanks for subscribing. Everything in ${x.plan} is unlocked now.`,
        'What changes: unlimited AI generations and strategist messages, more connected accounts, and the Morning Brief every day instead of once a week.',
      ];
      return { subject: title, html: page(title, ps, { href: `${SITE}/today?from=subscribed`, label: 'Open Go Virall' }, transactional), text: textOf(title, ps, { href: `${SITE}/today`, label: 'Open Go Virall' }, transactional) };
    }
    case 'trial_ending': {
      const title = `Your trial ends ${when ?? 'soon'}.`;
      const ps = [
        hi,
        `Your free ${x.plan} trial ends on ${when ?? 'its end date'}. ${price ? `If you keep it, your card is charged ${price} then.` : 'If you keep it, your card is charged then.'}`,
        "Want to keep it? Do nothing. Don't want it? Cancel in Settings before then and you won't be charged.",
      ];
      return { subject: title, html: page(title, ps, { href: billing, label: 'Manage my plan' }, transactional), text: textOf(title, ps, { href: billing, label: 'Manage my plan' }, transactional) };
    }
    case 'payment_failed': {
      const title = "Your payment didn't go through.";
      const ps = [
        hi,
        `We couldn't charge your card for ${x.plan}${price ? ` (${price})` : ''}. Your plan stays on for now while Stripe retries over the next few days.`,
        'Updating your card takes a minute and keeps everything running.',
      ];
      return { subject: title, html: page(title, ps, { href: billing, label: 'Update payment method' }, transactional), text: textOf(title, ps, { href: billing, label: 'Update payment method' }, transactional) };
    }
    case 'winback': {
      const unsub = unsubUrl(x.userId, 'product_email');
      const title = 'Your account is still here.';
      const ps = [
        hi,
        `Your ${x.plan} plan ended, but your accounts, history and drafts are all still in Go Virall, and the free plan keeps tracking your numbers.`,
        "If something didn't work for you, just reply. I read every one, and it's the most useful thing you can tell me.",
      ];
      const footer = `<a href="${unsub}" style="color:${c.muted};">Stop these emails</a>.`;
      return { subject: title, html: page(title, ps, { href: `${SITE}/settings?tab=billing&upgrade=creator`, label: `Come back to ${x.plan}` }, footer), text: textOf(title, ps, { href: `${SITE}/settings?tab=billing&upgrade=creator`, label: `Come back to ${x.plan}` }, `Stop these emails: ${unsub}`), unsubscribe: unsub };
    }
  }
}

/**
 * Send a lifecycle email once. `ref` scopes the "once" (a subscription id,
 * an invoice id). Returns true if it was sent now.
 */
export async function sendLifecycle(
  admin: Admin,
  kind: LifecycleKind,
  userId: string,
  ref: string,
  extra: { plan?: string; amountCents?: number | null; interval?: string | null; date?: string | null } = {},
): Promise<boolean> {
  if (!emailConfigured()) return false;
  const { data: u } = await admin.from('users').select('email, display_name, notification_prefs').eq('id', userId).maybeSingle();
  let email: string | null = u?.email || null;
  if (!email) {
    const { data } = await admin.auth.admin.getUserById(userId);
    email = data?.user?.email ?? null;
  }
  if (!email) return false;
  if (kind === 'winback' && u?.notification_prefs?.product_email === false) return false;

  // Claim it. If the row already exists this kind was sent for this ref.
  const { error: claimErr } = await admin.from('email_log').insert({ user_id: userId, kind, ref });
  if (claimErr) return false;

  const m = build(kind, { userId, email, name: u?.display_name ?? null, plan: extra.plan ?? 'Creator', amountCents: extra.amountCents, interval: extra.interval, date: extra.date });
  const ok = await sendEmail({ to: email, subject: m.subject, html: m.html, text: m.text, unsubscribe: 'unsubscribe' in m ? m.unsubscribe : undefined });
  if (!ok) await admin.from('email_log').delete().eq('user_id', userId).eq('kind', kind).eq('ref', ref); // let a retry try again
  return ok;
}
