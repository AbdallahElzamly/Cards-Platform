import crypto from 'crypto';

const ACTIVATION_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function resolvePepper(explicitPepper?: string): string {
  return (
    explicitPepper ||
    process.env.ACTIVATION_CODE_PEPPER ||
    process.env.LOYALTY_PEPPER ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'kuwi-local-dev-pepper'
  );
}

/**
 * Generates a single-use secret activation code formatted as KW-XXXX-XXXX.
 */
export function generateSecretActivationCode(): string {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += ACTIVATION_ALPHABET.charAt(bytes[i] % ACTIVATION_ALPHABET.length);
  }
  return `KW-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/**
 * Normalizes a secret activation code by removing separators and uppercasing.
 */
export function normalizeActivationCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Returns a non-sensitive masked hint like KW-****-7K9P for admin/UI display.
 */
export function formatActivationCodeHint(raw: string): string {
  const norm = normalizeActivationCode(raw);
  const last4 = norm.slice(-4) || '****';
  return `KW-****-${last4}`;
}

/**
 * Computes an HMAC-SHA256 hex digest of the normalized activation code.
 */
export function hashActivationCode(raw: string, explicitPepper?: string): string {
  const normalized = normalizeActivationCode(raw);
  const pepper = resolvePepper(explicitPepper);
  return crypto.createHmac('sha256', pepper).update(normalized).digest('hex');
}

/**
 * Constant-time verification of a candidate activation code against a stored HMAC-SHA256 hex hash.
 */
export function verifyActivationCodeHash(
  candidateRaw: string,
  expectedHash: string,
  explicitPepper?: string
): boolean {
  if (!candidateRaw || !expectedHash) return false;
  const normalized = normalizeActivationCode(candidateRaw);
  if (normalized.length < 6) return false;

  const actualHex = hashActivationCode(normalized, explicitPepper);
  const actualBuf = Buffer.from(actualHex, 'hex');
  const expectedBuf = Buffer.from(expectedHash.trim().toLowerCase(), 'hex');

  if (actualBuf.length === 0 || actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
