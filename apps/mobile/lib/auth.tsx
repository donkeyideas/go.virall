import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createClient, type Session, type User } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// ── Supabase setup ─────────────────────────────────────────────────────
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://nwxuatrpnugvhytjcltk.supabase.co';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im53eHVhdHJwbnVndmh5dGpjbHRrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3ODgzNjksImV4cCI6MjA5MjM2NDM2OX0.S4S7a-TI6pusI2nlT3ujZ9po0juTRCFhuuMSjcQ_Hr8';

// SecureStore adapter for Supabase auth
const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ── Auth context ───────────────────────────────────────────────────────
interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session — clear stale tokens if refresh fails
    supabase.auth.getSession().then(({ data: { session: s }, error }) => {
      if (error?.message?.includes('Refresh Token')) {
        // Stale token — wipe it so the user sees the login screen cleanly
        supabase.auth.signOut().catch(() => {});
        SecureStore.deleteItemAsync('access_token').catch(() => {});
        setSession(null);
        setUser(null);
      } else {
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.access_token) {
          SecureStore.setItemAsync('access_token', s.access_token).catch(() => {});
        }
      }
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'TOKEN_REFRESHED' && !s) {
        // Token refresh failed — sign out
        SecureStore.deleteItemAsync('access_token').catch(() => {});
        setSession(null);
        setUser(null);
        return;
      }
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.access_token) {
        SecureStore.setItemAsync('access_token', s.access_token).catch(() => {});
      } else {
        SecureStore.deleteItemAsync('access_token').catch(() => {});
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  };

  const signUp = async (email: string, password: string, name: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: name } },
    });
    if (error) {
      return {
        error: /database error/i.test(error.message)
          ? 'We couldn\u2019t create your account. Please try again in a moment.'
          : error.message,
      };
    }
    // If email confirmation is on there is no session yet; onboarding would fail.
    return data.session ? {} : { needsConfirmation: true };
  };

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // Always clear local state even if API revocation fails
    }
    try {
      await SecureStore.deleteItemAsync('access_token');
    } catch {
      // SecureStore might fail on some devices — proceed anyway
    }
    setSession(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
