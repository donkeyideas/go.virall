# Phase 2: fix the first five minutes

Branch `phase-2-first-five-minutes` (from master after Phase 1). Not pushed.

Why: of 516 signups, 26% ever connected an account and 1.4% came back after day one.
Everything the product does starts from a connected account, so this phase makes
connecting the first thing that happens, before and after signup.

## Deploy order
1. Run `supabase/migrations/024_first_five_minutes.sql` in Supabase > SQL Editor (after 023). Safe to run twice.
2. Optional but recommended: in Vercel > Settings > Environment Variables, set `YOUTUBE_API_KEY`
   (a Google Cloud API key with YouTube Data API v3 enabled). YouTube connects then use the official
   API instead of reading the page. Without it, the existing page fallback is used.
3. `pnpm --filter @govirall/web build`, then push the branch, check the preview, merge to master, push.

## What changed

### Homepage: score your handle before signing up (findings D7, D4)
- New box in the hero (`components/marketing/HandleScoreBox.tsx`): type a handle, pick a platform,
  get a 0-100 score, your strongest point, the biggest issue in full and the rest blurred,
  with "Create a free account to see all N".
- `POST /api/public/handle-score`: no login. Cached per handle for 6 hours, 12 requests per IP per hour
  (IPs stored only as a hash). Table `handle_previews` (migration 024), service role only.
- The score (`packages/core/src/preview/score.ts`) uses only what the public profile shows:
  engagement vs typical for the account's size (40), posting rhythm (25), days since last post (15),
  bio / link / photo (20). Platforms that don't expose posts get a profile-only score, marked low confidence.
  Every issue quotes the person's own numbers. Tested on six made-up profiles; fixed an undercount for
  people who post daily (the scraper only returns the latest ~12 posts).

### Signup carries the handle
- `/signup?platform=..&handle=..` (from the score box) shows "We'll connect @handle as soon as you're in".
- Saved in local storage and in Supabase user metadata (`pending_connect`), so it survives the
  email-confirmation round trip and switching devices.

### Web onboarding rebuilt (findings B1, B9)
- Three steps, like the app: 1. Connect (handle pre-filled), 2. Your score (same score, plus engagement,
  posts a month, last post, your best post and three issues), 3. Your goal.
- "Skip for now" stays, but it's a small link.
- People who already connected in the app go straight to the goal.
- The theme picker is gone (still in Settings). New users start on Neon Editorial (DB default changed in 024).

### First dashboard (finding B2)
- The next-step cards the server already computed are now shown at the top ("Connect your first account",
  "Write your first draft", ...), each a link.
- The strategist's first line no longer claims it "reviewed your recent activity".
- The ticker of four hardcoded dashes is gone.
- Growth chart: was loading the oldest 30 data points instead of the latest; engagement was multiplied by 100
  twice. Both fixed.

### Connect reliability (findings B7, C7)
- One retry on a quick failure, 25 seconds total (`lib/scrape-with-retry.ts`), used by connect and the score box.
- A first data point is saved on connect, so the chart isn't empty for two days.
- Engagement columns widened (024): accounts with 10%+ engagement no longer silently lose their history.
- Connect returns the preview score so onboarding can show it immediately.

### Admin > Funnel
- Shows homepage handle scores in the last 7 days.

## Checks
- Web typecheck clean.
- Migration 024 on a local Postgres copy of your schema: runs twice, 12.34% engagement now saves, new default theme.
- Score box and onboarding rendered in a test page with mocked API responses at 1280px and 390px:
  no overflow, handle pre-fills, all three steps work, no console errors.
- Not run here: `next build` and a live scrape (both need your machine / Vercel).
