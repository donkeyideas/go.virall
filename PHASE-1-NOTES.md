# Phase 1: turn the lights on, then test the gate

Branch `phase-1-lights-and-gate` (from master after Phase 0). Not pushed.

## Deploy order
1. Run `supabase/migrations/023_funnel_tracking.sql` in Supabase > SQL Editor (after 022). Safe to run twice.
2. Build locally: `pnpm --filter @govirall/web build`
3. `git push -u origin phase-1-lights-and-gate`, check the Vercel preview, then merge to master and push.
4. Open Admin > Funnel.

## Baseline before Phase 1 (Dec 13, from the funnel query)
516 signups (206 in 30 days). 359 onboarded (70%). 133 connected an account (26%).
143 used a feature (28%). 7 came back after day one (1.4%, a floor: only sign-ins were recorded).
506 of 516 confirmed email, so email confirmation is ON.

## What changed

### Free limits, enforced on the server (finding A1)
- `apps/web/lib/usage-limits.ts`. Numbers come from `subscription_plans` (`max_content_gens`,
  `max_ai_messages`), so you change them in Supabase or the admin Subscriptions screen, no deploy.
  Free today: 5 AI generations per calendar month, 5 strategist messages per rolling 24 hours.
  Paid tiers (-1) unlimited. Admin and support accounts are never limited.
- Applied in `/api/content/generate` (all of AI Studio, web and app) and `/api/chat`.
- The live hook score (`/api/score`) is NOT limited on purpose: cheap, runs as people type, it's the hook.
- At the limit: HTTP 402 `LIMIT_REACHED` with a clear message ("More unlock in about 6 hours, or upgrade
  to Creator for unlimited"). The account limit on `/api/platforms/add` now returns the same error.
- Responses include `usage: { remaining, limit }` for a future "3 left" meter.
- Free plan feature text updated to say exactly this (migration 023).

### Upgrade prompt where the want is (finding A7)
- `components/LimitPrompt.tsx`, mounted once in the dashboard layout, opens on any limit error from
  AI Studio, Compose, the strategist card and adding an account. "Upgrade to Creator" goes to Settings > Billing.
- App: shows the server's limit message (Phase 0 made app errors readable). A native paywall moment in
  the app is Phase 4.

### AI strategist is plan-aware (finding A2)
- Rule 8 no longer says "all features are fully available, never mention upgrading". It knows the plan,
  doesn't push upgrades on its own, and if asked says Creator removes the limits and plans are in
  Settings. No prices, no links (App Store safe).

### Tracking (finding E1)
- `apps/web/lib/track.ts` writes to `user_events`. Events:
  signed_up (signup trigger, all sign-up methods), onboarding_completed, account_connected,
  account_connect_failed, content_generated, chat_message_sent, draft_saved, limit_reached,
  paywall_viewed, upgrade_clicked, checkout_started, subscribed, subscription_canceled, payment_failed.
- Tagged web / ios / android (the app now sends an `X-Client` header).
- `POST /api/events` accepts only paywall_viewed and upgrade_clicked from clients.
- `last_seen_at` written on every authenticated API call and dashboard load, max once per 10 minutes.

### Admin > Funnel (new)
- Weekly signup cohorts for 12 weeks: onboarded, connected, used, day 1 and day 7 return (only users
  old enough to measure), hit a limit, paying, plus event counts for the last 7 days.
- Backed by `admin_funnel_cohorts()` (migration 023), callable only with the service role.

### Not done
- Portfolio beacon: `apps/web/app/api/portfolio/` is untracked on your machine, so I left it alone.
  Add the funnel numbers there when you commit it.

## Checks
- Web typecheck clean.
- Migration 023 on a local Postgres with your schema: runs twice cleanly, signed_up written for each
  signup, cohort numbers match hand-made test data (it caught and fixed signed_up counting as a return).
- Mobile typecheck and next build: run locally (Windows-only build binaries).
