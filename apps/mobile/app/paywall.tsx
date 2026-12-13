import { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTokens, isGlass, isEditorial, isNeumorphic } from '@/lib/theme';
import { useIAPSubscription } from '@/lib/useIAPSubscription';
import { TIER_TO_PRODUCTS, APPLE_SUBSCRIPTIONS_URL } from '@/lib/iap';
import { api } from '@/lib/api';
import { ThemedCard } from '@/components/ui/ThemedCard';
import { IconX, IconCheck, IconCrown, IconShield } from '@/components/icons/Icons';

const PLAN_FEATURES: Record<string, string[]> = {
  creator: [
    'Up to 10 accounts',
    'Unlimited analyses',
    'Unlimited content generations',
    'Full AI strategist access',
    'Audience intelligence',
    'Revenue tracking',
  ],
  // Only list what the product does today.
  pro: [
    'Up to 20 accounts',
    'Unlimited analyses',
    'Unlimited content generations',
    'Full AI strategist access',
    'Audience intelligence',
    'Revenue tracking',
  ],
  agency: [
    'Unlimited accounts',
    'Unlimited analyses',
    'Unlimited content generations',
    'Full AI strategist access',
    'Audience intelligence',
    'Revenue tracking',
  ],
};

type PlanKey = 'creator' | 'pro' | 'agency';

export default function PaywallScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const iap = useIAPSubscription();

  const [selectedPlan, setSelectedPlan] = useState<PlanKey>('creator');
  const [interval, setInterval] = useState<'monthly' | 'yearly'>('monthly');

  const fg = isGlass(t) ? t.fg : isEditorial(t) ? t.ink : t.fg;
  const muted = t.muted;
  const accent = isGlass(t) ? t.violet : isEditorial(t) ? t.ink : '#7c3aed';

  // Opened because a free limit was hit (lib/api.ts): say which one.
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const reasonLine = reason === 'aiMessages'
    ? "You've used today's free strategist messages."
    : reason === 'contentGens'
    ? "You've used this month's free AI generations."
    : reason === 'platforms'
    ? "You've reached the free plan's account limit."
    : reason
    ? "You've hit a free plan limit."
    : null;

  // Funnel: count paywall opens (best effort).
  useEffect(() => {
    api.post('/events', { event: 'paywall_viewed', properties: { source: reason ? 'limit' : 'app', resource: reason ?? null } }).catch(() => {});
  }, [reason]);

  useEffect(() => {
    if (iap.connected) {
      iap.fetchSubscriptions();
    }
  }, [iap.connected]);

  // There is no agency yearly product in the store; selecting it used to spin forever.
  useEffect(() => {
    if (selectedPlan === 'agency' && interval === 'yearly') setInterval('monthly');
  }, [selectedPlan, interval]);

  const isAndroid = Platform.OS === 'android';
  const productId = `com.govirall.${selectedPlan}.${interval}`;
  const product = iap.getSubscription(productId);
  // react-native-iap 15: displayPrice is the store's formatted local price.
  const priceString = product?.displayPrice
    || (product?.price != null ? `$${Number(product.price).toFixed(2)}` : null);

  // Yearly saving from the real store prices (it was hardcoded at 20%).
  const priceOf = (id: string) => {
    const p = iap.getSubscription(id)?.price;
    return p != null ? Number(p) : null;
  };
  const m = priceOf(`com.govirall.${selectedPlan}.monthly`);
  const y = priceOf(`com.govirall.${selectedPlan}.yearly`);
  const yearlySave = m && y && m * 12 > y ? Math.round((1 - y / (m * 12)) * 100) : null;

  const handlePurchase = useCallback(async () => {
    if (!product) {
      Alert.alert('Subscription Unavailable', 'Subscriptions are loading. Please try again.');
      return;
    }
    await iap.purchase(productId);
  }, [product, productId, iap.purchase]);

  const handleRestore = useCallback(async () => {
    await iap.restorePurchases();
  }, [iap.restorePurchases]);

  const plans: Array<{ key: PlanKey; name: string }> = [
    { key: 'creator', name: 'Creator' },
    { key: 'pro', name: 'Pro' },
    { key: 'agency', name: 'Agency' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: isGlass(t) ? '#0a0618' : t.bg }}>
      {/* Close button */}
      <Pressable
        onPress={() => router.back()}
        style={{
          position: 'absolute',
          top: insets.top + 12,
          right: 16,
          zIndex: 10,
          width: 36,
          height: 36,
          borderRadius: 18,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: isGlass(t) ? 'rgba(255,255,255,0.08)' : isEditorial(t) ? t.surfaceAlt : 'rgba(0,0,0,0.06)',
        }}
      >
        <IconX size={18} color={muted} />
      </Pressable>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <IconCrown size={40} color={accent} />
          <Text style={{
            fontSize: 28, fontWeight: '700', color: fg, fontFamily: t.fontDisplay,
            marginTop: 12, textAlign: 'center',
          }}>
            {reasonLine ? 'Keep going with Creator' : 'Unlock Your Full Potential'}
          </Text>
          {reasonLine ? (
            <Text style={{ fontSize: 15, color: fg, fontFamily: t.fontBodyBold, marginTop: 8, textAlign: 'center' }}>{reasonLine}</Text>
          ) : null}
          <Text style={{
            fontSize: 14, color: muted, fontFamily: t.fontBody,
            marginTop: 8, textAlign: 'center', lineHeight: 20,
          }}>
            Connect more accounts, unlimited AI content, and advanced analytics.
          </Text>
        </View>

        {/* Interval toggle */}
        <View style={{
          flexDirection: 'row', alignSelf: 'center',
          borderRadius: isNeumorphic(t) ? 16 : isEditorial(t) ? 2 : 14,
          overflow: 'hidden', marginBottom: 20,
          backgroundColor: isGlass(t) ? 'rgba(255,255,255,0.04)' : isEditorial(t) ? t.surfaceAlt : t.surface,
          ...(isNeumorphic(t) ? t.shadowOutSm.inner : {}),
          ...(isEditorial(t) ? { borderWidth: 1.5, borderColor: t.ink } : {}),
        }}>
          {(['monthly', 'yearly'] as const).map((int) => (
            <Pressable
              key={int}
              onPress={() => setInterval(int)}
              style={{
                paddingHorizontal: 24, paddingVertical: 10,
                backgroundColor: interval === int ? (isEditorial(t) ? t.ink : '#7c3aed') : 'transparent',
              }}
            >
              <Text style={{
                fontSize: 13, fontWeight: interval === int ? '700' : '500',
                fontFamily: t.fontBody,
                color: interval === int ? (isEditorial(t) ? t.bg : '#fff') : muted,
              }}>
                {int === 'monthly' ? 'Monthly' : yearlySave ? `Yearly (Save ${yearlySave}%)` : 'Yearly'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Plan selector pills */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20, justifyContent: 'center' }}>
          {plans.map((plan) => (
            <Pressable
              key={plan.key}
              onPress={() => setSelectedPlan(plan.key)}
              style={{
                paddingHorizontal: 18, paddingVertical: 10,
                borderRadius: isNeumorphic(t) ? 16 : isEditorial(t) ? 2 : 12,
                ...(selectedPlan === plan.key
                  ? isEditorial(t)
                    ? { backgroundColor: t.ink, borderWidth: 1.5, borderColor: t.ink }
                    : { backgroundColor: '#7c3aed' }
                  : isEditorial(t)
                  ? { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: t.ink }
                  : isNeumorphic(t)
                  ? { backgroundColor: t.surface, ...t.shadowOutSm.outer }
                  : { backgroundColor: 'rgba(255,255,255,0.04)' }),
              }}
            >
              <Text style={{
                fontSize: 14, fontWeight: selectedPlan === plan.key ? '700' : '500',
                fontFamily: t.fontBody,
                color: selectedPlan === plan.key ? (isEditorial(t) ? t.bg : '#fff') : muted,
              }}>
                {plan.name}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Price display */}
        <View style={{ alignItems: 'center', marginBottom: 24 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: accent, fontFamily: t.fontBody, marginBottom: 6, letterSpacing: 0.5 }}>
            {selectedPlan.charAt(0).toUpperCase() + selectedPlan.slice(1)} Plan
          </Text>
          {priceString ? (
            <>
              <Text style={{ fontSize: 42, fontWeight: '800', color: fg, fontFamily: t.fontDisplay }}>
                {priceString}
              </Text>
              <Text style={{ fontSize: 14, color: muted, fontFamily: t.fontBody, marginTop: 4 }}>
                per {interval === 'monthly' ? 'month' : 'year'} — auto-renewable
              </Text>
            </>
          ) : (
            <ActivityIndicator size="small" color={accent} />
          )}
        </View>

        {/* Features list */}
        <ThemedCard padding={20} style={{ marginBottom: 20 }}>
          <Text style={{
            fontSize: 10, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase',
            color: muted, fontFamily: t.fontBody, marginBottom: 14,
          }}>
            What you get
          </Text>
          {(PLAN_FEATURES[selectedPlan] ?? []).map((feature, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <View style={{
                width: 22, height: 22, borderRadius: 11,
                justifyContent: 'center', alignItems: 'center',
                backgroundColor: 'rgba(34,197,94,0.15)',
              }}>
                <IconCheck size={12} color="#22c55e" strokeWidth={3} />
              </View>
              <Text style={{ fontSize: 14, color: fg, fontFamily: t.fontBody, flex: 1 }}>
                {feature}
              </Text>
            </View>
          ))}
        </ThemedCard>

        {/* Subscribe button */}
        <Pressable
          onPress={handlePurchase}
          disabled={iap.purchasing || isAndroid}
          style={{
            height: 54,
            borderRadius: isNeumorphic(t) ? 18 : isEditorial(t) ? 2 : 16,
            justifyContent: 'center', alignItems: 'center',
            marginBottom: 12,
            opacity: iap.purchasing || isAndroid ? 0.5 : 1,
            backgroundColor: isEditorial(t) ? t.ink : '#7c3aed',
          }}
        >
          {iap.purchasing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: '700', fontFamily: t.fontBody, color: '#fff' }}>
              {isAndroid
                ? 'Not available in the Android app yet'
                : `Subscribe to ${selectedPlan.charAt(0).toUpperCase() + selectedPlan.slice(1)}`}
            </Text>
          )}
        </Pressable>

        {isAndroid && (
          <Text style={{ fontSize: 13, color: muted, fontFamily: t.fontBody, textAlign: 'center', lineHeight: 19, marginBottom: 8 }}>
            Already have a plan? It works here when you sign in with the same account.
          </Text>
        )}

        {/* Restore purchases */}
        {Platform.OS === 'ios' && (
          <Pressable onPress={handleRestore} style={{ alignItems: 'center', paddingVertical: 12 }}>
            <Text style={{ fontSize: 13, color: accent, fontFamily: t.fontBody, fontWeight: '500' }}>
              Restore Purchases
            </Text>
          </Pressable>
        )}

        {/* Legal */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8, marginBottom: 8 }}>
          <IconShield size={12} color={muted} />
          <Text style={{ fontSize: 11, color: muted, fontFamily: t.fontBody }}>
            Secure purchase via {Platform.OS === 'ios' ? 'App Store' : 'Google Play'}
          </Text>
        </View>
        <Text style={{ fontSize: 10, color: muted, fontFamily: t.fontBody, textAlign: 'center', lineHeight: 16, opacity: 0.7 }}>
          {priceString ? `${priceString}/${interval === 'monthly' ? 'month' : 'year'}. ` : ''}Payment charged to your {Platform.OS === 'ios' ? 'Apple ID' : 'Google'} account. Subscriptions auto-renew unless cancelled at least 24 hours before the end of the current period.
        </Text>

        {/* Terms and Privacy */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 12, marginBottom: 8 }}>
          <Pressable onPress={() => Linking.openURL('https://www.govirall.com/terms')}>
            <Text style={{ fontSize: 11, color: accent, fontFamily: t.fontBody, textDecorationLine: 'underline' }}>
              Terms of Use
            </Text>
          </Pressable>
          <Pressable onPress={() => Linking.openURL('https://www.govirall.com/privacy')}>
            <Text style={{ fontSize: 11, color: accent, fontFamily: t.fontBody, textDecorationLine: 'underline' }}>
              Privacy Policy
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
