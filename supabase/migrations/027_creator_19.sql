-- 027: Creator becomes $19/month or $149/year on the web.
-- First create the two prices in Stripe (see PRICING-NOTES.md), then paste
-- their ids below. The block refuses to run with the placeholders still in,
-- so the site can never show $19 while checkout still charges $29.
-- Run via Supabase Dashboard > SQL Editor.

do $$
declare
  monthly_id text := 'PASTE_MONTHLY_PRICE_ID';  -- e.g. price_1Qabc...
  yearly_id  text := 'PASTE_YEARLY_PRICE_ID';   -- e.g. price_1Qxyz...
begin
  if monthly_id not like 'price\_%' or yearly_id not like 'price\_%' then
    raise exception 'Paste your two Stripe price ids (they start with price_) before running this.';
  end if;

  update public.subscription_plans
  set price_monthly = 1900,
      price_yearly = 14900,
      stripe_price_monthly = monthly_id,
      stripe_price_yearly = yearly_id
  where tier = 'creator';
end $$;

select tier, price_monthly, price_yearly, stripe_price_monthly, stripe_price_yearly
from public.subscription_plans where tier = 'creator';
