import { handleRoute, parseBody, ApiError } from '@/app/api/_lib/handler';
import { z } from 'zod';
import { createAdminClient } from '@govirall/db/admin';
import { AppleJwsError, looksLikeJws, txTag, verifyAppleTransaction } from '@/lib/apple-jws';
import { AppleLinkError, applyAppleTransaction } from '@/lib/apple-subscription';
import { deviceFrom, track } from '@/lib/track';

/**
 * POST /api/iap/validate
 *
 * The app sends StoreKit 2's signed transaction (a JWS). We verify Apple's
 * signature locally, check the bundle id and product, and only then activate.
 * The app must call finishTransaction only after this returns success.
 *
 * Accepts `signedTransaction` (current app) or `transactionId` (app builds up to
 * 1.6.1, which already put the JWS in that field), so the build in the store
 * starts working as soon as this deploys.
 */
const ValidateInput = z
  .object({
    signedTransaction: z.string().min(1).optional(),
    transactionId: z.string().min(1).optional(),
  })
  .refine((v) => v.signedTransaction || v.transactionId, { message: 'signedTransaction is required' });

export const POST = handleRoute(async ({ req, userId }) => {
  const body = await parseBody(req, ValidateInput);
  const jws = body.signedTransaction ?? body.transactionId ?? '';

  if (!looksLikeJws(jws)) {
    // Android purchase tokens land here. Google Play Billing isn't wired yet,
    // and the Android paywall no longer offers a purchase.
    throw ApiError.badRequest('This purchase type is not supported yet. Nothing was charged on our side.');
  }

  let tx;
  try {
    tx = verifyAppleTransaction(jws);
  } catch (err) {
    if (err instanceof AppleJwsError) {
      console.warn('[iap/validate] rejected transaction:', err.message);
      throw ApiError.badRequest('We could not verify this purchase with Apple.');
    }
    throw err;
  }

  if (tx.appAccountToken && tx.appAccountToken.toLowerCase() !== userId.toLowerCase()) {
    throw ApiError.forbidden('This purchase was made from a different Go Virall account.');
  }

  try {
    const admin = createAdminClient();
    const result = await applyAppleTransaction(admin, userId, tx);
    console.info('[iap/validate] ok', { tx: txTag(tx.originalTransactionId), env: tx.environment, tier: result.tier });
    if (result.tier && result.tier !== 'free') {
      void track(userId, 'subscribed', { tier: result.tier, source: 'apple', product: tx.productId, env: tx.environment }, deviceFrom(req.headers), admin);
    }
    return { success: true, tier: result.tier, expiresAt: tx.expiresDate ? new Date(tx.expiresDate).toISOString() : null };
  } catch (err) {
    if (err instanceof AppleLinkError) throw ApiError.conflict(err.message);
    throw err;
  }
});
