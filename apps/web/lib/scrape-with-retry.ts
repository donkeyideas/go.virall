import { scrapeProfile, type ScrapedProfile } from '@govirall/core';

/**
 * Public-profile scrape with one retry. Instagram and TikTok often refuse a
 * request and accept the next one, so a fast failure gets a second try after
 * a short pause. Total time is capped at `budgetMs`.
 *
 * YouTube uses the official Data API when YOUTUBE_API_KEY is set (see
 * packages/core/src/social/scrapers/youtube.ts), falling back to the page.
 */
export async function scrapeWithRetry(
  platform: string,
  username: string,
  budgetMs = 25_000,
): Promise<ScrapedProfile | null> {
  const started = Date.now();
  const remaining = () => budgetMs - (Date.now() - started);

  const attempt = (ms: number) =>
    Promise.race([
      scrapeProfile(platform, username),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), Math.max(0, ms))),
    ]);

  const first = await attempt(Math.min(15_000, remaining()));
  if (first) return first;

  // Only retry if the first try failed quickly enough to leave real time.
  if (remaining() < 6_000) return null;
  await new Promise((r) => setTimeout(r, 1_200));
  return attempt(remaining());
}
