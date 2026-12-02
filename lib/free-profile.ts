import type { CardSocialLinks } from '@/types/smart-cards';

export const FREE_DIGITAL_BATCH_NAME = 'FREE_DIGITAL';
export const MAX_PROFILES_PER_ACCOUNT = 5;

export const LEGACY_FREE_BATCH_NAMES = new Set<string>([
  FREE_DIGITAL_BATCH_NAME,
  'SELF_INDIVIDUAL',
]);

export interface FreeProfileCardSignal {
  id?: string | null;
  batch_name?: string | null;
  is_free_profile?: boolean | null;
}

export interface FreeProfileOrderSignal {
  source_card_id?: string | null;
  is_from_free_profile?: boolean | null;
  status?: string | null;
}

export interface FreeProfileConversionMetrics {
  freeProfilesCreated: number;
  cardOrderRequests: number;
  convertedFreeProfiles: number;
  conversionRate: number;
}

/**
 * Identifies whether a card represents a free digital profile (either via the
 * dedicated column, batch_name, or social_links fallback before migration).
 */
export function isFreeDigitalProfile(
  card?: FreeProfileCardSignal | null,
  socialLinks?: CardSocialLinks | null
): boolean {
  if (card?.is_free_profile === true) return true;
  if (card?.batch_name && LEGACY_FREE_BATCH_NAMES.has(card.batch_name)) return true;
  if (socialLinks?.is_free_profile === true) return true;
  return false;
}

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function toAsciiDigits(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const arIdx = ARABIC_INDIC_DIGITS.indexOf(ch);
    if (arIdx !== -1) {
      out += String(arIdx);
      continue;
    }
    const faIdx = PERSIAN_DIGITS.indexOf(ch);
    if (faIdx !== -1) {
      out += String(faIdx);
      continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Normalizes Egyptian mobile numbers (supports Arabic-Indic/Persian digits,
 * 01XXXXXXXXX, 201XXXXXXXXX, +201XXXXXXXXX, 00201XXXXXXXXX) to canonical `01XXXXXXXXX`,
 * or preserves clean international numbers (10-15 digits as `+<digits>`).
 */
export function normalizeEgyptianPhoneSimple(raw: string | null | undefined): string | null {
  const ascii = toAsciiDigits((raw || '').trim());
  if (!ascii) return null;

  const hasPlus = ascii.startsWith('+');
  let digits = ascii.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Canonical Egyptian mobile: 01[0125]XXXXXXXX
  if (/^201[0125]\d{8}$/.test(digits)) {
    return `0${digits.slice(2)}`;
  }
  if (/^1[0125]\d{8}$/.test(digits)) {
    return `0${digits}`;
  }
  if (/^01[0125]\d{8}$/.test(digits)) {
    return digits;
  }

  // Reject malformed Egyptian-looking numbers
  if (digits.startsWith('01') || digits.startsWith('201')) {
    return null;
  }

  if (digits.length >= 10 && digits.length <= 15) {
    return hasPlus || !digits.startsWith('0') ? `+${digits}` : digits;
  }

  return null;
}

export function buildFreeProfileSlug(fullName: string, code: string, suffixNum?: number): string {
  const ascii = fullName
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36);

  const suffix = suffixNum ?? Math.floor(100 + Math.random() * 900);
  if (ascii.length >= 2) {
    return `${ascii}-${suffix}`;
  }
  return `profile-${code.toLowerCase()}-${suffix}`;
}

/**
 * Computes Phase 0 admin funnel counters:
 * - `freeProfilesCreated`: total free digital profiles
 * - `cardOrderRequests`: non-cancelled order requests linked to free profiles
 * - `convertedFreeProfiles`: distinct free profile cards with >=1 non-cancelled request
 * - `conversionRate`: percentage rounded to 1 decimal place, capped at 100%, 0 when denominator is 0
 */
export function computeFreeProfileConversionMetrics(params: {
  cards: Array<FreeProfileCardSignal & { socialLinks?: CardSocialLinks | null }>;
  orderRequests: FreeProfileOrderSignal[];
}): FreeProfileConversionMetrics {
  const freeCardIds = new Set<string>();

  for (const card of params.cards) {
    if (card.id && isFreeDigitalProfile(card, card.socialLinks)) {
      freeCardIds.add(card.id);
    }
  }

  const freeProfilesCreated = freeCardIds.size;
  const convertedCardIds = new Set<string>();
  let cardOrderRequests = 0;

  for (const req of params.orderRequests) {
    if (req.status === 'cancelled') continue;
    const belongsToFree =
      req.is_from_free_profile === true ||
      (req.source_card_id ? freeCardIds.has(req.source_card_id) : false);

    if (!belongsToFree) continue;

    cardOrderRequests++;
    if (req.source_card_id && freeCardIds.has(req.source_card_id)) {
      convertedCardIds.add(req.source_card_id);
    }
  }

  const convertedFreeProfiles = convertedCardIds.size;
  if (freeProfilesCreated === 0) {
    return {
      freeProfilesCreated: 0,
      cardOrderRequests,
      convertedFreeProfiles: 0,
      conversionRate: 0,
    };
  }

  const rawRate = (convertedFreeProfiles / freeProfilesCreated) * 100;
  const boundedRate = Math.min(100, Math.max(0, Math.round(rawRate * 10) / 10));

  return {
    freeProfilesCreated,
    cardOrderRequests,
    convertedFreeProfiles,
    conversionRate: boundedRate,
  };
}

export function buildOrderCardWhatsAppMessage(params: {
  requesterName: string;
  requesterPhone: string;
  sourceSlug?: string | null;
  requestCode?: string;
  requesterNote?: string | null;
}): string {
  const lines = [
    'أهلاً فريق KUWI، عايز أطلب كارت KUWI الذكي الخاص بيا.',
    `الاسم: ${params.requesterName.trim()}`,
    `الموبايل: ${params.requesterPhone.trim()}`,
  ];

  if (params.sourceSlug) {
    lines.push(`رابط البروفايل المجاني: /c/${params.sourceSlug.trim()}`);
  }
  if (params.requestCode) {
    lines.push(`رقم الطلب: #${params.requestCode}`);
  }
  if (params.requesterNote && params.requesterNote.trim()) {
    lines.push(`ملاحظة: ${params.requesterNote.trim()}`);
  }

  return lines.join('\n');
}
