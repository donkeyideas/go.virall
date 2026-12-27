import { getAppearance } from '@/lib/appearance';
import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { SettingsClient } from './settings-client';
import { getPublicPlans } from '../../../lib/actions/admin/plans';
import { getCheckoutOptions } from '@/lib/actions/billing';

export default async function SettingsPage() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userId = user!.id;
  const admin = createAdminClient();

  const [profileRes, platformsRes, subscriptionRes] = await Promise.all([
    admin
      .from('users')
      .select('display_name, handle, email, bio, timezone, theme, mission, notification_prefs, avatar_url')
      .eq('id', userId)
      .single(),
    admin
      .from('platform_accounts_safe')
      .select('id, platform, platform_username, follower_count, sync_status')
      .eq('user_id', userId),
    admin
      .from('subscriptions')
      .select('tier, status, current_period_end, cancel_at_period_end')
      .eq('user_id', userId)
      .eq('status', 'active')
      .single(),
  ]);

  const profile = profileRes.data;
  const platforms = platformsRes.data ?? [];
  // The billing UI shows "ends on" when status is 'canceling'; derive it from the real flag.
  const subscription = subscriptionRes.data
    ? {
        tier: subscriptionRes.data.tier,
        status: subscriptionRes.data.cancel_at_period_end ? 'canceling' : subscriptionRes.data.status,
        current_period_end: subscriptionRes.data.current_period_end,
      }
    : null;

  // Read theme from the layout-level query as fallback
  const { data: themeRow } = await admin
    .from('users')
    .select('theme')
    .eq('id', userId)
    .single();
  const theme = 'neon-editorial';
  const appearance = await getAppearance(admin, userId, profile?.theme ?? themeRow?.theme);

  const plans = await getPublicPlans();
  const upgradePlan = plans.find((p) => p.tier === 'creator') ?? plans[1];
  const checkout = await getCheckoutOptions('creator').catch(() => null);

  return (
    <SettingsClient
      profile={profile}
      platforms={platforms}
      subscription={subscription}
      theme={theme}
      appearance={appearance}
      upgradePlan={upgradePlan ? { name: upgradePlan.name, price: upgradePlan.priceMonthly, priceYearly: upgradePlan.stripePriceYearly && upgradePlan.priceYearly > 0 ? upgradePlan.priceYearly : null, features: upgradePlan.features, tier: upgradePlan.tier, trialDays: checkout?.trialDays ?? 0 } : undefined}
    />
  );
}
