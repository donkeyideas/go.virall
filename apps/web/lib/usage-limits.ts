// Server only: uses the service-role client.
import { createAdminClient } from '@govirall/db/admin';
import { PLAN_LIMITS, type PlanTier } from '@govirall/core';
import { ApiError } from '@/app/api/_lib/handler';
import { track, type TrackContext } from './track';

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Free-plan usage limits, enforced on the server.
 *
 *   contentGens  AI Studio generations (ideas, captions, scripts, bios), per calendar month (UTC)
 *   aiMessages   messages to the AI strategist, per rolling 24 hours
 *
 * Numbers come from public.subscription_plans (max_content_gens, max_ai_messages),
 * so they can be changed in Supabase without a deploy. -1 means unlimited.
 * Falls back to PLAN_LIMITS in packages/core if the table can't be read.
 *
 * The live hook score (/api/score) is deliberately not limited: it's a cheap
 * rules engine that runs as people type.
 */
export type LimitedResource = 'contentGens' | 'aiMessages';

const LABEL: Record<LimitedResource, { one: string; many: string; period: string }> = {
  contentGens: { one: 'AI generation', many: 'AI generations', period: 'this month' },
  aiMessages: { one: 'AI strategist message', many: 'AI strategist messages', period: 'today' },
};

type Limits = { contentGens: number; aiMessages: number };

let cache: { at: number; byTier: Record<string, Limits> } | null = null;

async function limitsFor(admin: Admin, tier: string): Promise<Limits> {
  if (!cache || Date.now() - cache.at > 5 * 60 * 1000) {
    const { data } = await admin.from('subscription_plans').select('tier, max_content_gens, max_ai_messages');
    const byTier: Record<string, Limits> = {};
    for (const r of data ?? []) {
      byTier[r.tier] = { contentGens: r.max_content_gens, aiMessages: r.max_ai_messages };
    }
    cache = { at: Date.now(), byTier };
  }
  const fromDb = cache.byTier[tier];
  if (fromDb && typeof fromDb.contentGens === 'number' && typeof fromDb.aiMessages === 'number') return fromDb;
  const fb = PLAN_LIMITS[(tier as PlanTier)] ?? PLAN_LIMITS.free;
  return { contentGens: fb.maxContentGens, aiMessages: fb.maxAiMessages };
}

function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
function nextMonthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

async function countUsage(admin: Admin, userId: string, resource: LimitedResource) {
  if (resource === 'contentGens') {
    const since = monthStart();
    const { count } = await admin
      .from('content_generations')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', since.toISOString());
    return { used: count ?? 0, resetsAt: nextMonthStart().toISOString() };
  }
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const { data, count } = await admin
    .from('chat_messages')
    .select('created_at', { count: 'exact' })
    .eq('user_id', userId)
    .eq('role', 'user')
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: true })
    .limit(1);
  // The window frees up 24h after the oldest message in it.
  const oldest = data?.[0]?.created_at;
  const resetsAt = oldest ? new Date(new Date(oldest).getTime() + 24 * 60 * 60 * 1000).toISOString() : new Date().toISOString();
  return { used: count ?? 0, resetsAt };
}

export type UsageInfo = {
  resource: LimitedResource;
  tier: string;
  limit: number; // -1 = unlimited
  used: number;
  remaining: number | null; // null = unlimited
  resetsAt: string;
};

async function userTier(admin: Admin, userId: string) {
  const { data } = await admin.from('users').select('subscription_tier, role').eq('id', userId).maybeSingle();
  return { tier: data?.subscription_tier ?? 'free', isStaff: data?.role === 'admin' || data?.role === 'support' };
}

export async function getUsage(admin: Admin, userId: string, resource: LimitedResource): Promise<UsageInfo> {
  const { tier, isStaff } = await userTier(admin, userId);
  const limits = await limitsFor(admin, tier);
  const limit = isStaff ? -1 : limits[resource];
  const { used, resetsAt } = await countUsage(admin, userId, resource);
  return { resource, tier, limit, used, remaining: limit < 0 ? null : Math.max(0, limit - used), resetsAt };
}

function whenText(resource: LimitedResource, resetsAt: string) {
  const d = new Date(resetsAt);
  if (resource === 'contentGens') {
    return `on ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
  }
  const hours = Math.max(1, Math.ceil((d.getTime() - Date.now()) / 3_600_000));
  return hours <= 1 ? 'within the hour' : `in about ${hours} hours`;
}

/**
 * Throws a 402 LIMIT_REACHED ApiError when the user is out. The web app turns it
 * into the upgrade prompt; the mobile app shows the message.
 * Call it before doing the expensive work.
 */
export async function assertWithinLimit(
  admin: Admin,
  userId: string,
  resource: LimitedResource,
  ctx: TrackContext = {},
): Promise<UsageInfo> {
  const usage = await getUsage(admin, userId, resource);
  if (usage.limit >= 0 && usage.used >= usage.limit) {
    const l = LABEL[resource];
    void track(userId, 'limit_reached', { resource, limit: usage.limit, tier: usage.tier }, ctx, admin);
    throw new ApiError(
      402,
      'LIMIT_REACHED',
      `You've used your ${usage.limit} free ${usage.limit === 1 ? l.one : l.many} ${l.period}. ` +
        `More unlock ${whenText(resource, usage.resetsAt)}, or upgrade to Creator for unlimited.`,
      usage,
    );
  }
  return usage;
}
