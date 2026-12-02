import { validateSafeExternalUrl } from '@/lib/url-safety';

// Safe encoder/decoder for storing optional Restaurant Menu URL
// inside loyalty_programs.reward_terms alongside loyalty_programs.menu_url.

const MENU_MARKER_REGEX = /\s*\[\[MENU_URL:(https?:\/\/[^\]]+)\]\]\s*/i;

export function parseRewardTermsAndMenu(
  rawRewardTerms?: string | null,
  explicitMenuUrl?: string | null
): {
  terms: string;
  menuUrl: string;
} {
  const input = (rawRewardTerms || '').trim();
  const match = input.match(MENU_MARKER_REGEX);
  const candidate = (explicitMenuUrl || '').trim() || match?.[1]?.trim() || '';
  const safeMenu = sanitizeMenuUrl(candidate);
  const terms = input.replace(MENU_MARKER_REGEX, '').trim();
  return { terms, menuUrl: safeMenu };
}

export function sanitizeMenuUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  const check = validateSafeExternalUrl(trimmed);
  return check.ok ? check.url.slice(0, 350) : '';
}

export function validateMenuUrl(rawUrl?: string | null): {
  ok: boolean;
  url: string;
  error?: string;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { ok: true, url: '' };
  }
  const check = validateSafeExternalUrl(trimmed);
  if (!check.ok) {
    return { ok: false, url: '', error: check.error };
  }
  return { ok: true, url: check.url.slice(0, 350) };
}

export function encodeRewardTermsAndMenu(
  terms: string,
  rawMenuUrl?: string | null
): string {
  const cleanTerms = terms.replace(MENU_MARKER_REGEX, '').trim().slice(0, 200);
  const safeMenu = sanitizeMenuUrl(rawMenuUrl);
  if (!safeMenu) return cleanTerms;
  return `${cleanTerms} [[MENU_URL:${safeMenu}]]`.trim();
}
