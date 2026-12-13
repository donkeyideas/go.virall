import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { api } from './api';

/**
 * Push notifications for the Morning Brief.
 *
 * - registerIfAllowed(): on sign-in. Sends the token only if the person
 *   already said yes; never shows the system prompt.
 * - askAndRegister(): from the brief screen's "Get it on your phone" button,
 *   so the prompt shows up when the person can see why.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const projectId: string | undefined =
  (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
  (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId;

let lastToken: string | null = null;

async function sendToken(): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Morning Brief',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (!token) return false;
    lastToken = token;
    await api.post('/push/register', { token, platform: Platform.OS });
    return true;
  } catch (err) {
    if (__DEV__) console.log('[push] register failed', err);
    return false;
  }
}

export async function pushStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function registerIfAllowed(): Promise<void> {
  if ((await pushStatus()) === 'granted') await sendToken();
}

export async function askAndRegister(): Promise<boolean> {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return false;
    return sendToken();
  } catch {
    return false;
  }
}

/** On sign-out, so the next person on this phone doesn't get the last one's brief. */
export async function unregister(): Promise<void> {
  if (!lastToken) return;
  try {
    await api.delete('/push/register', { token: lastToken });
  } catch {
    // ignore
  }
  lastToken = null;
}
