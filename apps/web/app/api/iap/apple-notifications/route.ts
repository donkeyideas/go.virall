import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@govirall/db/admin';
import {
  AppleJwsError,
  type AppleTransaction,
  txTag,
  verifyAppleJws,
  verifyAppleTransaction,
} from '@/lib/apple-jws';
import { applyAppleTransaction } from '@/lib/apple-subscription';
import { track } from '@/lib/track';

/**
 * POST /api/iap/apple-notifications
 *
 * App Store Server Notifications V2. Set this URL for both Production and
 * Sandbox in App Store Connect > App > App Information > App Store Server Notifications:
 *   https://www.govirall.com/api/iap/apple-notifications
 *
 * Public by design: authenticity comes from Apple's signature on signedPayload,
 * verified against Apple Root CA - G3. Apple retries anything that isn't 2xx,
 * so we return 200 for events we can't act on and 5xx only for our own failures.
 */

type NotificationPayload = {
  notificationType: string;
  subtype?: string;
  notificationUUID: string;
  data?: {
    bundleId?: string;
    environment?: string;
    signedTransactionInfo?: string;
    signedRenewalInfo?: string;
  };
};

type RenewalInfo = { autoRenewStatus?: 0 | 1; originalTransactionId?: string };

export async function POST(req: NextRequest) {
  let body: { signedPayload?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad json' }, { status: 400 });
  }

  let note: NotificationPayload;
  let tx: AppleTransaction | null = null;
  let renewal: RenewalInfo | null = null;
  try {
    note = verifyAppleJws<NotificationPayload>(body.signedPayload ?? '');
    if (note.data?.signedTransactionInfo) tx = verifyAppleTransaction(note.data.signedTransactionInfo);
    if (note.data?.signedRenewalInfo) renewal = verifyAppleJws<RenewalInfo>(note.data.signedRenewalInfo);
  } catch (err) {
    if (err instanceof AppleJwsError) {
      console.warn('[apple-notifications] rejected:', err.message);
      return NextResponse.json({ error: 'invalid signature' }, { status: 400 });
    }
    throw err;
  }

  const type = note.notificationType;
  if (type === 'TEST' || !tx) {
    console.info('[apple-notifications]', type, note.subtype ?? '', 'no transaction to apply');
    return NextResponse.json({ ok: true });
  }

  const admin = createAdminClient();

  // Find the user: appAccountToken (set by app builds after 1.6.1), else the
  // originalTransactionId saved when the purchase was first validated.
  let userId: string | null = null;
  if (tx.appAccountToken) {
    const { data } = await admin.from('users').select('id').eq('id', tx.appAccountToken).maybeSingle();
    userId = data?.id ?? null;
  }
  if (!userId) {
    const { data } = await admin
      .from('subscriptions')
      .select('user_id')
      .eq('rc_customer_id', tx.originalTransactionId)
      .maybeSingle();
    userId = data?.user_id ?? null;
  }
  if (!userId) {
    // Purchase never reached /iap/validate (the app will retry it on next launch).
    console.warn('[apple-notifications] no user for transaction', { type, tx: txTag(tx.originalTransactionId) });
    return NextResponse.json({ ok: true, matched: false });
  }

  const autoRenewOff = renewal?.autoRenewStatus === 0;
  let statusOverride: 'past_due' | 'canceled' | undefined;
  switch (type) {
    case 'DID_FAIL_TO_RENEW':
      // In a billing grace period Apple keeps access on; otherwise mark past due.
      statusOverride = note.subtype === 'GRACE_PERIOD' ? undefined : 'past_due';
      break;
    case 'EXPIRED':
    case 'GRACE_PERIOD_EXPIRED':
    case 'REFUND':
    case 'REVOKE':
      statusOverride = 'canceled';
      break;
    default:
      // SUBSCRIBED, DID_RENEW, DID_CHANGE_RENEWAL_STATUS, DID_CHANGE_RENEWAL_PREF,
      // OFFER_REDEEMED, RENEWAL_EXTENDED, REFUND_REVERSED...: status follows the
      // transaction's own expiry and revocation dates.
      statusOverride = undefined;
  }

  try {
    const result = await applyAppleTransaction(admin, userId, tx, {
      cancelAtPeriodEnd: autoRenewOff,
      statusOverride,
    });
    console.info('[apple-notifications] applied', { type, subtype: note.subtype, tx: txTag(tx.originalTransactionId), tier: result.tier });
    if (statusOverride === 'canceled') void track(userId, 'subscription_canceled', { source: 'apple', type }, { device: 'server' }, admin);
    else if (statusOverride === 'past_due') void track(userId, 'payment_failed', { source: 'apple' }, { device: 'server' }, admin);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[apple-notifications] failed to apply', type, err);
    return NextResponse.json({ error: 'apply failed' }, { status: 500 });
  }
}
