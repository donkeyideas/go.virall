import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, Pressable, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useEditorialTokens as useTokens } from '@/lib/theme';
import { api } from '@/lib/api';
import { useTabBarScroll, TAB_BAR_SPACE } from '@/lib/tabbar';
import { useAccountSheet } from '@/lib/account-sheet';
import { IconChevronDown, IconCheck } from '@/components/icons/Icons';
import { goodMoment } from '@/lib/review';

/**
 * Today (Dec 2026 redesign). Same data as govirall.com/today, from /api/today:
 * one idea to post, the score with the fastest way to raise it, followers,
 * this week's posts and where the followers are.
 */
type TodayData = {
  name: string;
  dateLabel: string;
  hour: number;
  accounts: { id: string; platform: string; handle: string | null; followers: number }[];
  selectedId: string | null;
  idea: { hook: string; why: string; target: string | null; principle?: string | null } | null;
  followers: { current: number; spark: number[]; delta7: number | null; since: { date: string; count: number } | null } | null;
  posts: { id: string; caption: string; handle: string | null; platform: string; at: string; likes: number; comments: number }[];
  week: { key: string; label: string; count: number; where: string | null }[];
  score: { value: number; line: string; delta7: number | null; step: { label: string; value: number; text: string; href: string; cta: string; upTo: number } | null } | null;
  why: { big: string; small: string }[];
};

const LIME = '#c8ff3d';
const BLACK = '#0b0b0b';
const CREAM = '#f4ecde';
const PLATFORM: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', x: 'X', facebook: 'Facebook', twitch: 'Twitch' };

function signed(n: number) {
  return `${n > 0 ? '+' : ''}${n.toLocaleString('en-US')}`;
}
function ago(iso: string) {
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short' });
}
function shortDate(d: string) {
  return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
/** Web links from the score step, mapped to app screens. */
function openStep(href: string) {
  if (href.startsWith('/create')) {
    const mode = new URLSearchParams(href.split('?')[1] ?? '').get('mode');
    const to = mode === 'bio' ? '/(drawer)/bio' : mode === 'schedule' ? '/(drawer)/compose' : '/(drawer)/captions';
    router.push(to as never);
  } else if (href.startsWith('/money')) router.push('/(drawer)/revenue' as never);
  else router.push('/(drawer)/growth' as never);
}

export default function TodayScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const scroll = useTabBarScroll();
  const sheet = useAccountSheet();
  const [data, setData] = useState<TodayData | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [picker, setPicker] = useState(false);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [ideaMsg, setIdeaMsg] = useState('');

  const load = useCallback(async (acct: string | null) => {
    try {
      setError(null);
      const res = await api.get<TodayData>(`/today${acct ? `?account=${acct}` : ''}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load today');
    }
  }, []);

  useEffect(() => { load(account); }, [account, load]);

  const card = { backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.ink, borderRadius: 18, padding: 16, marginBottom: 12 } as const;
  const h4 = { fontFamily: t.fontDisplayBold, fontSize: 18, color: t.ink } as const;
  const meta = { fontFamily: t.fontBody, fontSize: 12.5, color: t.muted, marginTop: 2, marginBottom: 10 } as const;
  const big = { fontFamily: t.fontDisplayBold, fontSize: 38, color: t.ink, letterSpacing: -0.5 } as const;
  const fix = { backgroundColor: t.surfaceAlt, borderRadius: 12, padding: 12, marginTop: 10 } as const;

  if (!data) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg, padding: 24 }}>
        {error ? (
          <>
            <Text style={{ fontFamily: t.fontBody, color: t.muted, textAlign: 'center', marginBottom: 12 }}>{error}</Text>
            <Pressable onPress={() => load(account)} style={{ borderWidth: 1.5, borderColor: t.ink, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 }}>
              <Text style={{ fontFamily: t.fontBodySemibold, color: t.ink }}>Try again</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color={t.ink} />
        )}
      </View>
    );
  }

  const greeting = data.hour < 12 ? 'Morning' : data.hour < 17 ? 'Afternoon' : 'Evening';
  const firstName = data.name.split(' ')[0];
  const initial = (data.name.trim()[0] ?? '?').toUpperCase();
  const total = data.accounts.reduce((s, a) => s + a.followers, 0);
  const selected = data.accounts.find((a) => a.id === data.selectedId) ?? null;
  const f = data.followers;
  const postsThisWeek = data.week.reduce((s, d) => s + d.count, 0);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        {...scroll}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={t.ink} onRefresh={async () => { setRefreshing(true); await load(account); setRefreshing(false); }} />}
      >
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontFamily: t.fontBody, fontSize: 13, color: t.muted }}>{data.dateLabel}</Text>
            <Text style={{ fontFamily: t.fontDisplayItalic, fontSize: 32, color: t.ink, letterSpacing: -0.5 }}>
              {data.accounts.length ? `${greeting}, ` : 'Welcome, '}
              <Text style={{ fontFamily: t.fontDisplayBold }}>{firstName}.</Text>
            </Text>
          </View>
          <Pressable onPress={sheet.open} accessibilityLabel="Settings and appearance" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: BLACK, borderWidth: 1.5, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 16, color: LIME }}>{initial}</Text>
          </Pressable>
        </View>

        {/* Brand-new user: connect first */}
        {data.accounts.length === 0 ? (
          <View style={{ backgroundColor: BLACK, borderRadius: 22, padding: 20, marginBottom: 16, borderRightWidth: 5, borderBottomWidth: 5, borderColor: LIME }}>
            <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13, color: LIME, marginBottom: 8 }}>One step before your first idea</Text>
            <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 22, color: CREAM, marginBottom: 10 }}>Connect your account so we can read your posts</Text>
            <Text style={{ fontFamily: t.fontBody, fontSize: 14, color: CREAM, opacity: 0.85, marginBottom: 16 }}>We look at what you've posted and what got replies, then give you one idea a day built on what already works for you. We never post for you.</Text>
            <Pressable onPress={() => router.push('/(drawer)/settings' as never)} style={{ backgroundColor: LIME, borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}>
              <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 15, color: BLACK }}>Connect an account</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Account switcher */}
            {data.accounts.length > 1 && (
              <Pressable onPress={() => setPicker(true)} style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: t.ink, borderRadius: 14, backgroundColor: t.surface, paddingHorizontal: 14, paddingVertical: 11, marginBottom: 14 }}>
                <Text style={{ flex: 1, fontFamily: t.fontBodySemibold, fontSize: 14, color: t.ink }} numberOfLines={1}>
                  {selected ? `@${(selected.handle ?? '').replace(/^@/, '')}` : `All ${data.accounts.length} accounts`}
                </Text>
                <Text style={{ fontFamily: t.fontBody, fontSize: 13, color: t.muted, marginRight: 8 }}>{(selected ? selected.followers : total).toLocaleString('en-US')} followers</Text>
                <IconChevronDown size={18} color={t.ink} />
              </Pressable>
            )}

            {/* The idea */}
            {data.idea && (
              <View style={{ backgroundColor: t.name === 'neon-editorial-dark' ? '#24221e' : BLACK, borderRadius: 22, padding: 20, marginBottom: 16, borderRightWidth: 5, borderBottomWidth: 5, borderColor: LIME }}>
                <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13, color: LIME, marginBottom: 8 }}>Post this today{data.idea.target ? ` on ${data.idea.target}` : ''}</Text>
                <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 22, lineHeight: 27, color: CREAM, marginBottom: 10 }}>{`\u201C${data.idea.hook}\u201D`}</Text>
                <Text style={{ fontFamily: t.fontBody, fontSize: 14, lineHeight: 20, color: CREAM, opacity: 0.85, marginBottom: 14 }}>{data.idea.principle ? <Text style={{ fontFamily: t.fontBodySemibold, color: LIME }}>{`${data.idea.principle}. `}</Text> : null}{data.idea.why}</Text>
                {data.why.length > 0 && (
                  <View style={{ flexDirection: 'row', gap: 18, marginBottom: 16 }}>
                    {data.why.slice(0, 2).map((w) => (
                      <View key={w.small} style={{ flex: 1 }}>
                        <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 19, color: CREAM }}>{w.big}</Text>
                        <Text style={{ fontFamily: t.fontBody, fontSize: 12, color: CREAM, opacity: 0.75 }} numberOfLines={3}>{w.small}</Text>
                      </View>
                    ))}
                  </View>
                )}
                <Pressable onPress={() => { void goodMoment(); router.push({ pathname: '/(drawer)/compose', params: { hook: data.idea!.hook } } as never); }} style={{ backgroundColor: LIME, borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}>
                  <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 15, color: BLACK }}>Write it for me</Text>
                </Pressable>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <Pressable
                    onPress={() => Clipboard.setStringAsync(data.idea!.hook).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); void goodMoment(); })}
                    style={{ flex: 1, borderWidth: 1.5, borderColor: 'rgba(244,236,222,0.35)', borderRadius: 14, paddingVertical: 11, alignItems: 'center' }}
                  >
                    <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13.5, color: CREAM }}>{copied ? 'Copied' : 'Copy the hook'}</Text>
                  </Pressable>
                  <Pressable
                    disabled={asking}
                    onPress={async () => {
                      setAsking(true);
                      setIdeaMsg('');
                      try {
                        const r = await api.post<{ idea: { hook: string; why: string; principle?: string | null } }>('/brief/idea', {});
                        setData((d) => (d && d.idea ? { ...d, idea: { ...d.idea, hook: r.idea.hook, why: r.idea.why, principle: r.idea.principle ?? null } } : d));
                      } catch (e) {
                        setIdeaMsg(e instanceof Error ? e.message : 'Try again in a minute');
                      }
                      setAsking(false);
                    }}
                    style={{ flex: 1, borderWidth: 1.5, borderColor: 'rgba(244,236,222,0.35)', borderRadius: 14, paddingVertical: 11, alignItems: 'center', opacity: asking ? 0.6 : 1 }}
                  >
                    <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13.5, color: CREAM }}>{asking ? 'Thinking...' : 'Another idea'}</Text>
                  </Pressable>
                </View>
                {!!ideaMsg && <Text style={{ fontFamily: t.fontBody, fontSize: 13, color: LIME, marginTop: 10 }}>{ideaMsg}</Text>}
              </View>
            )}

            {/* Score + followers */}
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
              <View style={{ ...card, flex: 1, marginBottom: 0 }}>
                <Text style={meta}>Score</Text>
                <Text style={big}>{data.score ? data.score.value : '--'}</Text>
                <Text style={{ fontFamily: t.fontBody, fontSize: 12, color: data.score?.delta7 ? (data.score.delta7 > 0 ? t.good : t.bad) : t.muted }} numberOfLines={2}>
                  {data.score ? (data.score.delta7 ? `${signed(data.score.delta7)} this week` : 'Most start at 10 to 30') : 'After the next sync'}
                </Text>
              </View>
              <View style={{ ...card, flex: 1, marginBottom: 0 }}>
                <Text style={meta}>Followers</Text>
                <Text style={big}>{(f?.current ?? 0).toLocaleString('en-US')}</Text>
                <Text style={{ fontFamily: t.fontBody, fontSize: 12, color: f?.delta7 ? (f.delta7 > 0 ? t.good : t.bad) : t.muted }} numberOfLines={2}>
                  {f?.delta7 ? `${signed(f.delta7)} this week` : f?.since ? `${signed(f.current - f.since.count)} since ${shortDate(f.since.date)}` : 'Weekly change after 7 days'}
                </Text>
              </View>
            </View>

            {/* Fastest way to raise the score + week */}
            {data.score?.step && (
              <View style={card}>
                <Text style={h4}>Raise your score</Text>
                <View style={fix}>
                  <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13.5, color: t.ink }}>{data.score.step.label} is {data.score.step.value}</Text>
                  <Text style={{ fontFamily: t.fontBody, fontSize: 13.5, lineHeight: 19, color: t.ink, marginTop: 2 }}>{data.score.step.text}</Text>
                  <Pressable onPress={() => openStep(data.score!.step!.href)} style={{ marginTop: 8 }}>
                    <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13.5, color: t.ink, textDecorationLine: 'underline' }}>
                      {data.score.step.cta} <Text style={{ fontFamily: t.fontBody, color: t.muted, textDecorationLine: 'none' }}>(up to +{data.score.step.upTo} points)</Text>
                    </Text>
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 }}>
                  {data.week.map((d) => (
                    <View key={d.key} style={{ alignItems: 'center', gap: 5 }}>
                      <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: d.label === 'Today' ? 2.5 : 1.5, borderColor: d.label === 'Today' ? '#ff3e88' : d.count ? t.ink : t.line, backgroundColor: d.count ? t.ink : 'transparent' }} />
                      <Text style={{ fontFamily: d.label === 'Today' ? t.fontBodySemibold : t.fontBody, fontSize: 11, color: d.label === 'Today' ? t.ink : t.muted }}>{d.label === 'Today' ? 'Today' : d.label.slice(0, 1)}</Text>
                    </View>
                  ))}
                </View>
                <Text style={{ fontFamily: t.fontBody, fontSize: 12.5, color: t.muted, marginTop: 10 }}>{postsThisWeek} post{postsThisWeek === 1 ? '' : 's'} in the last 7 days.</Text>
              </View>
            )}

            {/* Posts this week */}
            <View style={card}>
              <Text style={h4}>Your posts this week</Text>
              <Text style={meta}>What happened after you posted</Text>
              {data.posts.length ? (
                data.posts.map((p, i) => (
                  <View key={p.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: i === data.posts.length - 1 ? 0 : 1, borderBottomColor: t.line }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: t.fontBody, fontSize: 13.5, color: t.ink }} numberOfLines={2}>{`\u201C${p.caption}\u201D`}</Text>
                      <Text style={{ fontFamily: t.fontBody, fontSize: 12, color: t.muted, marginTop: 2 }}>{p.handle ? `@${p.handle.replace(/^@/, '')}` : PLATFORM[p.platform] ?? p.platform}, {ago(p.at)}</Text>
                    </View>
                    <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 12.5, color: t.muted }}>{p.likes + p.comments} {p.likes + p.comments === 1 ? 'reaction' : 'reactions'}</Text>
                  </View>
                ))
              ) : (
                <Text style={{ fontFamily: t.fontBody, fontSize: 13.5, color: t.muted }}>No posts in the last 7 days. Today's idea is a good one to restart with.</Text>
              )}
            </View>

            {/* Where followers are */}
            {data.accounts.length > 1 && (
              <View style={card}>
                <Text style={h4}>Where your followers are</Text>
                <Text style={meta}>{data.accounts.length > 5 ? `Top 5 of ${data.accounts.length} accounts` : 'Your accounts'}</Text>
                {data.accounts.slice(0, 5).map((a, i) => (
                  <View key={a.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: i === Math.min(4, data.accounts.length - 1) ? 0 : 1, borderBottomColor: t.line }}>
                    <Text style={{ fontFamily: t.fontBody, fontSize: 14, color: t.ink }}>@{(a.handle ?? '').replace(/^@/, '')}, {PLATFORM[a.platform] ?? a.platform}</Text>
                    <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 14, color: t.ink }}>{a.followers.toLocaleString('en-US')}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Account picker */}
      <Modal visible={picker} transparent animationType="slide" onRequestClose={() => setPicker(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => setPicker(false)} />
        <View style={{ maxHeight: '70%', backgroundColor: t.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderTopWidth: 1.5, borderColor: t.ink, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 16 }}>
          <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 20, color: t.ink, marginBottom: 8 }}>Show</Text>
          <ScrollView>
            {[{ id: null as string | null, label: `All ${data.accounts.length} accounts`, n: total }, ...data.accounts.map((a) => ({ id: a.id as string | null, label: `@${(a.handle ?? '').replace(/^@/, '')} on ${PLATFORM[a.platform] ?? a.platform}`, n: a.followers }))].map((o) => (
              <Pressable key={o.id ?? 'all'} onPress={() => { setPicker(false); setData(null); setAccount(o.id); }} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.line }}>
                <Text style={{ flex: 1, fontFamily: t.fontBodyMedium, fontSize: 15, color: t.ink }}>{o.label}</Text>
                <Text style={{ fontFamily: t.fontBody, fontSize: 13, color: t.muted, marginRight: 10 }}>{o.n.toLocaleString('en-US')}</Text>
                {(o.id ?? null) === (data.selectedId ?? null) && <IconCheck size={18} color={t.ink} />}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
