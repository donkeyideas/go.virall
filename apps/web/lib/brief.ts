import { aiChat, principlesPrompt, principleName, stripMarkdown } from '@govirall/core';
import { createAdminClient } from '@govirall/db/admin';
import { findOutliers, type Outlier } from './competitor-sync';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

/**
 * The Morning Brief: one short read a day built from the user's own numbers.
 * Same content feeds the web /brief page, the app's brief screen, the email
 * and the push notification, so all four always agree.
 */

export type BriefAccount = {
  id: string;
  platform: string;
  handle: string | null;
  followers: number | null;
  delta1d: number | null;
  delta7d: number | null;
  daysQuiet: number | null;
  topPost: {
    caption: string | null;
    imageUrl: string | null;
    likes: number;
    comments: number;
    postedAt: string | null;
    /** interactions vs the account's median post; null if fewer than 5 posts stored */
    multiple: number | null;
  } | null;
};

export type Brief = {
  date: string; // YYYY-MM-DD in the user's timezone
  name: string | null;
  headline: string;
  lines: string[];
  accounts: BriefAccount[];
  scheduledToday: { id: string; platform: string; hook: string | null; scheduledAt: string }[];
  idea: { title: string; hook: string; why: string; principle?: string | null; source: 'ai' | 'fallback' } | null;
  score: number | null;
  scoreDelta7d: number | null;
  /** A tracked account's post doing far better than their normal (last 4 days). */
  outlier?: Outlier | null;
};

export function dateIn(tz: string | null | undefined, at = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

function weekday(iso: string, tz: string | null): string {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/New_York', weekday: 'long' }).format(new Date(iso));
  } catch {
    return 'recently';
  }
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Follower count at or before `msAgo` from a newest-first list of snapshots. */
function countAt(snaps: { follower_count: number; captured_at: string }[], msAgo: number, now: number): number | null {
  const target = now - msAgo;
  for (const s of snaps) {
    const t = Date.parse(s.captured_at);
    if (t <= target + 3 * 3600_000) return s.follower_count; // 3h slack: syncs aren't on the dot
  }
  return null;
}

const FALLBACK_IDEAS: Record<string, { title: string; hook: string; why: string }[]> = {
  'grow-audience': [
    { title: 'The mistake post', hook: 'The biggest mistake I made when I started (and what I do now)', why: 'Lessons from your own mistakes get saved and shared more than tips.' },
    { title: 'Behind the scenes', hook: 'What it actually takes to make one of my posts', why: 'Process content builds trust with new followers who found you from one post.' },
  ],
  monetize: [
    { title: 'Show the result', hook: 'Here is exactly what happened when I tried this for 30 days', why: 'Results with numbers are what brands and buyers look for.' },
  ],
  'land-deals': [
    { title: 'Product in real use', hook: 'The one thing I use every single day and why', why: 'Honest use posts double as a pitch to brands in that category.' },
  ],
  'launch-product': [
    { title: 'Build in public', hook: "Day one of building something new. Here's the plan", why: 'Following the build turns viewers into early buyers.' },
  ],
  community: [
    { title: 'Ask them', hook: "I want your take on this. Be honest", why: 'Questions bring comments, and comments push the post further.' },
  ],
};

function fallbackIdea(mission: string | null, seed: number) {
  const list = FALLBACK_IDEAS[mission ?? ''] ?? FALLBACK_IDEAS['grow-audience'];
  return { ...list[seed % list.length], source: 'fallback' as const };
}

async function aiIdea(opts: { mission: string | null; niche: string | null; platform: string | null; handle?: string | null; topCaption: string | null; recentCaptions: string[]; totalPosts: number; daysQuiet: number | null }) {
  const prompt = `You are a social media strategist. Give ONE post idea for today for a creator.
Post it on: ${opts.handle ? `@${opts.handle.replace(/^@/, '')} ` : ''}(${opts.platform ?? 'instagram'})
Goal: ${opts.mission ?? 'grow audience'}
Niche: ${opts.niche ?? 'unknown (infer from captions)'}
Their best recent post caption: ${opts.topCaption ? JSON.stringify(opts.topCaption.slice(0, 300)) : 'none yet'}
Other recent captions (any of their accounts): ${JSON.stringify(opts.recentCaptions.map((c) => c.slice(0, 120)).slice(0, 8))}
Posts on their accounts in total: ${opts.totalPosts}
Days since their last post: ${opts.daysQuiet ?? 'unknown'}

Write "why" to the creator directly, in second person (you, your). Never mention captions, data, numbers of posts, or what you can or cannot see. Never say they are just starting unless total posts is 0. Infer the niche from the account name if there are no captions.

Build on what is already working for them. Be specific to their content, not generic.

${principlesPrompt('daily')}

Reply as JSON only: {"title": "3-5 words", "hook": "the first line of the post, under 90 characters", "why": "one sentence on why this fits them and why it should spread, under 160 characters", "principle": "the id of the one principle it leans on"}`;
  const res = await aiChat(prompt, { temperature: 0.8, maxTokens: 400, timeout: 20_000, jsonMode: true });
  if (!res?.text) return null;
  try {
    const m = res.text.match(/\{[\s\S]*\}/);
    const j = JSON.parse(m ? m[0] : res.text);
    if (typeof j.title === 'string' && typeof j.hook === 'string' && typeof j.why === 'string') {
      return {
        title: stripMarkdown(j.title).slice(0, 60),
        hook: stripMarkdown(j.hook).slice(0, 140),
        why: stripMarkdown(j.why).slice(0, 220),
        principle: principleName(typeof j.principle === 'string' ? j.principle : null),
        source: 'ai' as const,
      };
    }
  } catch {
    // fall through
  }
  return null;
}

export async function buildBrief(userId: string, admin: Admin = createAdminClient(), opts: { useAi?: boolean } = {}): Promise<Brief> {
  const now = Date.now();
  const { data: user } = await admin
    .from('users')
    .select('display_name, timezone, mission')
    .eq('id', userId)
    .maybeSingle();
  const tz: string | null = user?.timezone ?? null;
  const today = dateIn(tz);

  const { data: accts } = await admin
    .from('platform_accounts')
    .select('id, platform, platform_username, follower_count, post_count, last_synced_at')
    .eq('user_id', userId)
    .neq('sync_status', 'disconnected')
    .is('disconnected_at', null)
    .order('follower_count', { ascending: false, nullsFirst: false })
    .limit(5);

  const since8 = new Date(now - 8 * 86400_000).toISOString();
  const accounts: BriefAccount[] = [];
  let bestPost: { a: BriefAccount; caption: string | null } | null = null;
  const recentCaptions: string[] = [];

  for (const a of accts ?? []) {
    const [snapsRes, postsRes] = await Promise.all([
      admin.from('audience_snapshots').select('follower_count, captured_at').eq('platform_account_id', a.id).gte('captured_at', since8).order('captured_at', { ascending: false }),
      admin.from('platform_posts').select('caption, image_url, likes, comments, posted_at').eq('platform_account_id', a.id).order('posted_at', { ascending: false, nullsFirst: false }).limit(30),
    ]);
    const snaps = snapsRes.data ?? [];
    const latest = snaps[0]?.follower_count ?? a.follower_count ?? null;
    const at1 = countAt(snaps.slice(1), 86400_000, now);
    const at7 = countAt(snaps.slice(1), 7 * 86400_000, now);
    const posts: { caption: string | null; image_url: string | null; likes: number; comments: number; posted_at: string | null }[] = postsRes.error ? [] : postsRes.data ?? [];

    const lastPostedAt = posts.find((p) => p.posted_at)?.posted_at ?? null;
    const daysQuiet = lastPostedAt ? Math.floor((now - Date.parse(lastPostedAt)) / 86400_000) : null;

    const inter = (p: { likes: number; comments: number }) => (p.likes ?? 0) + (p.comments ?? 0);
    const med = median(posts.map(inter));
    const recent = posts.filter((p) => p.posted_at && now - Date.parse(p.posted_at) < 14 * 86400_000);
    const top = [...recent].sort((x, y) => inter(y) - inter(x))[0] ?? null;
    posts.slice(0, 3).forEach((p) => p.caption && recentCaptions.push(p.caption));

    const acc: BriefAccount = {
      id: a.id,
      platform: a.platform,
      handle: a.platform_username,
      followers: latest,
      delta1d: latest != null && at1 != null ? latest - at1 : null,
      delta7d: latest != null && at7 != null ? latest - at7 : null,
      daysQuiet,
      topPost: top
        ? {
            caption: top.caption,
            imageUrl: top.image_url,
            likes: top.likes,
            comments: top.comments,
            postedAt: top.posted_at,
            multiple: posts.length >= 5 && med > 0 ? Math.round((inter(top) / med) * 10) / 10 : null,
          }
        : null,
    };
    accounts.push(acc);
    if (acc.topPost && (!bestPost || (acc.topPost.multiple ?? 0) > (bestPost.a.topPost?.multiple ?? 0))) bestPost = { a: acc, caption: top?.caption ?? null };
  }

  // Scheduled for today (user's timezone). Go Virall doesn't auto-publish: these are reminders.
  const { data: sched } = await admin
    .from('posts')
    .select('id, platform, hook, scheduled_at')
    .eq('user_id', userId)
    .eq('status', 'scheduled')
    .gte('scheduled_at', new Date(now - 14 * 3600_000).toISOString())
    .lte('scheduled_at', new Date(now + 38 * 3600_000).toISOString())
    .order('scheduled_at', { ascending: true });
  const scheduledToday = (sched ?? [])
    .filter((p: { scheduled_at: string }) => dateIn(tz, new Date(p.scheduled_at)) === today)
    .map((p: { id: string; platform: string; hook: string | null; scheduled_at: string }) => ({ id: p.id, platform: p.platform, hook: p.hook, scheduledAt: p.scheduled_at }));

  // Account score now vs a week ago.
  const { data: scores } = await admin
    .from('smo_scores')
    .select('score, computed_at')
    .eq('user_id', userId)
    .gte('computed_at', new Date(now - 9 * 86400_000).toISOString())
    .order('computed_at', { ascending: false })
    .limit(40);
  const score = scores?.[0]?.score ?? null;
  const weekAgo = (scores ?? []).find((s: { computed_at: string }) => now - Date.parse(s.computed_at) >= 6 * 86400_000);
  const scoreDelta7d = score != null && weekAgo ? score - weekAgo.score : null;

  // Headline + lines, most interesting first. Only true statements from data we have.
  const lines: string[] = [];
  const primary = accounts[0] ?? null;
  const fmt = (n: number) => n.toLocaleString('en-US');
  const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));
  let headline = '';

  const tp = bestPost?.a.topPost;
  if (tp && tp.multiple != null && tp.multiple >= 1.5 && tp.postedAt) {
    headline = `Your ${weekday(tp.postedAt, tz)} post is doing ${tp.multiple}x your normal.`;
  }
  if (primary?.delta1d != null && primary.delta1d !== 0) {
    const l = `${signed(primary.delta1d)} followers since yesterday${primary.delta7d != null ? `, ${signed(primary.delta7d)} this week` : ''}.`;
    if (!headline) headline = l;
    else lines.push(l);
  } else if (primary?.delta7d != null && primary.delta7d !== 0) {
    lines.push(`${signed(primary.delta7d)} followers this week.`);
  }
  if (primary?.daysQuiet != null && primary.daysQuiet >= 4) {
    const l = `It's been ${primary.daysQuiet} days since your last post. Accounts that go quiet lose reach.`;
    if (!headline) headline = l;
    else lines.push(l);
  }
  if (scheduledToday.length) {
    lines.push(`You planned ${scheduledToday.length === 1 ? 'a post' : `${scheduledToday.length} posts`} for today.`);
  }
  if (score != null && scoreDelta7d != null && scoreDelta7d !== 0) {
    lines.push(`Account score ${score} (${signed(scoreDelta7d)} this week).`);
  }
  const outlier = (await findOutliers(userId, admin, { days: 4, minMultiple: 2.5, limit: 1 }).catch(() => []))[0] ?? null;
  if (outlier) lines.push(`@${outlier.handle} has a post doing ${outlier.multiple}x their normal. Worth a look.`);

  if (!headline) {
    headline = accounts.length ? "Here's your day." : 'Connect an account to get your daily numbers.';
  }

  let idea: Brief['idea'] = null;
  if (accounts.length) {
    if (opts.useAi !== false) {
      idea = await aiIdea({
        mission: user?.mission ?? null,
        niche: null,
        // Same account Today labels the idea with: the one with the most followers.
        platform: primary?.platform ?? bestPost?.a.platform ?? null,
        handle: primary?.handle ?? null,
        topCaption: bestPost?.caption ?? null,
        recentCaptions,
        totalPosts: (accts ?? []).reduce((s: number, a: { post_count?: number | null }) => s + (a.post_count ?? 0), 0),
        daysQuiet: accounts.reduce<number | null>((m, a) => (a.daysQuiet != null && (m == null || a.daysQuiet < m) ? a.daysQuiet : m), null),
      }).catch(() => null);
    }
    if (!idea) idea = fallbackIdea(user?.mission ?? null, Number(today.replace(/-/g, '')));
  }

  return { date: today, name: user?.display_name ?? null, headline, lines, accounts, scheduledToday, idea, score, scoreDelta7d, outlier };
}

/**
 * Today's brief for this user: the stored one if it was already built today,
 * otherwise built now and stored (so email, push, web and app show the same).
 */
export async function getOrBuildBrief(userId: string, admin: Admin = createAdminClient()): Promise<{ brief: Brief; id: string | null; stored: boolean }> {
  const { data: u } = await admin.from('users').select('timezone').eq('id', userId).maybeSingle();
  const today = dateIn(u?.timezone ?? null);
  const existing = await admin.from('briefs').select('id, content').eq('user_id', userId).eq('brief_date', today).maybeSingle();
  if (!existing.error && existing.data) return { brief: existing.data.content as Brief, id: existing.data.id, stored: true };

  const brief = await buildBrief(userId, admin);
  if (existing.error) return { brief, id: null, stored: false }; // 025 not run yet
  const { data: saved } = await admin
    .from('briefs')
    .upsert({ user_id: userId, brief_date: brief.date, content: brief }, { onConflict: 'user_id,brief_date' })
    .select('id')
    .single();
  return { brief, id: saved?.id ?? null, stored: !!saved };
}
