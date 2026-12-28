import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

/**
 * Ask for an App Store / Google Play rating once, at a good moment:
 * the second time someone uses the idea of the day (copies it or opens it to
 * write). Never within 10 minutes of an error, and never again after asking.
 * The store decides whether its popup actually shows (Apple caps it at 3 a year).
 */
const KEY = '@govirall/review';
type State = { good: number; asked: boolean; badAt: number };
let lastBadAt = 0;

async function read(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return { good: 0, asked: false, badAt: 0, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return { good: 0, asked: false, badAt: 0 };
  }
}

export function badMoment() {
  lastBadAt = Date.now();
}

export async function goodMoment() {
  try {
    const s = await read();
    if (s.asked) return;
    s.good += 1;
    const recentError = Date.now() - lastBadAt < 10 * 60_000;
    if (s.good >= 2 && !recentError && (await StoreReview.isAvailableAsync()) && (await StoreReview.hasAction())) {
      s.asked = true;
      await AsyncStorage.setItem(KEY, JSON.stringify(s));
      // A beat after the action, so the popup doesn't cover what they just did.
      setTimeout(() => { StoreReview.requestReview().catch(() => {}); }, 1200);
      return;
    }
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // never let the rating prompt break anything
  }
}
