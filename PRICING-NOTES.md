# Pricing: $19 / $149 on the web, more in the apps

## The model
- **Web:** Creator costs $19/month or $149/year (35% off), with a 7-day free trial for first-timers.
- **Apps:** the same plan costs more, to cover Apple's and Google's cut. LinkedIn, Spotify and Tinder work the same way.
- **The pricing page and FAQ** say so plainly: subscribe on the web and it works in the app too. Saying that outside the app is fine.
- **Inside the app there's no "cheaper on the web" link.**
  - Apple allows that link only in the US, and the commission on purchases through it is still being decided in court.
  - Google's US link-out program has its own fees.
  - Charging more in-app with no link is allowed everywhere. We can add a US-only link later if it's worth it.

## Store prices (set in App Store Connect / Play Console)
Apple Small Business Program (15% on your first $1M a year; free to join, apply if you haven't):
- Creator monthly: **$22.99** (you keep about $19.54)
- Creator yearly: **$179.99** (you keep about $153)

Without the Small Business Program Apple takes 30% in year one. You'd need $27.99 / $214.99 to keep the same.

Google Play: subscriptions are 10% plus a 5% billing fee in the US since June 2026, so the same $22.99 / $179.99 works. The Android paywall is still off (Phase 0) until Play Billing is wired up.

The app paywall now works out the yearly saving from the real store prices. It used to be hardcoded at 20%.

## Steps
1. **Stripe** > Product catalog > your Creator product > Add another price:
   - $19.00, recurring, monthly. Copy its id (`price_...`).
   - $149.00, recurring, yearly. Copy its id.
   Leave the old $29 price alone; nobody is on it, and archiving it can wait.
2. Paste both ids into migration 027 and run it. It refuses to run with the placeholders still in.
3. **App Store Connect** > your app > Subscriptions > Creator monthly / yearly > Subscription Prices: set $22.99 and $179.99 for the US and let Apple fill other countries. Optional: a 1-week free Introductory Offer.
4. Deploy (build, merge, push).

## Safety
The web checkout reads the amount from the Stripe price itself. If the plans table ever says one number and Stripe another, the checkout shows (and charges) Stripe's number.
