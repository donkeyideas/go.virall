import { z } from 'zod';
import { checkHook, computeViralScore, generateContentAI, PLATFORM_WEIGHTS, type Platform, type ScoreFactor } from '@govirall/core';
import { ApiError, handlePublicRoute } from '@/app/api/_lib/handler';
import { toolIp, spendToolRun } from '@/lib/tool-limit';

export const maxDuration = 60;

/**
 * POST /api/public/tools  — the free tools on /tools. No login.
 *   { tool: 'hook-check', platform, hook, caption? }     3 a day
 *   { tool: 'viral-score', platform, format, hook, caption? }  30 a day (no AI)
 *   { tool: 'ideas', platform, topic }                   3 a day
 *   { tool: 'captions', platform, topic }                3 a day
 */
const platform = z.enum(['instagram', 'tiktok', 'youtube', 'x', 'linkedin', 'facebook']);
const Input = z.discriminatedUnion('tool', [
  z.object({ tool: z.literal('hook-check'), platform, hook: z.string().trim().min(3).max(300), caption: z.string().max(1500).optional() }),
  z.object({ tool: z.literal('viral-score'), platform, format: z.string().max(30).default('reel'), hook: z.string().trim().min(3).max(300), caption: z.string().max(2200).optional() }),
  z.object({ tool: z.literal('ideas'), platform, topic: z.string().trim().min(2).max(160) }),
  z.object({ tool: z.literal('captions'), platform, topic: z.string().trim().min(2).max(300) }),
]);

const LIMITS = { 'hook-check': 3, 'viral-score': 30, ideas: 3, captions: 3 } as const;

const OVER = 'That was today’s free runs on this tool. Make a free account to keep going, it takes 30 seconds.';
const BUSY = 'The free tools are very busy today. Make a free account to use it now, or come back tomorrow.';

export const POST = handlePublicRoute(async (req) => {
  let body: z.infer<typeof Input>;
  try {
    body = Input.parse(await req.json());
  } catch {
    throw ApiError.badRequest('Fill in the box first, then try again.');
  }

  const ai = body.tool !== 'viral-score';
  const left = await spendToolRun(toolIp(req), body.tool, LIMITS[body.tool], ai);
  if (left === -1) throw ApiError.tooManyRequests(OVER);
  if (left === -2) throw ApiError.tooManyRequests(BUSY);

  if (body.tool === 'hook-check') {
    const r = await checkHook({ platform: body.platform, hook: body.hook, caption: body.caption ?? '' });
    if (!r) throw new ApiError(503, 'AI_BUSY', 'The hook check is busy. Try again in a minute.');
    return { left, result: r };
  }

  if (body.tool === 'viral-score') {
    const caption = body.caption ?? '';
    const hashtags = caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
    const r = computeViralScore({
      platform: body.platform as Platform,
      format: body.format,
      hook: body.hook,
      caption,
      hashtags,
    });
    // Timing needs a planned post time and a real account, so the free score
    // leaves it out and scores only what the draft itself shows.
    const signals = r.signals.filter((s) => s.key !== 'timing');
    const w = PLATFORM_WEIGHTS[body.platform as Platform];
    const total = signals.reduce((t, s) => t + (w[s.key as ScoreFactor] ?? 0), 0) || 1;
    const score = Math.round(signals.reduce((t, s) => t + s.value * (w[s.key as ScoreFactor] ?? 0), 0) / total);
    const improvements = r.improvements.filter((i) => i.label !== 'Timing').slice(0, 3);
    return { left, result: { score, signals, improvements } };
  }

  const type = body.tool === 'ideas' ? 'post_ideas' : 'captions';
  try {
    const out = await generateContentAI({
      platform: body.platform,
      contentType: type,
      topic: body.topic,
      tone: 'casual',
      count: body.tool === 'ideas' ? 3 : 2,
    });
    const key = body.tool === 'ideas' ? 'ideas' : 'captions';
    const items = Array.isArray(out.data[key]) ? (out.data[key] as unknown[]) : [];
    if (!items.length) throw new Error('empty');
    return { left, result: items };
  } catch {
    throw new ApiError(503, 'AI_BUSY', 'The writer is busy. Try again in a minute.');
  }
});
