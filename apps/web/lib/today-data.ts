import type { createAdminClient } from '@govirall/db/admin';
import { getOrBuildBrief, dateIn } from '@/lib/brief';
import { loadActivity, dailyFollowerTotals } from '@/lib/activity';
import { nextSteps, scoreLine } from '@/lib/next-steps';

type Admin = ReturnType<typeof createAdminClient>;

export type TodayData = {
  name: string;
  dateLabel: string;
  hour: number;
  accounts: { id: string; platform: string; handle: string | null; followers: number }[];
  selectedId: string | null;
  lastSync: string | null;
  chat: { role: 'ai' | 'user'; text: string }[];
  idea: { hook: string; why: string; target: string | null; principle?: string | null } | null;
  followers: { current: number; spark: number[]; delta7: number | null; since: { date: string; count: number } | null } | null;
  posts: { id: string; caption: string; handle: string | null; platform: string; at: string; likes: number; comments: number }[];
  week: { key: string; label: string; count: number; where: string | null }[];
  score: { value: number; line: string; delta7: number | null; step: { label: string; value: number; text: string; href: string; cta: string; upTo: number } | null } | null;
  why: { big: string; small: string }[];
  engagement: { reactions: number; posts: number } | null;
};

/**
 * Everything the Today screen shows, for the website and the app alike.
 * account narrows everything except the idea to one connected account.
 */
export async function buildTodayData(admin: Admin, userId: string, account?: string | null): Promise<TodayData> {
  const [profileRes, accountsRes, smoRes, chatRes] = await Promise.all([
    admin.from('users').select('display_name, timezone').eq('id', userId).single(),
    admin.from('platform_accounts_safe').select('id, platform, platform_username, follower_count, sync_status, last_synced_at').eq('user_id', userId),
    admin.from('smo_scores').select('score, platform_account_id, factor_profile, factor_content, factor_consistency, factor_engagement, factor_growth, factor_monetization, computed_at').eq('user_id', userId).order('computed_at', { ascending: false }).limit(1).maybeSingle(),
    admin.from('chat_messages').select('role, content').eq('user_id', userId).gte('created_at', new Date(Date.now() - 24 * 3600_000).toISOString()).order('created_at', { ascending: true }).limit(50),
  ]);

  const tz = profileRes.data?.timezone ?? null;
  const name = profileRes.data?.display_name ?? 'there';
  type Acct = { id: string; platform: string; platform_username: string | null; follower_count: number | null; sync_status: string; last_synced_at: string | null };
  const accounts = ((accountsRes.data ?? []) as Acct[])
    .filter((a) => a.sync_status === 'healthy')
    .sort((a, b) => (b.follower_count ?? 0) - (a.follower_count ?? 0));
  const selected = account ? accounts.find((a) => a.id === account) ?? null : null;
  const scope = selected ? [selected] : accounts;
  const scopeIds = new Set(scope.map((a) => a.id));

  const base: Omit<TodayData, 'idea' | 'followers' | 'posts' | 'week' | 'score' | 'why' | 'engagement'> = {
    name,
    dateLabel: new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()),
    hour: Number(new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date())),
    accounts: accounts.map((a) => ({ id: a.id, platform: a.platform, handle: a.platform_username, followers: a.follower_count ?? 0 })),
    selectedId: selected?.id ?? null,
    lastSync: accounts.map((a) => a.last_synced_at).filter(Boolean).sort().pop() ?? null,
    chat: (chatRes.data ?? []).map((m: { role: string; content: string }) => ({ role: m.role === 'user' ? ('user' as const) : ('ai' as const), text: m.content })),
  };

  if (accounts.length === 0) {
    return { ...base, idea: null, followers: null, posts: [], week: [], score: null, why: [], engagement: null };
  }

  const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [{ brief }, activity, snapsRes] = await Promise.all([
    getOrBuildBrief(userId, admin),
    loadActivity(admin, userId, { limit: 120 }),
    admin.from('audience_snapshots').select('platform_account_id, follower_count, captured_at').eq('user_id', userId).gte('captured_at', since30).order('captured_at', { ascending: false }).limit(3000),
  ]);

  // Followers: per-day totals for the accounts in view.
  const days = dailyFollowerTotals(snapsRes.data ?? [], scopeIds);
  const current = scope.reduce((s, a) => s + (a.follower_count ?? 0), 0);
  const weekAgoDay = days.filter((d) => Date.parse(d.date) <= Date.now() - 6.5 * 86400_000).pop() ?? null;
  const firstDay = days[0] ?? null;
  const followers = {
    current,
    spark: days.map((d) => d.followers),
    delta7: weekAgoDay ? current - weekAgoDay.followers : null,
    since: firstDay && firstDay !== weekAgoDay ? { date: firstDay.date, count: firstDay.followers } : null,
  };

  // Posts in the last 7 days, in view.
  const handleOf = new Map(accounts.map((a) => [a.id, a.platform_username]));
  const inScope = selected ? activity.filter((p) => p.accountId === selected.id) : activity;
  const recent = inScope.filter((p) => Date.now() - Date.parse(p.published_at) < 7 * 86400_000);
  const posts = recent.slice(0, 5).map((p) => ({
    id: p.id,
    caption: (p.caption ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Untitled post',
    handle: p.accountId ? handleOf.get(p.accountId) ?? null : null,
    platform: p.platform,
    at: p.published_at,
    likes: p.likes,
    comments: p.comments,
  }));
  const reactions = recent.reduce((s, p) => s + p.likes + p.comments, 0);
  const withLinks = recent.filter((p) => /https?:\/\/|link in bio/i.test(p.caption ?? '')).length;

  // This week, by the user's calendar day.
  const todayKey = dateIn(tz);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400_000);
    const key = dateIn(tz, d);
    const dayPosts = inScope.filter((p) => dateIn(tz, new Date(p.published_at)) === key);
    return {
      key,
      label: key === todayKey ? 'Today' : new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/New_York', weekday: 'short' }).format(d),
      count: dayPosts.length,
      where: dayPosts[0]?.accountId ? handleOf.get(dayPosts[0].accountId) ?? null : null,
    };
  });

  // Score and the fastest way to raise it.
  const smo = smoRes.data;
  const big = accounts[0];
  const steps = smo
    ? nextSteps(
        { profile: smo.factor_profile ?? 0, content: smo.factor_content ?? 0, consistency: smo.factor_consistency ?? 0, engagement: smo.factor_engagement ?? 0, growth: smo.factor_growth ?? 0, monetization: smo.factor_monetization ?? 0 },
        { bigHandle: big?.platform_username, postsLast7: recent.length },
      )
        // Without readable posts for the scored account these are neutral placeholders, so no advice on them.
        .filter((st) => !['content', 'consistency', 'engagement'].includes(st.factor) || activity.some((p) => !smo.platform_account_id || p.accountId === smo.platform_account_id))
    : [];
  const score = smo
    ? { value: Math.round(smo.score), line: scoreLine(smo.score), delta7: brief.scoreDelta7d, step: steps[0] ?? null }
    : null;

  // Why this idea: only facts we have.
  const why: { big: string; small: string }[] = [];
  const total = accounts.reduce((s, a) => s + (a.follower_count ?? 0), 0);
  if (big && accounts.length > 1 && total > 0) {
    why.push({ big: `${Math.round(((big.follower_count ?? 0) / total) * 100)}%`, small: `of your followers are on @${big.platform_username}` });
  } else if (big) {
    why.push({ big: (big.follower_count ?? 0).toLocaleString('en-US'), small: `followers on @${big.platform_username}` });
  }
  why.push(
    recent.length
      ? { big: `${recent.length} post${recent.length === 1 ? '' : 's'}`, small: `this week, ${reactions.toLocaleString('en-US')} likes and replies in total${withLinks ? `. ${withLinks} had a link` : ''}` }
      : { big: '0 posts', small: 'in the last 7 days. Posting today restarts your rhythm' },
  );
  const best = brief.accounts.map((a) => a.topPost).filter((t) => t?.multiple && t.multiple >= 1.5).sort((a, b) => (b!.multiple ?? 0) - (a!.multiple ?? 0))[0];
  if (best?.multiple) why.push({ big: `${best.multiple}x`, small: 'your usual on your best recent post' });

  const ideaAcct = brief.accounts[0];
  const idea = brief.idea
    ? { hook: brief.idea.hook, why: brief.idea.why, principle: brief.idea.principle ?? null, target: ideaAcct?.handle ? `@${ideaAcct.handle.replace(/^@/, '')}` : null }
    : null;

  return {
    ...base,
    idea,
    followers,
    posts,
    week,
    score,
    why,
    engagement: recent.length ? { reactions, posts: recent.length } : null,
  };
}
