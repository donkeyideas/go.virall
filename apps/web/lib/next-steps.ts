/**
 * One action per part of the SMO score, biggest possible gain first.
 * "Up to +N points" is the most that factor can add: (100 - value) x its weight
 * in packages/core/src/smo/compute.ts. Nothing here promises more than that.
 */
export type ScoreFactors = {
  profile: number;
  content: number;
  consistency: number;
  engagement: number;
  growth: number;
  monetization: number;
};

const WEIGHTS: ScoreFactors = { profile: 0.15, content: 0.2, consistency: 0.2, engagement: 0.2, growth: 0.1, monetization: 0.15 };
const LABELS: Record<keyof ScoreFactors, string> = {
  profile: 'Profile',
  content: 'Content',
  consistency: 'Consistency',
  engagement: 'Engagement',
  growth: 'Growth',
  monetization: 'Monetization',
};

export type NextStep = { factor: keyof ScoreFactors; label: string; value: number; text: string; href: string; cta: string; upTo: number };

export function nextSteps(f: ScoreFactors, ctx: { bigHandle?: string | null; postsLast7?: number } = {}): NextStep[] {
  const on = ctx.bigHandle ? ` on @${ctx.bigHandle.replace(/^@/, '')}` : '';
  const posted = ctx.postsLast7 ?? null;
  const text: Record<keyof ScoreFactors, [string, string, string]> = {
    engagement: [`Ask a question in your next post${on} and reply to everyone who answers. Replies are what get a post shown to new people.`, '/create?mode=caption', 'Write a question post'],
    consistency: [
      posted != null && posted >= 3
        ? `Keep it to 3 posts a week, at steady times${on ? `, starting${on}, where most of your followers are` : ''}. Gaps of a week or more are what drag this down.`
        : `Post 3 times this week${on}.${posted != null ? ` You posted ${posted} time${posted === 1 ? '' : 's'} in the last 7 days.` : ''}`,
      '/create?mode=schedule',
      'Plan this week',
    ],
    content: ['Put the point in the first line, and move links to the first reply instead of the post.', '/create?mode=caption', 'Rewrite a post'],
    profile: ['Give every connected account a one-line bio, a photo and a link.', '/create?mode=bio', 'Write a bio'],
    growth: ['Reply to comments in the first hour after you post. It brings people back to your profile.', '/growth?tab=audience', 'See your audience'],
    monetization: ['Fill in your media kit so brands can see your stats and rates on one link.', '/money?tab=media-kit', 'Open media kit'],
  };
  return (Object.keys(WEIGHTS) as (keyof ScoreFactors)[])
    .map((k) => ({
      factor: k,
      label: LABELS[k],
      value: Math.round(f[k] ?? 0),
      text: text[k][0],
      href: text[k][1],
      cta: text[k][2],
      upTo: Math.round((100 - (f[k] ?? 0)) * WEIGHTS[k]),
    }))
    .filter((s) => s.upTo >= 1)
    .sort((a, b) => b.upTo - a.upTo);
}

export function scoreLine(score: number) {
  if (score >= 80) return 'Strong. You are set up to grow.';
  if (score >= 60) return 'Good. A few fixes will move it.';
  if (score >= 40) return 'Room to grow. Start with the step below.';
  return 'Early days. Most new accounts start between 10 and 30.';
}
