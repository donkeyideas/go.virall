import { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  InstrumentSerif_400Regular,
  InstrumentSerif_400Regular_Italic,
} from '@expo-google-fonts/instrument-serif';
import {
  Fraunces_400Regular,
  Fraunces_500Medium,
  Fraunces_500Medium_Italic,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import {
  GeistMono_500Medium,
} from '@expo-google-fonts/geist-mono';
import { ThemeProvider, useTheme } from '@/lib/theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { registerIfAllowed } from '@/lib/push';
import { AccountProvider } from '@/lib/account-context';

SplashScreen.preventAutoHideAsync();

/**
 * Push plumbing: re-sends the push token after sign-in (only if notifications
 * are already allowed) and opens the Morning Brief when a notification is tapped,
 * including when the tap launched the app.
 */
function PushBridge() {
  const { user } = useAuth();

  useEffect(() => {
    if (user) registerIfAllowed();
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const open = (resp: Notifications.NotificationResponse | null) => {
      if (!resp) return;
      const url = resp.notification.request.content.data?.url;
      const data = resp.notification.request.content.data as { postId?: string } | undefined;
      if (url === '/brief') router.push('/(drawer)/brief' as never);
      else if (url === '/compose' && data?.postId) router.push({ pathname: '/(drawer)/compose', params: { postId: data.postId } } as never);
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [user?.id]);

  return null;
}

function RootNav() {
  const { theme, ready } = useTheme();

  const [fontsLoaded] = useFonts({
    // Glassmorphic display
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    // Glassmorphic body
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    // Glassmorphic mono
    GeistMono_500Medium,
    // Neon Editorial + Neumorphic display
    Fraunces_400Regular,
    Fraunces_500Medium,
    Fraunces_500Medium_Italic,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    // Neon Editorial mono
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    JetBrainsMono_700Bold,
    // Neumorphic body (also used as editorial body fallback)
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (ready && fontsLoaded) SplashScreen.hideAsync();
  }, [ready, fontsLoaded]);

  if (!ready || !fontsLoaded) return null;

  return (
    <>
      <PushBridge />
      <StatusBar style={theme === 'glassmorphic' || theme === 'neon-editorial-dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(drawer)" />
        <Stack.Screen name="theme-select" options={{ presentation: 'modal' }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AccountProvider>
          <RootNav />
        </AccountProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
