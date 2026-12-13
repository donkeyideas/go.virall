import { NextRequest } from 'next/server';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { createAdminClient } from '@govirall/db/admin';
import { extractHandle, previewScore, type PreviewResult } from '@govirall/core';
import { ApiError, handlePublicRoute } from '@/app/api/_lib/handler';
import { scrapeWithRetry } from '@/lib/scrape-with-retry';

export const maxDuration = 30;

/**
 * POST /api/public/handle-score  { platform, handle }
 *
 * The homepage score box. No login. Reads the public profile, returns a 0-100
 * preview score, the biggest issue in full and how many more are waiting.
 * Cached per handle for 6 hours; 12 requests per IP per hour.
 */
const Input = z.object({
  platform: z.enum(['instagram', 'tiktok', 'youtube', 'x', 'linkedin', 'facebook', 'twitch']),
  handle: z.string().min(1).max(120),
});

const CACHE_HOURS = 6;
const PER_IP_PER_HOUR = 12;

type Preview = {
  platform: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  followers: number;
  score: number;
  confidence: PreviewResult['confidence'];
  topIssue: { title: string; detail: string } | null;
  lockedIssues: number;
  strength: string | null;
};

function ipHash(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
  return createHash('sha256').update(`gv-preview:${ip}`).digest('hex').slice(0, 32);
}

export const POST = handlePublicRoute(async (req) => {
  let body: z.infer<typeof Input>;
  try {
    body = Input.parse(await req.json());
  } catch {
    throw ApiError.badRequest('Pick a platform and type a handle.');
  }

  const handle = extractHandle(body.handle, body.platform).toLowerCase().slice(0, 80);
  if (!handle || !/^[a-z0-9._-]+$/i.test(handle)) {
    throw ApiError.badRequest('That doesn’t look like a handle. Try just the username, like @yourname.');
  }

  const admin = createAdminClient();
  const ip = ipHash(req);
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();

  const { count: recent } = await admin
    .from('handle_previews')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ip)
    .gte('created_at', hourAgo);
  if ((recent ?? 0) >= PER_IP_PER_HOUR) {
    throw ApiError.tooManyRequests('That’s a lot of handles. Try again in an hour, or create a free account.');
  }

  // Cache: same handle scored recently.
  const { data: cached } = await admin
    .from('handle_previews')
    .select('result')
    .eq('platform', body.platform)
    .eq('handle', handle)
    .eq('ok', true)
    .gte('created_at', new Date(Date.now() - CACHE_HOURS * 3600_000).toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (cached?.result) {
    await admin.from('handle_previews').insert({ platform: body.platform, handle, ip_hash: ip, ok: true, result: cached.result });
    return cached.result as Preview;
  }

  const profile = await scrapeWithRetry(body.platform, handle, 22_000);
  if (!profile) {
    await admin.from('handle_previews').insert({ platform: body.platform, handle, ip_hash: ip, ok: false });
    throw ApiError.notFound(
      `We couldn’t read @${handle} on ${body.platform} right now. Check the spelling, make sure the account is public, or try again in a minute.`,
    );
  }

  const r = previewScore(profile, body.platform);
  const preview: Preview = {
    platform: body.platform,
    handle: profile.handle || handle,
    displayName: profile.displayName || handle,
    avatarUrl: profile.avatarUrl || null,
    followers: profile.followersCount ?? 0,
    score: r.score,
    confidence: r.confidence,
    topIssue: r.issues[0] ? { title: r.issues[0].title, detail: r.issues[0].detail } : null,
    lockedIssues: Math.max(0, r.issues.length - 1),
    strength: r.strength,
  };

  await admin.from('handle_previews').insert({ platform: body.platform, handle, ip_hash: ip, ok: true, result: preview });
  return preview;
});
