# Phase 3: the daily loop

Goal: give people a reason to open Go Virall every morning. Before this, 7 of 516 signups came back after day one.

## What changed

**Posts are kept now (finding C3).** Every sync already scraped the last ~12 posts and threw them away. They go into `platform_posts`, plus a likes/comments snapshot about once a day in `platform_post_snapshots`. That data drives "this post is doing 3.3x your normal", days since you last posted, and the account score.

**Sync no longer strands accounts (C2).**
- A failed manual refresh used to set `sync_status='error'`, and the cron only picked up `healthy` accounts, so those accounts never synced again.
- Now a failure keeps the account healthy and backs off: 1h, 2h, 4h, and so on, up to 48h (`sync_failures`, `next_sync_at`). Migration 025 resets accounts that are already stuck.
- The cron now does 6 accounts at a time for about 4.5 minutes, paying users first and longest-waiting next. It used to do 20 accounts per day in total.
- Active users get refreshed when they visit: the first request after 10+ minutes away re-syncs any account older than 12h, after the response has gone out (`onVisit` in lib/track.ts). This works on web and in the app.
- Vercel Hobby only allows daily crons. For more frequent syncs, either upgrade to Pro or have an external scheduler call `/api/cron/sync-accounts` with `Authorization: Bearer $CRON_SECRET`.

**Account score that moves (C4).** `computeAccountScore` (packages/core/src/preview/account-score.ts) replaces the SMO math for connected accounts. It scores real engagement, posting rhythm, content, profile, 30-day growth and monetization (monetization still comes from the old formula).
- Test results: posting daily takes 65 to 73, doubling engagement takes it to 75, going quiet for 3 weeks drops it to 47.
- The old score moved about 1 point for the same changes.
- `/api/smo/compute` uses it too.

**Morning Brief.** `lib/brief.ts` builds one brief per user per day and stores it in `briefs`. The web page, the app, the email and the push all show that same stored brief. It contains:
- headline: the best true statement available (a post beating your normal, follower change, days quiet)
- followers gained since yesterday and over 7 days, per account
- best post vs your median
- posts you planned for today
- account score vs a week ago
- one post idea from the AI, built on what's working for this person, with a fixed fallback if the AI fails. The idea's "Write it" button opens Compose with the first line filled in.

Where it shows up:
- Web: `/brief` (in the sidebar). App: Morning Brief screen in the drawer. API: `GET /api/brief`.
- Email and push: `/api/cron/morning-brief`, daily at 12:30 UTC (7:30am New York).
  - Paying users get it every day. Free users get it on Mondays and during their first 3 days.
  - Free users who haven't visited in 45 days are skipped, to protect the sending domain.
  - Add `?dry=1` to see who would get it without sending anything.
- Settings has two new toggles under Notifications: Morning Brief by email, Morning Brief on your phone. Emails have one-click unsubscribe (List-Unsubscribe headers plus a signed link).

**Welcome email.** Sent once when onboarding finishes (web or app), tracked by `users.welcome_sent_at`.

**Timezone.** Onboarding now saves the browser's or phone's timezone, so "today" in the brief matches the user's day. Everyone used to default to New York.

**Push (app).**
- The app sends its Expo push token after sign-in, but only if notifications are already allowed.
- The permission prompt only appears from the brief screen's "Turn on notifications" button, where the person can see why it's being asked.
- Tapping a notification opens the brief, including when the tap launches the app.
- Signing out removes the token.
- Needs a new build: `expo-notifications` plugin added, iOS build 32 / Android versionCode 23.

**Viral Score honesty.** Two of the six factors (consistency, engagement pattern) had no data behind them and were fixed at 50 for everyone, which was 25 to 35% of the score. They're removed and the remaining weights rescaled. A weak draft now scores about 49 and a strong one about 74.

**Copy.** Go Virall doesn't auto-post, so "Schedule" / "Post scheduled" is now "Plan it" / "Add to plan".

## You need to
1. Run migration 025 in the Supabase SQL Editor.
2. Resend: create an account, verify govirall.com as a sending domain (it gives you DNS records to add), then add these in Vercel:
   - `RESEND_API_KEY`
   - optional `EMAIL_FROM` (default `Go Virall <brief@govirall.com>`)
   - optional `UNSUBSCRIBE_SECRET` (falls back to CRON_SECRET)
   Without the key, emails are skipped quietly and everything else still works.
3. The app needs a new EAS build for push. EAS will ask to set up a push key for iOS; say yes.

## Not in this phase (Phase 3b)
- Hourly "post now" reminders at the planned time (needs a sub-daily scheduler)
- Outlier radar on competitors
- Media kit page refresh
- The other notification toggles in Settings (score drops, sync errors, etc.) still don't send anything
