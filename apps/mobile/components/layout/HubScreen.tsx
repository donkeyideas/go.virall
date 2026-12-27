import { View, Text, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEditorialTokens as useTokens } from '@/lib/theme';
import { useTabBarScroll, TAB_BAR_SPACE } from '@/lib/tabbar';
import { useAccountSheet } from '@/lib/account-sheet';
import { IconChevronRight } from '@/components/icons/Icons';

export type HubRow = { title: string; sub: string; route: string };

/** Header with avatar, an optional top block, and big rows that open each tool. */
export function HubScreen({ kicker, title, rows, top, initial = 'G' }: { kicker: string; title: string; rows: HubRow[]; top?: React.ReactNode; initial?: string }) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const scroll = useTabBarScroll();
  const sheet = useAccountSheet();
  return (
    <ScrollView {...scroll} style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACE + insets.bottom }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <View>
          <Text style={{ fontFamily: t.fontBody, fontSize: 13, color: t.muted }}>{kicker}</Text>
          <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 32, color: t.ink, letterSpacing: -0.5 }}>{title}</Text>
        </View>
        <Pressable onPress={sheet.open} accessibilityLabel="Settings and appearance" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#0b0b0b', borderWidth: 1.5, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 16, color: '#c8ff3d' }}>{initial}</Text>
        </Pressable>
      </View>
      {top}
      {rows.map((r) => (
        <Pressable
          key={r.route}
          onPress={() => router.push(r.route as never)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.ink, borderRadius: 18, padding: 16, marginBottom: 12, opacity: pressed ? 0.75 : 1 })}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 18, color: t.ink }}>{r.title}</Text>
            <Text style={{ fontFamily: t.fontBody, fontSize: 13.5, color: t.muted, marginTop: 2 }}>{r.sub}</Text>
          </View>
          <IconChevronRight size={20} color={t.ink} />
        </Pressable>
      ))}
    </ScrollView>
  );
}
