# Phase 0: stop the bleeding

Branch `phase-0-stop-the-bleeding`. Nothing is pushed or deployed. Review, then merge when ready.

## Do these in order before or right after deploying

1. **Run `supabase/migrations/022_signup_handle_fix.sql`** in Supabase > SQL Editor.
   Safe to run twice. Fixes signups that failed on emails like `johnsmith@yahoo.com`
   when `john.smith@gmail.com` already existed, short addresses, and long ones.
   Tested locally: 9 of 9 test signups succeed (the old trigger: 3 of 8).
   The code also works before you run it; the onboarding fallback just uses a random suffix.

2. **Deploy the web app.** Nothing else in this branch needs a migration.

3. **App Store Connect > your app > App Information > App Store Server Notifications**
   Set Production and Sandbox URL to `https://www.govirall.com/api/iap/apple-notifications`, Version 2.
   This is how renewals, cancellations and refunds reach the server.

4. **Stripe > Developers > Webhooks > your endpoint**: make sure these events are on:
   `checkout.session.completed`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`.

5. **Run the reconciliation** (read-only by default):
   ```
   cd apps/web
   node --env-file=.env.local scripts/reconcile-billing.mjs
   node --env-file=.env.local scripts/reconcile-billing.mjs --fix   # if it finds anyone
   ```

6. **Test one sandbox purchase in TestFlight** with a sandbox Apple ID. Expected: "Success",
   Settings shows Creator, and the Vercel log line `[iap/validate] ok`.

7. Ship a new app build when convenient (see "App" below). Not urgent: the server change alone
   fixes purchases from the build already in the store.

## What changed

### iPhone purchases (finding A3)
- `apps/web/lib/apple-jws.ts`: verifies Apple's signed transactions locally against Apple Root CA - G3
  (fingerprint pinned, checked against Apple's published list). No App Store Connect API key needed.
  Checks the chain, Apple's marker extensions, the signature, bundle id `com.govirall.app` and product id.
  Tested against a forged chain: valid accepted; tampered, wrong key, missing marker, wrong root,
  other app, unknown product and `alg: none` all rejected.
- `/api/iap/validate`: uses it. Accepts `signedTransaction` (new app) or `transactionId` (build 1.6.1
  already sends the signed transaction in that field). Unknown products are rejected instead of
  silently becoming Creator. One App Store purchase can only be linked to one Go Virall account.
- `/api/iap/apple-notifications` (new): App Store Server Notifications V2. Renewals, expiry, refunds,
  billing failures and auto-renew off all update the subscription and the user's tier.
- Storage, no migration: Apple's originalTransactionId goes in the existing `subscriptions.rc_customer_id`
  column (RevenueCat is gone, the column was unused). `purchase_source` stays `'revenuecat'` because the
  CHECK constraint only allows `stripe | revenuecat`.
- Buyers already charged: the old server never let the app finish a transaction, so StoreKit redelivers
  them on the next app launch and the new server activates them.

### App (apps/mobile)
- Sends `signedTransaction`, and sets `appAccountToken` = the user's id on each purchase so notifications
  can find the user even before /validate runs.
- Android: the paywall says "Not available on Android yet" instead of a Subscribe button that can't
  complete (finding A4). Google Play Billing is a later phase.
- Pro/Agency feature lists only list things that exist. Agency + Yearly (no such product) no longer spins forever.
- Every server error now shows the server's real message instead of "API 400" (finding B6, `lib/api.ts`).
- Signup: if Supabase requires email confirmation, the app says so instead of dropping you into a
  broken onboarding.
- I couldn't run the mobile typecheck here (some packages are Windows-only links in this VM).
  Run `cd apps/mobile && npx tsc --noEmit` on your machine.

### Web billing (findings A5, A9, A11)
- `apps/web/lib/stripe-sync.ts` (new): one function writes the subscription and syncs the tier.
  Checkout activation and the webhook both use it, so whichever lands first wins.
- Activation now syncs `users.subscription_tier` (it didn't, so paying users could stay on Free).
- Webhook: falls back to the `user_id` in subscription metadata when no row exists yet; only marks an
  event processed after handling it, and returns 500 on failure so Stripe retries. Maps Stripe's `unpaid`
  to `past_due` (the DB constraint rejected it). Correct billing period from the subscription item.
- Cancel writes `cancel_at_period_end = true` (the old `status = 'canceling'` was rejected by the DB).
  Settings shows "ends on" from that flag.
- Failed renewal payment: in-app notification linking to Settings > Billing. Email comes with Phase 3.
- Upgrade reuses the Stripe customer from an earlier click instead of creating a new one each time.

### Signup (findings B3, B4)
- Web signup goes straight to onboarding when Supabase returns a session; it only says "check your email"
  when an email is actually coming.
- Default redirect port fixed (3600 -> 3700) for local dev.
- Trigger failure shows a readable message instead of "Database error saving new user".

### Phone layout (finding B5)
- New shared marketing nav (`components/marketing/Nav.tsx`, styles at the end of `globals.css`).
  Under 860px: logo, Start free, Menu. The homepage now uses it too.
- Multi-column marketing sections stack to one column on phones (`.mk-stack`).

### Truth pass (findings D1-D7, A6, E5)
- All 88 "fintech" / "financial influencer" mentions rewritten for creators (homepage, product,
  intelligence, creators, pricing, blog pages, metadata). This is decision 1 in the audit; I went with
  "creators under 100K with no team". Easy to revert if you choose finance creators.
- Homepage 94 -> 72/75 labelled "sample draft"; "Post at 6:42 PM EST" -> a real kind of tip.
- "Secure / OAuth" -> "No password needed". "In one click" -> "Type your handle".
- Demographics / interest graphs / behavior clusters / Top Age / Top Geo -> numbers the product really has.
- "Predict the hit" -> "Check the hook". "Real-time", "learns from your content" removed.
- "Start trial" -> "Get started" (there is no trial yet). "Annual billing trims 20%" removed.
- Stories: out of the nav, footer links and sitemap, and noindexed, until you confirm the four people.
  Raw `’` on that page fixed.
- Footer offices -> "A Donkey Ideas product". Signup/signin out of the sitemap. Dead SearchAction removed.
- Homepage font: the never-loaded "Inter Tight" -> the Inter you already load.

## Checks run
- Web typecheck (`tsc --noEmit`): clean before and after.
- Apple verifier: 10-case test with a forged certificate chain.
- Handle trigger: local Postgres with your schema, 9 test signups.
- Phone nav: rendered at 375px, no horizontal overflow, menu works.
- Not run here: `next build` (Windows-only build binaries) and the mobile typecheck. Run both locally.
