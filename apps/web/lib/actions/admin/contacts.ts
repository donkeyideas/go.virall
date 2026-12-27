'use server';

import { requireAdmin, writeAuditLog } from './index';
import { sendEmail } from '@/lib/notify';
import { followerReplyEmail, looksLikeSpam, wantsFollowers } from '@/lib/contact';

export async function updateTicket(id: string, data: {
  status?: string;
  priority?: string;
  assignedTo?: string | null;
}) {
  const { user, admin } = await requireAdmin();

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (data.status !== undefined) {
    update.status = data.status;
    if (data.status === 'resolved') update.resolved_at = new Date().toISOString();
  }
  if (data.priority !== undefined) update.priority = data.priority;
  if (data.assignedTo !== undefined) update.assigned_to = data.assignedTo;

  const { error } = await admin.from('contact_tickets').update(update).eq('id', id);
  if (error) return { error: error.message };
  await writeAuditLog(admin, user.id, 'update_ticket', 'contact_ticket', id, data);
  return { success: true };
}

export async function resolveTicket(id: string) {
  return updateTicket(id, { status: 'resolved' });
}

export async function deleteTicket(id: string) {
  const { user, admin } = await requireAdmin();
  const { error } = await admin.from('contact_tickets').delete().eq('id', id);
  if (error) return { error: error.message };
  await writeAuditLog(admin, user.id, 'delete_ticket', 'contact_ticket', id);
  return { success: true };
}

// ── Bulk tools for the old "Custom plan" inbox (Dec 2026) ─────────────────
// Most open tickets asked us to sell followers/likes/views; a few were bot junk.


type TicketRow = { id: string; from_name: string; from_email: string; body: string; tags: string[] | null };

async function openTickets(admin: Awaited<ReturnType<typeof requireAdmin>>['admin']): Promise<TicketRow[]> {
  const { data } = await admin
    .from('contact_tickets')
    .select('id, from_name, from_email, body, tags')
    .in('status', ['open', 'in_progress'])
    .limit(500);
  return (data ?? []) as TicketRow[];
}

/** Send the honest "we don't sell followers" reply to one ticket and resolve it. */
export async function sendFollowerReply(id: string) {
  const { user, admin } = await requireAdmin();
  const { data: t } = await admin.from('contact_tickets').select('id, from_name, from_email, body, tags').eq('id', id).maybeSingle();
  if (!t) return { error: 'Ticket not found' };
  const r = await replyOne(admin, t as TicketRow);
  if (!r) return { error: 'Email could not be sent. Check RESEND_API_KEY in Vercel.' };
  await writeAuditLog(admin, user.id, 'reply_followers', 'contact_ticket', id);
  return { success: true };
}

async function replyOne(admin: Awaited<ReturnType<typeof requireAdmin>>['admin'], t: TicketRow): Promise<boolean> {
  const { data: u } = await admin.from('users').select('id').ilike('email', t.from_email).maybeSingle();
  const m = followerReplyEmail(t.from_name, !!u);
  const ok = await sendEmail({ to: t.from_email, ...m });
  if (!ok) return false;
  const now = new Date().toISOString();
  await admin
    .from('contact_tickets')
    .update({ status: 'resolved', resolved_at: now, updated_at: now, tags: Array.from(new Set([...(t.tags ?? []), 'wants-followers', 'replied'])) })
    .eq('id', t.id);
  return true;
}

/** How many open tickets each bulk tool would touch (for the buttons). */
export async function bulkCounts() {
  const { admin } = await requireAdmin();
  const rows = await openTickets(admin);
  const spam = rows.filter((t) => looksLikeSpam(t.from_name, t.body));
  const followers = rows.filter((t) => !spam.includes(t) && wantsFollowers(t.body));
  const { count: done } = await admin
    .from('contact_tickets')
    .select('id', { count: 'exact', head: true })
    .in('status', ['resolved', 'closed']);
  return { followers: followers.length, spam: spam.length, done: done ?? 0 };
}

/** Permanently delete every resolved or closed ticket. */
export async function deleteDoneTickets() {
  const { user, admin } = await requireAdmin();
  const { data, error } = await admin.from('contact_tickets').delete().in('status', ['resolved', 'closed']).select('id');
  if (error) return { error: error.message };
  await writeAuditLog(admin, user.id, 'delete_done_tickets', 'contact_ticket', undefined, { deleted: data?.length ?? 0 });
  return { success: true, deleted: data?.length ?? 0 };
}

/** Permanently delete open tickets that ask for followers or are bot spam, without replying. */
export async function deleteFlaggedTickets() {
  const { user, admin } = await requireAdmin();
  const rows = await openTickets(admin);
  const ids = rows.filter((t) => looksLikeSpam(t.from_name, t.body) || wantsFollowers(t.body)).map((t) => t.id);
  if (ids.length) {
    const { error } = await admin.from('contact_tickets').delete().in('id', ids);
    if (error) return { error: error.message };
  }
  await writeAuditLog(admin, user.id, 'delete_flagged_tickets', 'contact_ticket', undefined, { deleted: ids.length });
  return { success: true, deleted: ids.length };
}

/** Reply to every open "get me followers" ticket. Each person gets one email. */
export async function replyAllFollowerTickets() {
  const { user, admin } = await requireAdmin();
  const rows = await openTickets(admin);
  const targets = rows.filter((t) => !looksLikeSpam(t.from_name, t.body) && wantsFollowers(t.body));
  const seen = new Set<string>();
  let sent = 0;
  let failed = 0;
  for (const t of targets) {
    const key = t.from_email.toLowerCase();
    if (seen.has(key)) {
      // Same person wrote twice: resolve without a second email.
      const now = new Date().toISOString();
      await admin.from('contact_tickets').update({ status: 'resolved', resolved_at: now, updated_at: now }).eq('id', t.id);
      continue;
    }
    seen.add(key);
    if (await replyOne(admin, t)) sent++;
    else failed++;
  }
  await writeAuditLog(admin, user.id, 'reply_followers_bulk', 'contact_ticket', undefined, { sent, failed });
  if (sent === 0 && failed > 0) return { error: 'No emails went out. Check RESEND_API_KEY in Vercel.' };
  return { success: true, sent, failed };
}

/** Close open tickets that are bot junk (random letters). */
export async function closeSpamTickets() {
  const { user, admin } = await requireAdmin();
  const rows = await openTickets(admin);
  const spam = rows.filter((t) => looksLikeSpam(t.from_name, t.body));
  const now = new Date().toISOString();
  for (const t of spam) {
    await admin.from('contact_tickets').update({ status: 'closed', updated_at: now, tags: Array.from(new Set([...(t.tags ?? []), 'spam'])) }).eq('id', t.id);
  }
  await writeAuditLog(admin, user.id, 'close_spam_tickets', 'contact_ticket', undefined, { closed: spam.length });
  return { success: true, closed: spam.length };
}
