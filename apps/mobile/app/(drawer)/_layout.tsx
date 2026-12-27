import { useEffect, useState } from 'react';
import { View, Pressable, Modal, Text, Animated } from 'react-native';
import { Stack, router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEditorialTokens as useTokens, useTheme, type Appearance } from '@/lib/theme';
import { useAuth } from '@/lib/auth';
import { unregister as unregisterPush } from '@/lib/push';
import { TabBarProvider, useTabBar } from '@/lib/tabbar';
import { AccountSheetContext } from '@/lib/account-sheet';
import { IconSun, IconEdit, IconTrendingUp, IconDollarSign, IconSettings, IconLogOut, IconChevronRight } from '@/components/icons/Icons';

/**
 * Dec 2026 redesign: four tabs in a floating pill (Today, Create, Growth,
 * Money) instead of the side drawer. Settings, Light / Dark / System and
 * sign out live in the account sheet behind the avatar on each tab.
 */
const TABS = [
  { key: 'today', label: 'Today', route: '/(drawer)', Icon: IconSun, match: ['/', '/brief'] },
  { key: 'create', label: 'Create', route: '/(drawer)/create', Icon: IconEdit, match: ['/create', '/ideas', '/captions', '/scripts', '/bio', '/compose', '/studio'] },
  { key: 'growth', label: 'Growth', route: '/(drawer)/growth', Icon: IconTrendingUp, match: ['/growth', '/smo-score', '/go-virall', '/audience'] },
  { key: 'money', label: 'Money', route: '/(drawer)/revenue', Icon: IconDollarSign, match: ['/revenue', '/deals'] },
] as const;

const LIME = '#c8ff3d';
const BLACK = '#0b0b0b';

export default function AppLayout() {
  const t = useTokens();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <TabBarProvider>
      <AccountSheetContext.Provider value={{ open: () => setSheetOpen(true) }}>
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'none' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="create" />
            <Stack.Screen name="growth" />
            <Stack.Screen name="brief" />
            <Stack.Screen name="go-virall" />
            <Stack.Screen name="smo-score" />
            <Stack.Screen name="compose" />
            <Stack.Screen name="audience" />
            <Stack.Screen name="revenue" />
            <Stack.Screen name="studio" />
            <Stack.Screen name="ideas" />
            <Stack.Screen name="captions" />
            <Stack.Screen name="scripts" />
            <Stack.Screen name="bio" />
            <Stack.Screen name="deals" />
            <Stack.Screen name="chat" />
            <Stack.Screen name="settings" />
          </Stack>
          <PillTabBar />
          <AccountSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
        </View>
      </AccountSheetContext.Provider>
    </TabBarProvider>
  );
}

function PillTabBar() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const bar = useTabBar();

  // A new screen always starts with the menu showing.
  useEffect(() => { bar?.show(); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  if (pathname === '/settings' || pathname === '/chat') return null;
  const translateY = bar ? bar.hidden.interpolate({ inputRange: [0, 1], outputRange: [0, 120 + insets.bottom] }) : 0;
  const opacity = bar ? bar.hidden.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 10, transform: [{ translateY }], opacity }}
    >
      <View
        accessibilityRole="tablist"
        style={{
          height: 64,
          borderRadius: 999,
          borderWidth: 1.5,
          borderColor: t.ink,
          backgroundColor: t.bg,
          flexDirection: 'row',
          padding: 6,
          shadowColor: BLACK,
          shadowOffset: { width: 3, height: 3 },
          shadowOpacity: 0.9,
          shadowRadius: 0,
          elevation: 6,
        }}
      >
        {TABS.map((tab) => {
          const on = tab.match.some((m) => pathname === m || (m !== '/' && pathname.startsWith(m)));
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tab.label}
              onPress={() => {
                // Tapping the lit tab from a sub-screen (Captions, Audience...) goes back to that tab's home.
                const home = tab.match[0];
                if (pathname !== home) router.replace(tab.route as never);
              }}
              style={{ flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? LIME : 'transparent' }}
            >
              <tab.Icon size={21} color={on ? BLACK : t.muted} />
              <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 11, marginTop: 2, color: on ? BLACK : t.muted }}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const MODES: { id: Appearance; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTokens();
  const { appearance, setAppearance } = useTheme();
  const { signOut } = useAuth();
  const insets = useSafeAreaInsets();

  const row = (label: string, onPress: () => void, Icon: typeof IconSettings, danger = false) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: t.line, opacity: pressed ? 0.6 : 1 })}
    >
      <Icon size={19} color={danger ? t.bad : t.ink} />
      <Text style={{ flex: 1, marginLeft: 12, fontFamily: t.fontBodyMedium, fontSize: 15, color: danger ? t.bad : t.ink }}>{label}</Text>
      {!danger && <IconChevronRight size={18} color={t.muted} />}
    </Pressable>
  );

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} />
      <View
        style={{
          backgroundColor: t.surface,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          borderTopWidth: 1.5,
          borderColor: t.ink,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.line, alignSelf: 'center', marginBottom: 14 }} />
        <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 21, color: t.ink }}>Appearance</Text>
        <Text style={{ fontFamily: t.fontBody, fontSize: 13, color: t.muted, marginTop: 2, marginBottom: 14 }}>
          System follows your phone and switches with it.
        </Text>
        <View style={{ flexDirection: 'row', borderWidth: 1.5, borderColor: t.ink, borderRadius: 12, overflow: 'hidden', marginBottom: 10 }}>
          {MODES.map((m) => {
            const on = appearance === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => setAppearance(m.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{ flex: 1, paddingVertical: 11, alignItems: 'center', backgroundColor: on ? t.ink : 'transparent' }}
              >
                <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 14, color: on ? t.bg : t.ink }}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {row('Settings, accounts and plan', () => { onClose(); router.push('/(drawer)/settings' as never); }, IconSettings)}
        {row('Sign out', async () => {
          onClose();
          try {
            await unregisterPush();
            await signOut();
          } catch {}
          router.replace('/(auth)/login');
        }, IconLogOut, true)}
      </View>
    </Modal>
  );
}
