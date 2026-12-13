import type { ScrapedPost, ScrapedProfile } from '../social/scrape';
import { previewScore, type PreviewResult } from './score';

/**
 * Account score (stored in smo_scores), rebuilt on things a creator controls
 * this week (finding C4). Replaces factors that graded the Go Virall settings
 * form and counted account age as "growth".
 *
 *   engagement    30%  likes+comments per post vs typical for the account's size
 *   consistency   20%  posting rhythm over the last month
 *   content       15%  how recently they posted
 *   profile       10%  the social profile itself: bio, link, photo
 *   growth        15%  follower change over the last 30 days (snapshots)
 *   monetization  10%  deals, invoices, media kit (kept from the old formula)
 *
 * Each factor is 0-100. Missing data is neutral, never zero, and is reported.
 */

export type StoredPost = { likes: number; comments: number; posted_at: string | null; caption?: string | null; external_id?: string };

export type AccountScoreInput = {
  platform: string;
  followers: number;
  bio: string | null;
  avatarUrl: string | null;
  posts: StoredPost[];
  /** Follower counts over time, any order. */
  followerHistory: { at: string; followers: number }[];
  monetization: number;
  now?: number;
};

export type AccountScore = {
  score: number;
  factor_engagement: number;
  factor_consistency: number;
  factor_content: number;
  factor_profile: number;
  factor_growth: number;
  factor_monetization: number;
  growth30dPct: number | null;
  preview: PreviewResult;
  missing: string[];
};

const W = { engagement: 0.3, consistency: 0.2, content: 0.15, profile: 0.1, growth: 0.15, monetization: 0.1 };
const NEUTRAL = 40;

export function growthPct(history: { at: string; followers: number }[], days: number, now: number): number | null {
  const pts = history
    .map((h) => ({ t: Date.parse(h.at), f: h.followers }))
    .filter((p) => Number.isFinite(p.t) && p.f > 0)
    .sort((a, b) => a.t - b.t);
  if (pts.length < 2) return null;
  const latest = pts[pts.length - 1];
  const cutoff = now - days * 86_400_000;
  // Oldest point inside the window, or the closest one before it.
  const base = [...pts].reverse().find((p) => p.t <= cutoff) ?? pts[0];
  if (base === latest || latest.t - base.t < 3 * 86_400_000) return null; // need 3+ days of history
  return ((latest.f - base.f) / base.f) * 100;
}

export function computeAccountScore(input: AccountScoreInput): AccountScore {
  const now = input.now ?? Date.now();
  const recentPosts: ScrapedPost[] = input.posts
    .filter((p) => p.posted_at)
    .sort((a, b) => Date.parse(b.posted_at!) - Date.parse(a.posted_at!))
    .slice(0, 30)
    .map((p, i) => ({
      id: p.external_id ?? String(i),
      imageUrl: '',
      caption: p.caption ?? '',
      likesCount: p.likes,
      commentsCount: p.comments,
      timestamp: p.posted_at!,
      isVideo: false,
    }));

  const profile: ScrapedProfile = {
    handle: '',
    displayName: '',
    bio: input.bio ?? '',
    avatarUrl: input.avatarUrl ?? '',
    followersCount: input.followers,
    followingCount: 0,
    postsCount: 0,
    verified: false,
    recentPosts,
  };
  const preview = previewScore(profile, input.platform, now);
  const missing: string[] = [];

  const pct = (v: number | null, max: number) => (v === null ? null : Math.round((v / max) * 100));
  let engagement = pct(preview.parts.engagement, 40);
  let consistency = pct(preview.parts.rhythm, 25);
  let content = pct(preview.parts.recency, 15);
  const profilePts = pct(preview.parts.profile, 20) ?? 0;
  if (engagement === null) { engagement = NEUTRAL; missing.push('posts'); }
  if (consistency === null) consistency = NEUTRAL;
  if (content === null) content = NEUTRAL;

  const g = growthPct(input.followerHistory, 30, now);
  let growth: number;
  if (g === null) {
    growth = NEUTRAL;
    missing.push('follower history');
  } else {
    // +5% in 30 days = 100, flat = 40, -3% or worse = 0.
    growth = Math.round(Math.max(0, Math.min(100, 40 + g * 12)));
  }

  const monetization = Math.max(0, Math.min(100, Math.round(input.monetization)));
  const score = Math.round(
    engagement * W.engagement + consistency * W.consistency + content * W.content +
      profilePts * W.profile + growth * W.growth + monetization * W.monetization,
  );

  return {
    score: Math.max(0, Math.min(100, score)),
    factor_engagement: engagement,
    factor_consistency: consistency,
    factor_content: content,
    factor_profile: profilePts,
    factor_growth: growth,
    factor_monetization: monetization,
    growth30dPct: g === null ? null : Math.round(g * 10) / 10,
    preview,
    missing,
  };
}
