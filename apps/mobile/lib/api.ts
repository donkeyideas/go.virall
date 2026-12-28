import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { supabase } from './auth';
import { badMoment } from './review';

// In dev: Android emulator uses 10.0.2.2, physical devices use the host machine IP.
// Expo sets debuggerHost to "IP:PORT" — extract the IP from that.
function getDevApiBase(): string {
  const debuggerHost = Constants.expoConfig?.hostUri ?? Constants.manifest2?.extra?.expoGo?.debuggerHost ?? '';
  const hostIp = debuggerHost.split(':')[0];
  if (hostIp) return `http://${hostIp}:3700/api`;
  // Fallback for Android emulator
  if (Platform.OS === 'android') return 'http://10.0.2.2:3700/api';
  return 'http://localhost:3700/api';
}

const API_BASE = __DEV__
  ? getDevApiBase()
  : 'https://www.govirall.com/api';

if (__DEV__) {
  console.log('[api] API_BASE =', API_BASE);
}

// The server returns { error: { code, message } }. Put that message on the
// error so every screen that shows err.message shows something a person can act on.
function messageFrom(status: number, body: unknown): string {
  const b = body as { error?: { message?: string } | string; message?: string } | null;
  const msg = typeof b?.error === 'string' ? b.error : b?.error?.message ?? b?.message;
  if (msg) return msg;
  if (status === 401) return 'Your session expired. Please sign in again.';
  if (status === 429) return 'Too many requests. Wait a minute and try again.';
  if (status >= 500) return 'Something went wrong on our side. Please try again.';
  return 'That request did not go through. Please try again.';
}

export class ApiError extends Error {
  public code?: string;
  constructor(public status: number, public body: unknown) {
    super(messageFrom(status, body));
    this.name = 'ApiError';
    const b = body as { error?: { code?: string } } | null;
    this.code = typeof b?.error === 'object' ? b?.error?.code : undefined;
  }
}

async function getToken(): Promise<string | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    // Lets the server tag funnel events by platform.
    'X-Client': Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new ApiError(res.status, body);
    // Something went wrong: don't ask for a rating right after this.
    if (res.status >= 500 || res.status === 400) badMoment();
    if (res.status === 402 && err.code === 'LIMIT_REACHED') openPaywallForLimit(body);
    throw err;
  }

  const json = await res.json();
  // API wraps responses in { data: ... } — unwrap for convenience
  return (json?.data !== undefined ? json.data : json) as T;
}

// A free user hit a plan limit: show the paywall right there, with why
// (finding A7, the app half). At most once a minute so retries don't stack it.
let lastPaywallAt = 0;
function openPaywallForLimit(body: unknown) {
  // Android has no in-app purchase yet (Google Play rules don't allow pointing
  // to the website without enrolling in a Play program), so a paywall there
  // would be a dead end. The screen shows the server's limit message instead.
  if (Platform.OS === 'android') return;
  if (Date.now() - lastPaywallAt < 60_000) return;
  lastPaywallAt = Date.now();
  const d = (body as { error?: { details?: { resource?: string } } } | null)?.error?.details;
  try {
    router.push({ pathname: '/paywall', params: { reason: d?.resource ?? 'limit' } } as never);
  } catch {
    // navigation not ready; the screen still shows the error message
  }
}

// Convenience methods
export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'DELETE', ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }),
};
