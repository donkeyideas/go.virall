# Phase 3b + Phase 4: finishing the loop, opening the register

## Phase 3 leftovers

**Reminders that actually remind (C5).**
- "Plan it" now sends a reminder at the planned time: a push (tap opens the post with the caption), or an email if the app isn't installed. Endpoint: `/api/cron/reminders`.
- The app's Compose gets three times to choose from: today 6pm, tomorrow 9am, tomorrow 6pm.

**Scheduler.** `.github/workflows/cron.yml` runs on GitHub Actions for free:
- reminders every 15 minutes
- account and competitor sync every hour

This gets around Vercel Hobby's once-a-day limit. It needs one repo secret, `CRON_SECRET`.

**Outlier radar (C6).**
- Adding a competitor now fetches their profile and posts right away, and the hourly sync refreshes them daily.
- Audience shows "What's working for others": their posts doing 2x+ their own normal, with a link to the post.
- The Morning Brief mentions any post doing 2.5x+ in the last 4 days.
- Also fixed: the Audience page asked for competitor columns that didn't exist, so the competitor list was always empty.

**Removed what wasn't real.**
- Audience Quality Score and "Who to collab with" were read from tables nothing writes to. They're replaced by your real best posts (vs your normal) and the radar.
- The six notification toggles that never sent anything are gone.

**Media kit page.**
- Settings > Media kit. Write a one-liner, bio, contact, booking link and rates.
- The public page `/kit/<handle>` fills in followers, engagement, 30-day growth and top posts live.
- Also fixed: the public media-kit API checked a column that doesn't exist, and PATCH accepted any field.

**Invoices send for real.**
- "Email to brand" emails the invoice. It comes from "<you> via Go Virall", and replies go to you.
- If the email can't go out, nothing changes and the error says so.
- "Mark as sent" is there for invoices you deliver yourself.

**Timing in your time zone (C8).** The Viral Score timing check used UTC, so a 6pm New York post scored 45. It scores 80 now.

## Phase 4

**Trial.**
- First-time subscribers get a free trial (7 days; set `TRIAL_DAYS` to change it, 0 turns it off).
- The card is saved first (Stripe SetupIntent), and only then is a trialing subscription created. Nobody trials without a card, and nobody is charged before the trial ends.
- One trial per person (`users.trial_used_at`, plus any past Stripe or Apple subscription).

**Annual.**
- A Monthly/Yearly toggle on Settings > Billing and a "save X%" line on the pricing page.
- Both appear only once a yearly Stripe price exists: either fill "Stripe price yearly" in Admin > Billing for Creator, or set `STRIPE_PRICE_CREATOR_YEARLY`.
- Prices come from `subscription_plans`, so the checkout now shows the real plan and price. It used to say "Subscribe to Pro, $29/month" for Creator.

**Plan carried through.**
- Pricing "Start 7-day free trial" goes to signup, then onboarding, then checkout opens by itself.
- If you're already signed in, it goes straight to checkout.
- The web limit prompt also opens checkout directly.

**Paywall in the app.**
- Hitting a free limit opens the paywall and says which limit (AI generations, strategist messages, accounts).
- Counted as `paywall_viewed` with source "limit".

**Lifecycle emails** (lib/lifecycle.ts). Each is sent once per subscription or invoice (`email_log`):
- subscribed / trial started
- trial ending: Stripe's `customer.subscription.trial_will_end`, 3 days before
- payment failed: `invoice.payment_failed`
- win-back: 7 to 21 days after a plan ends, still on Free. Respects the new "Emails about your plan" toggle.

## You need to
1. Run migration 026.
2. Add the repo secret `CRON_SECRET` on GitHub (Settings > Secrets and variables > Actions), same value as in Vercel.
3. In the Stripe webhook, add the event `customer.subscription.trial_will_end`.
4. Optional: create a yearly Creator price in Stripe and paste its id into Admin > Billing.
5. iPhone trial: in App Store Connect, add a 1-week free Introductory Offer to the Creator subscriptions. I can't set that from code.
6. New app build (same as Phase 3) for the reminder times and the paywall-on-limit.

## Still your call
- The price: still $29 a month. The audit suggested $19 a month or $149 a year, one plan, the same on web and iPhone. Change it in Stripe, App Store Connect and Admin > Billing when you decide.
- A price test needs a few hundred paywall views first; the funnel page shows those now.
