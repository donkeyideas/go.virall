'use server';

import { headers } from 'next/headers';
import { createHash } from 'node:crypto';
import { createAdminClient } from '@govirall/db/admin';
import { sendEmail } from '@/lib/notify';
import { TOPICS, ackEmail, followerReplyEmail, looksLikeSpam, wantsFollowers, type Topic } from '@/lib/contact';

const SUBJECTS: Record<Topic, string> = {
  help: 'Account help',
  teams: 'Teams and agencies',
  partnership: 'Partnership',
  other: 'General question',
};

/**
 * Contact form (replaces the "Custom plan" form, which mostly collected
 * requests to buy followers plus bot junk).
 *
 * Spam protection, invisible to real people:
 *  - `website` is a hidden field; bots fill it, people never see it
 *  - a form sent within 3 seconds of loading is a bot
 *  - random-letter names and messages are dropped
 *  - at most 3 messages per email and 5 per network per day
 * Bots get a normal "sent" response so they don't learn what tripped them.
 *
 * Follower/likes/views requests get an honest auto-reply; everything else
 * gets a short "we got it".
 */
export async function submitContact(form: {
  name: string;
  email: string;
  topic: string;
  message: string;
  company?: string;
  website?: string;
  startedAt?: number;
}): Promise<{ success: true } | { error: string }> {
  const name = (form.name ?? '').trim().slice(0, 100);
  const email = (form.email ?? '').trim().toLowerCase().slice(0, 200);
  const message = (form.message ?? '').trim().slice(0, 4000);
  const company = (form.company ?? '').trim().slice(0, 120);
  const topic: Topic = form.topic in TOPICS ? (form.topic as Topic) : 'other';

  if (!name || !email || !message) return { error: 'Name, email and message are required.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'That email address looks wrong.' };

  // Bots: pretend it worked.
  if (form.website) return { success: true };
  if (form.startedAt && Date.now() - form.startedAt < 3000) return { success: true };
  if (looksLikeSpam(name, message)) return { success: true };

  const admin = createAdminClient();
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || '';
  const ipHash = ip ? createHash('sha256').update(`${ip}:${process.env.CRON_SECRET ?? ''}`).digest('hex').slice(0, 16) : null;

  const since = new Date(Date.now() - 86400_000).toISOString();
  const { count: byEmail } = await admin.from('contact_tickets').select('id', { count: 'exact', head: true }).eq('from_email', email).gte('created_at', since);
  if ((byEmail ?? 0) >= 3) return { error: "We've got your earlier messages and will reply to those." };
  if (ipHash) {
    const { count: byIp } = await admin.from('contact_tickets').select('id', { count: 'exact', head: true }).contains('tags', [`ip:${ipHash}`]).gte('created_at', since);
    if ((byIp ?? 0) >= 5) return { error: 'Too many messages from this network today. Please try again tomorrow.' };
  }

  const followers = topic !== 'partnership' && topic !== 'teams' && wantsFollowers(`${message} ${company}`);
  const { data: u } = await admin.from('users').select('id').eq('email', email).maybeSingle();

  const tags = [`topic:${topic}`, ...(followers ? ['wants-followers', 'auto-replied'] : []), ...(ipHash ? [`ip:${ipHash}`] : [])];
  const { error } = await admin.from('contact_tickets').insert({
    from_name: name,
    from_email: email,
    subject: followers ? 'Wants followers (auto-replied)' : SUBJECTS[topic],
    body: company ? `Company: ${company}\n\n${message}` : message,
    // Follower requests are answered by the auto-reply; nothing left to do.
    status: followers ? 'resolved' : 'open',
    resolved_at: followers ? new Date().toISOString() : null,
    priority: topic === 'teams' || topic === 'partnership' ? 'high' : 'normal',
    user_id: u?.id ?? null,
    tags,
  });
  if (error) return { error: 'Could not send your message. Please try again.' };

  const m = followers ? followerReplyEmail(name, !!u) : ackEmail(name, topic);
  await sendEmail({ to: email, ...m }).catch(() => false);
  return { success: true };
}

/** Kept so older pages keep working during deploy. */
export async function submitCustomPlanRequest(formData: { name: string; email: string; company?: string; message: string }) {
  return submitContact({ ...formData, topic: 'teams' });
}
