import crypto from 'node:crypto';

export interface GeneratedApiKey {
  plaintext: string;
  prefix: string;
  hash: string;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim(), 'utf8').digest('hex');
}

/**
 * Generates a high-entropy KUWI API token (`kuwi_live_...`).
 * Only the SHA-256 hash and non-secret prefix are ever persisted to Supabase.
 */
export function generateApiKey(): GeneratedApiKey {
  const tokenHex = crypto.randomBytes(24).toString('hex');
  const plaintext = `kuwi_live_${tokenHex}`;
  const prefix = plaintext.slice(0, 16);
  const hash = hashApiKey(plaintext);
  return { plaintext, prefix, hash };
}

export function isValidApiKeyFormat(raw: string | null | undefined): boolean {
  const trimmed = (raw || '').trim();
  return /^kuwi_live_[a-f0-9]{48}$/i.test(trimmed);
}
