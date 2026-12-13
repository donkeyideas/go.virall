import type { ScrapedProfile, ScrapedPost } from '../social/scrape';

/**
 * Account preview score: what a stranger can learn from a public profile in
 * ten seconds. Used by the homepage score box and the onboarding reveal.
 *
 * Only uses what the scraper actually returns. Every issue cites the person's
 * own numbers, and nothing is a fixed placeholder.
 *
 *   engagement  40  likes+comments per post vs typical for the account's size
 *   rhythm      25  posts in the last 30 days and how evenly they're spread
 *   recency     15  days since the last post
 *   profile     20  bio, a call to action or link in the bio, a profile photo
 *
 * If the platform gives us no posts, engagement/rhythm/recency are marked
 * unknown and the score is scaled from the profile alone (confidence 'low').
 */

export type PreviewIssue = {
  key: 'engagement' | 'rhythm' | 'recency' | 'profile' | 'posts_hidden';
  title: string;
  detail: string;
  /** Points this issue costs. Used for ordering. */
  cost: number;
};

export type PreviewResult = {
  score: number;
  confidence: 'high' | 'low';
  parts: { engagement: number | null; rhythm: number | null; recency: number | null; profile: number };
  stats: {
    followers: number;
    engagementRate: number | null;
    typicalRate: number;
    postsLast30d: number | null;
    daysSinceLastPost: number | null;
    bestPostMultiple: number | null;
  };
  issues: PreviewIssue[];
  strength: string | null;
};

const DAY = 86_400_000;

/** Typical engagement rate (%) by account size. Rough industry medians across IG/TikTok. */
export function typicalEngagementRate(followers: number, platform: string): number {
  const tiktok = platform === 'tiktok';
  if (followers < 10_000) return tiktok ? 8 : 4;
  if (followers < 100_000) return tiktok ? 6 : 2.5;
  if (followers < 1_000_000) return tiktok ? 4 : 1.5;
  return tiktok ? 3 : 1;
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function median(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(Math.round(n));
}

function validTimes(posts: ScrapedPost[], now: number): number[] {
  return posts
    .map((p) => Date.parse(p.timestamp))
    .filter((t) => Number.isFinite(t) && t <= now + DAY && t > now - 3 * 365 * DAY)
    .sort((a, b) => b - a);
}

const CTA = /(https?:\/\/|www\.|\.com\b|\.co\b|link\s*(in|below)|linktr|beacons|stan\.store|dm\s|email|@\w+\.\w+|shop|book|👇|⬇)/i;

export function previewScore(profile: ScrapedProfile, platform: string, now = Date.now()): PreviewResult {
  const followers = Math.max(0, profile.followersCount || 0);
  const posts = profile.recentPosts ?? [];
  const times = validTimes(posts, now);
  const hasPosts = posts.length > 0 && times.length > 0;
  const typical = typicalEngagementRate(followers, platform);
  const issues: PreviewIssue[] = [];

  // ── profile (20)
  const bio = (profile.bio || '').trim();
  const hasBio = bio.length >= 20;
  const hasCta = CTA.test(bio);
  const hasAvatar = !!profile.avatarUrl;
  const profilePts = (hasBio ? 8 : bio ? 4 : 0) + (hasCta ? 7 : 0) + (hasAvatar ? 5 : 0);
  if (profilePts < 20) {
    const missing = [!hasBio && (bio ? 'a fuller bio' : 'a bio'), !hasCta && 'a link or a clear next step', !hasAvatar && 'a profile photo']
      .filter(Boolean)
      .join(', ');
    issues.push({
      key: 'profile',
      title: 'Your profile doesn’t tell visitors what to do next.',
      detail: `Missing: ${missing}. Your bio is the only ad you never pay for.`,
      cost: 20 - profilePts,
    });
  }

  if (!hasPosts) {
    issues.push({
      key: 'posts_hidden',
      title: 'We could only see your profile, not your posts.',
      detail: 'Connect the account to get engagement, posting rhythm and your best post.',
      cost: 0,
    });
    const score = Math.round((profilePts / 20) * 60); // profile-only score caps at 60
    return {
      score,
      confidence: 'low',
      parts: { engagement: null, rhythm: null, recency: null, profile: profilePts },
      stats: { followers, engagementRate: null, typicalRate: typical, postsLast30d: null, daysSinceLastPost: null, bestPostMultiple: null },
      issues: issues.sort((a, b) => b.cost - a.cost),
      strength: null,
    };
  }

  // ── engagement (40)
  const inter = posts.map((p) => (p.likesCount || 0) + (p.commentsCount || 0));
  const avgInter = inter.reduce((a, b) => a + b, 0) / inter.length;
  const er = followers > 0 ? (avgInter / followers) * 100 : null;
  const ratio = er !== null ? er / typical : 0;
  const engagementPts = Math.round((clamp(ratio, 0, 1.5) / 1.5) * 40);
  if (er !== null && ratio < 1) {
    issues.push({
      key: 'engagement',
      title: `Your posts get ${er.toFixed(1)}% engagement. Accounts your size average ${typical}%.`,
      detail: `That's about ${fmt(avgInter)} likes and comments per post on ${fmt(followers)} followers. The first line of each post is usually where this is won or lost.`,
      cost: 40 - engagementPts,
    });
  }

  // ── rhythm (25)
  // The scraper only returns the latest ~12 posts. If all of them fall inside the
  // last 30 days, the real count is higher: estimate it from their time span.
  const seen30 = times.filter((t) => t >= now - 30 * DAY).length;
  const oldest = times[times.length - 1];
  let n30 = seen30;
  if (seen30 === times.length && times.length >= 3 && oldest > now - 30 * DAY) {
    const spanDays = Math.max(1, (now - oldest) / DAY);
    n30 = Math.round((times.length / spanDays) * 30);
  }
  let rhythmPts = Math.round(clamp(n30 / 12, 0, 1) * 18); // 12+ posts a month is full marks for volume
  const gaps: number[] = [];
  for (let i = 0; i < times.length - 1; i++) gaps.push((times[i] - times[i + 1]) / DAY);
  const medGap = median(gaps);
  const maxGap = gaps.length ? Math.max(...gaps) : 0;
  const bursty = gaps.length >= 3 && maxGap >= 7 && maxGap >= 3 * Math.max(medGap, 0.5);
  rhythmPts += bursty ? 0 : 7;
  if (rhythmPts < 25) {
    const title = bursty
      ? `You post in bursts: a gap of ${Math.round(maxGap)} days between posts, when you usually post every ${Math.max(1, Math.round(medGap))}.`
      : `${n30} post${n30 === 1 ? '' : 's'} in the last 30 days.`;
    issues.push({
      key: 'rhythm',
      title,
      detail: bursty
        ? 'Steady beats heavy. The algorithm rewards accounts it can predict.'
        : 'Two or three posts a week is where most growing accounts sit.',
      cost: 25 - rhythmPts,
    });
  }

  // ── recency (15)
  const daysSince = Math.floor((now - times[0]) / DAY);
  const recencyPts = daysSince <= 3 ? 15 : daysSince <= 7 ? 11 : daysSince <= 14 ? 6 : daysSince <= 30 ? 2 : 0;
  if (recencyPts < 15) {
    issues.push({
      key: 'recency',
      title: `Your last post was ${daysSince} day${daysSince === 1 ? '' : 's'} ago.`,
      detail: 'Reach drops the longer an account goes quiet. One post this week resets it.',
      cost: 15 - recencyPts,
    });
  }

  // ── strength: best post vs normal
  const medInter = median(inter);
  const best = Math.max(...inter);
  const bestMultiple = medInter > 0 ? Math.round((best / medInter) * 10) / 10 : null;
  const strength =
    bestMultiple && bestMultiple >= 2
      ? `One recent post did ${bestMultiple}x your normal. That's the format to repeat.`
      : er !== null && ratio >= 1
        ? `Your engagement is above average for your size (${er.toFixed(1)}% vs ${typical}%).`
        : null;

  const score = clamp(engagementPts + rhythmPts + recencyPts + profilePts, 0, 100);
  return {
    score,
    confidence: posts.length >= 6 ? 'high' : 'low',
    parts: { engagement: engagementPts, rhythm: rhythmPts, recency: recencyPts, profile: profilePts },
    stats: {
      followers,
      engagementRate: er === null ? null : Math.round(er * 100) / 100,
      typicalRate: typical,
      postsLast30d: n30,
      daysSinceLastPost: daysSince,
      bestPostMultiple: bestMultiple,
    },
    issues: issues.sort((a, b) => b.cost - a.cost),
    strength,
  };
}
