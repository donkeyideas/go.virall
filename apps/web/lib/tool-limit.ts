import type { NextRequest } from 'next/server';
import { createHash } from 'node:crypto';
import { createAdminClient } from '@govirall/db/admin';

/**
 * Daily limits for the free tools on /tools (no login). Counted per hashed IP
 * in tool_uses. If that table is missing or the database is down, a
 * per-server memory counter takes over so the AI bill can't run away.
 */
const DAY = 86_400_000;
const memory = new Map<string, number[]>();

/** Every AI call the free tools make in a day, all visitors together. */
export const AI_DAILY_CAP = 600;

export function toolIp(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
  return createHash('sha256').update(`gv-tools:${ip}`).digest('hex').slice(0, 32);
}

function memoryCount(key: string) {
  const since = Date.now() - DAY;
  const list = (memory.get(key) ?? []).filter((t) => t > since);
  memory.set(key, list);
  return list.length;
}

/**
 * Returns how many uses are left after this one, or -1 when the visitor is
 * over the limit (nothing is recorded then). `ai` also checks the site-wide cap.
 */
export async function spendToolRun(ip: string, tool: string, perDay: number, ai: boolean): Promise<number> {
  const since = new Date(Date.now() - DAY).toISOString();
  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from('tool_uses')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ip)
      .eq('tool', tool)
      .gte('created_at', since);
    if (error) throw error;
    if ((count ?? 0) >= perDay) return -1;
    if (ai) {
      const { count: all } = await admin
        .from('tool_uses')
        .select('id', { count: 'exact', head: true })
        .eq('ai', true)
        .gte('created_at', since);
      if ((all ?? 0) >= AI_DAILY_CAP) return -2;
    }
    await admin.from('tool_uses').insert({ tool, ip_hash: ip, ai });
    return perDay - (count ?? 0) - 1;
  } catch {
    const key = `${tool}:${ip}`;
    const used = memoryCount(key);
    if (used >= perDay) return -1;
    if (ai && memoryCount('ai:all') >= AI_DAILY_CAP / 4) return -2;
    memory.get(key)!.push(Date.now());
    if (ai) memory.get('ai:all')!.push(Date.now());
    return perDay - used - 1;
  }
}
