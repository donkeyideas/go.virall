import { X509Certificate, createVerify, createHash } from 'node:crypto';

/**
 * Verifies a JWS signed by the App Store (StoreKit 2 transactions and
 * App Store Server Notifications V2) without any App Store Connect API key.
 *
 * Apple puts the certificate chain in the JWS header (x5c): leaf, Apple WWDR
 * intermediate, Apple Root CA - G3. We check that the chain links up, that the
 * root is exactly Apple Root CA - G3 (pinned by SHA-256 fingerprint), that the
 * leaf and intermediate carry Apple's marker extensions, and that the payload
 * signature verifies with the leaf key.
 */

// SHA-256 fingerprint of Apple Root CA - G3 (https://www.apple.com/certificateauthority/).
// Override with APPLE_ROOT_CA_G3_SHA256 if Apple ever rotates it.
const APPLE_ROOT_G3_SHA256 = (
  process.env.APPLE_ROOT_CA_G3_SHA256 ??
  '63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79'
).toUpperCase();

// DER encodings of Apple's marker OIDs.
// 1.2.840.113635.100.6.11.1  (App Store receipt signing leaf)
const OID_LEAF = Buffer.from([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x63, 0x64, 0x06, 0x0b, 0x01]);
// 1.2.840.113635.100.6.2.1   (Apple WWDR intermediate)
const OID_INTERMEDIATE = Buffer.from([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x63, 0x64, 0x06, 0x02, 0x01]);

export class AppleJwsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppleJwsError';
  }
}

function b64urlJson<T>(part: string): T {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as T;
  } catch {
    throw new AppleJwsError('Malformed JWS segment');
  }
}

function derCert(b64: string): X509Certificate {
  try {
    return new X509Certificate(Buffer.from(b64, 'base64'));
  } catch {
    throw new AppleJwsError('Malformed certificate in x5c');
  }
}

function validAt(cert: X509Certificate, at: Date) {
  return new Date(cert.validFrom) <= at && at <= new Date(cert.validTo);
}

export function looksLikeJws(value: string | null | undefined): value is string {
  return !!value && value.split('.').length === 3 && value.startsWith('ey');
}

/**
 * Returns the verified payload. Throws AppleJwsError on anything suspicious.
 * Certificate validity is checked at the payload's signedDate, as Apple's own
 * library does, falling back to now.
 */
export function verifyAppleJws<T = Record<string, unknown>>(jws: string): T {
  if (!looksLikeJws(jws)) throw new AppleJwsError('Not a JWS');
  const [h, p, s] = jws.split('.');
  const header = b64urlJson<{ alg?: string; x5c?: string[] }>(h);
  if (header.alg !== 'ES256') throw new AppleJwsError('Unexpected algorithm');
  if (!Array.isArray(header.x5c) || header.x5c.length !== 3) {
    throw new AppleJwsError('Expected a 3-certificate chain');
  }

  const [leaf, intermediate, root] = header.x5c.map(derCert);

  const fp = root.fingerprint256.toUpperCase();
  if (fp !== APPLE_ROOT_G3_SHA256) throw new AppleJwsError('Root is not Apple Root CA - G3');
  if (!root.verify(root.publicKey)) throw new AppleJwsError('Root is not self-signed');
  if (!intermediate.verify(root.publicKey)) throw new AppleJwsError('Intermediate not signed by root');
  if (!leaf.verify(intermediate.publicKey)) throw new AppleJwsError('Leaf not signed by intermediate');
  if (!intermediate.raw.includes(OID_INTERMEDIATE)) throw new AppleJwsError('Intermediate missing Apple marker');
  if (!leaf.raw.includes(OID_LEAF)) throw new AppleJwsError('Leaf missing Apple marker');

  const payload = b64urlJson<T & { signedDate?: number }>(p);
  const at = payload.signedDate ? new Date(payload.signedDate) : new Date();
  for (const c of [leaf, intermediate, root]) {
    if (!validAt(c, at)) throw new AppleJwsError('Certificate not valid at signing time');
  }

  const ok = createVerify('SHA256')
    .update(`${h}.${p}`)
    .verify({ key: leaf.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  if (!ok) throw new AppleJwsError('Bad signature');

  return payload;
}

/** Fields we use from a StoreKit 2 JWSTransactionDecodedPayload. */
export type AppleTransaction = {
  transactionId: string;
  originalTransactionId: string;
  bundleId: string;
  productId: string;
  purchaseDate: number;
  expiresDate?: number;
  revocationDate?: number;
  appAccountToken?: string;
  environment?: 'Production' | 'Sandbox';
  type?: string;
  signedDate?: number;
};

export const APPLE_BUNDLE_ID = process.env.APPLE_BUNDLE_ID ?? 'com.govirall.app';

export const APPLE_PRODUCT_TO_TIER: Record<string, 'creator' | 'pro' | 'agency'> = {
  'com.govirall.creator.monthly': 'creator',
  'com.govirall.creator.yearly': 'creator',
  'com.govirall.pro.monthly': 'pro',
  'com.govirall.pro.yearly': 'pro',
  'com.govirall.agency.monthly': 'agency',
  'com.govirall.agency.yearly': 'agency',
};

/** Verifies a signed transaction and checks it belongs to this app and a known product. */
export function verifyAppleTransaction(jws: string): AppleTransaction {
  const tx = verifyAppleJws<AppleTransaction>(jws);
  if (tx.bundleId !== APPLE_BUNDLE_ID) throw new AppleJwsError('Transaction is for another app');
  if (!APPLE_PRODUCT_TO_TIER[tx.productId]) throw new AppleJwsError(`Unknown product ${tx.productId}`);
  return tx;
}

/** Stable short hash for logs, so raw transaction ids don't end up in log search. */
export function txTag(id: string) {
  return createHash('sha256').update(id).digest('hex').slice(0, 10);
}
