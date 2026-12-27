import { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, Linking } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTokens, isGlass, isEditorial } from '@/lib/theme';
import { api } from '@/lib/api';
import { ThemedCard } from '@/components/ui/ThemedCard';
import { Button } from '@/components/ui/Button';
import { askAndRegister, pushStatus } from '@/lib/push';
import { useTabBarScroll, TAB_BAR_SPACE } from '@/lib/tabbar';

// Same shape as apps/web/lib/brief.ts
type BriefAccount = {
  id: string;
  platform: string;
  handle: string | null;
  followers: number | null;
  delta1d: number | null;
  delta7d: number | null;
  daysQuiet: number | null;
  topPost: { caption: string | null; likes: number; comments: number; postedAt: string | null; multiple: number | null } | null;
};
type Brief = {
  date: string;
  headline: string;
  lines: string[];
  accounts: BriefAccount[];
  scheduledToday: { id: string; platform: string; hook: string | null; scheduledAt: string }[];
  idea: { title: string; hook: string; why: string } | null;
  outlier?: { handle: string; caption: string | null; multiple: number; url: string | null } | null;
};

const fmt = (n: number) => n.toLocaleString('en-US');
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

export default function BriefScreen() {
  const tabScroll = useTabBarScroll();
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [brief, setBrief] = useState<Brief | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [push, setPush] = useState<'granted' | 'denied' | 'undetermined'>('granted');
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await api.get<{ brief: Brief }>('/brief?from=app');
      setBrief(res.brief);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your brief');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    pushStatus().then(setPush);
  }, [load]);

  const fg = isGlass(t) ? t.fg : t.ink;
  const muted = t.muted;
  const up = isEditorial(t) ? t.ink : t.good;
  const accent = isGlass(t) ? t.violet : isEditorial(t) ? t.ink : t.accent;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: isGlass(t) ? 'transparent' : t.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={accent} />
      </View>
    );
  }

  const best = brief?.accounts
    .map((a) => a.topPost)
    .filter((p): p is NonNullable<BriefAccount['topPost']> => !!p)
    .sort((x, y) => (y.multiple ?? 0) - (x.multiple ?? 0))[0];
  const label = { fontSize: 13, color: muted, fontFamily: t.fontBody, marginBottom: 8 } as const;
  const body = { fontSize: 15, lineHeight: 22, color: fg, fontFamily: t.fontBody } as const;
  const dateLabel = brief ? new Date(brief.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';

  return (
    <View style={{ flex: 1, backgroundColor: isGlass(t) ? 'transparent' : t.bg }}>
      <ScrollView {...tabScroll}
        contentContainerStyle={{ padding: 20, paddingTop: insets.top + 10, paddingBottom: 48, gap: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={accent} />}
      >
        <View style={{ paddingLeft: 56, paddingTop: 14 }}>
          <Text style={label}>Morning Brief, {dateLabel}</Text>
          <Text style={{ fontFamily: t.fontDisplay, fontSize: 28, lineHeight: 34, color: fg }}>{brief?.headline ?? 'Your Morning Brief'}</Text>
        </View>

        {error && <Text style={{ color: t.bad, fontSize: 14 }}>{error}</Text>}

        {brief && brief.lines.length > 0 && (
          <View style={{ gap: 4 }}>
            {brief.lines.map((l) => <Text key={l} style={body}>{l}</Text>)}
          </View>
        )}

        {brief && brief.accounts.length === 0 && (
          <ThemedCard padding={20}>
            <Text style={[body, { marginBottom: 14 }]}>Connect an account and this fills in every morning: followers gained, which post is working, and one idea for the day.</Text>
            <Button label="Connect an account" onPress={() => router.push('/(drawer)/settings' as never)} />
          </ThemedCard>
        )}

        {best && (
          <ThemedCard padding={20}>
            <Text style={label}>Your best post right now</Text>
            <Text style={[body, { marginBottom: 8 }]} numberOfLines={4}>{(best.caption ?? '').slice(0, 180) || 'Untitled post'}</Text>
            <Text style={{ fontFamily: t.fontBodyBold, fontSize: 14, color: fg }}>
              {fmt(best.likes)} likes, {fmt(best.comments)} comments{best.multiple ? ` · ${best.multiple}x your normal` : ''}
            </Text>
          </ThemedCard>
        )}

        {brief?.idea && (
          <ThemedCard padding={20}>
            <Text style={label}>Post idea for today</Text>
            <Text style={{ fontFamily: t.fontDisplay, fontSize: 21, lineHeight: 28, color: fg, marginBottom: 8 }}>{`“${brief.idea.hook}”`}</Text>
            <Text style={[body, { color: muted, marginBottom: 14 }]}>{brief.idea.why}</Text>
            <Button label="Write it" onPress={() => router.push({ pathname: '/(drawer)/compose', params: { hook: brief.idea!.hook } } as never)} />
          </ThemedCard>
        )}

        {brief?.outlier && (
          <ThemedCard padding={20}>
            <Text style={label}>Breaking out in your niche</Text>
            <Text style={{ fontFamily: t.fontBodyBold, fontSize: 15, color: fg, marginBottom: 6 }}>@{brief.outlier.handle} · {brief.outlier.multiple}x their normal</Text>
            <Text style={body} numberOfLines={4}>{(brief.outlier.caption ?? '').slice(0, 180) || 'No caption'}</Text>
            {brief.outlier.url ? (
              <View style={{ marginTop: 12 }}>
                <Button label="Open post" variant="ghost" onPress={() => Linking.openURL(brief.outlier!.url!)} />
              </View>
            ) : null}
          </ThemedCard>
        )}

        {brief && brief.scheduledToday.length > 0 && (
          <ThemedCard padding={20}>
            <Text style={label}>Planned for today</Text>
            {brief.scheduledToday.map((p) => (
              <View key={p.id} style={{ paddingVertical: 6 }}>
                <Text style={{ fontFamily: t.fontBodyBold, fontSize: 14, color: fg, textTransform: 'capitalize' }}>
                  {p.platform} · {new Date(p.scheduledAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                </Text>
                {p.hook ? <Text style={body}>{p.hook}</Text> : null}
              </View>
            ))}
          </ThemedCard>
        )}

        {brief && brief.accounts.length > 0 && (
          <ThemedCard padding={20}>
            <Text style={label}>Your accounts</Text>
            {brief.accounts.map((a) => (
              <View key={a.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: t.fontBodyBold, fontSize: 15, color: fg }} numberOfLines={1}>@{a.handle}</Text>
                  <Text style={{ fontSize: 13, color: muted, textTransform: 'capitalize' }}>
                    {a.platform}{a.daysQuiet != null ? ` · last post ${a.daysQuiet === 0 ? 'today' : `${a.daysQuiet}d ago`}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontFamily: t.fontDisplay, fontSize: 19, color: fg }}>{a.followers != null ? fmt(a.followers) : '-'}</Text>
                  <Text style={{ fontSize: 13, color: (a.delta1d ?? 0) >= 0 ? up : t.bad }}>
                    {a.delta1d != null ? `${signed(a.delta1d)} today` : 'tracking starts today'}
                  </Text>
                </View>
              </View>
            ))}
          </ThemedCard>
        )}

        {push !== 'granted' && (
          <ThemedCard padding={20}>
            <Text style={[body, { marginBottom: 12 }]}>
              {push === 'denied'
                ? 'Notifications are off for Go Virall. Turn them on in your phone settings to get this every morning.'
                : 'Get this on your phone every morning at 7:30.'}
            </Text>
            {push === 'undetermined' && (
              <Button
                label="Turn on notifications"
                onPress={async () => {
                  const ok = await askAndRegister();
                  setPush(ok ? 'granted' : await pushStatus());
                  setPushMsg(ok ? "Done. You'll get tomorrow's brief here." : null);
                }}
              />
            )}
          </ThemedCard>
        )}
        {pushMsg && <Text style={{ fontSize: 13, color: muted }}>{pushMsg}</Text>}
        <View style={{ height: TAB_BAR_SPACE }} />
      </ScrollView>
    </View>
  );
}
