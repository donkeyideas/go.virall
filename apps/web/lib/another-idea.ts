import type { createAdminClient } from '@govirall/db/admin';
import { buildBrief, dateIn } from '@/lib/brief';

type Admin = ReturnType<typeof createAdminClient>;

/** A fresh idea, saved into today's brief so web, app and email agree. Five a day. */
export async function newIdeaFor(admin: Admin, userId: string) {
  const { data: u } = await admin.from('users').select('timezone').eq('id', userId).maybeSingle();
  const today = dateIn(u?.timezone ?? null);
  const { data: row } = await admin.from('briefs').select('id, content').eq('user_id', userId).eq('brief_date', today).maybeSingle();
  const asked = ((row?.content ?? null) as { ideasAsked?: number } | null)?.ideasAsked ?? 0;
  if (asked >= 5) return { error: "That's 5 new ideas today. More tomorrow morning." };

  const fresh = await buildBrief(userId, admin);
  if (!fresh.idea) return { error: 'Connect an account first so the idea fits you.' };
  if (row) {
    await admin.from('briefs').update({ content: { ...(row.content as object), idea: fresh.idea, ideasAsked: asked + 1 } }).eq('id', row.id);
  }
  return { success: true as const, idea: fresh.idea };
}
