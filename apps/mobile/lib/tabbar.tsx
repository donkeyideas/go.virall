import React, { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import { Animated, Easing, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

/**
 * The floating pill menu hides while you scroll down and slides back when
 * you stop (or scroll up). Screens pass useTabBarScroll() to their ScrollView.
 */
type Ctx = { hidden: Animated.Value; onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void; settle: () => void; show: () => void };

const TabBarContext = createContext<Ctx | null>(null);

export function TabBarProvider({ children }: { children: React.ReactNode }) {
  const hidden = useRef(new Animated.Value(0)).current;
  const lastY = useRef(0);
  const state = useRef<'shown' | 'hidden'>('shown');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const animate = useCallback((to: 0 | 1) => {
    const next = to ? 'hidden' : 'shown';
    if (state.current === next) return;
    state.current = next;
    Animated.timing(hidden, { toValue: to, duration: to ? 220 : 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [hidden]);

  const show = useCallback(() => animate(0), [animate]);

  const settle = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => animate(0), 260);
  }, [animate]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (y > lastY.current + 4 && y > 40) animate(1);
    else if (y < lastY.current - 4) animate(0);
    lastY.current = y;
    settle();
  }, [animate, settle]);

  const value = useMemo(() => ({ hidden, onScroll, settle, show }), [hidden, onScroll, settle, show]);
  return <TabBarContext.Provider value={value}>{children}</TabBarContext.Provider>;
}

export function useTabBar() {
  return useContext(TabBarContext);
}

/** Spread onto a ScrollView or FlatList. */
export function useTabBarScroll() {
  const ctx = useContext(TabBarContext);
  return {
    onScroll: ctx?.onScroll,
    onScrollEndDrag: ctx?.settle,
    onMomentumScrollEnd: ctx?.settle,
    scrollEventThrottle: 16,
  };
}

/** Room at the bottom of a screen so the pill never covers the last card. */
export const TAB_BAR_SPACE = 110;
