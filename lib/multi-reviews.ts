import { ReviewPlatform, ReviewPlatformLink } from '@/types/smart-cards';
import { validateSafeExternalUrl } from '@/lib/url-safety';

export const REVIEW_POLICY_NOTE_AR =
  'سياسة الشفافية في KUWI: جميع منصات التقييم التي تختار تفعيلها تظهر للعميل بنفس الحجم والأولوية ليختار منها بحرية كاملة. يُمنع منعاً باتاً تصفية التقييمات أو توجيه العملاء غير الراضين بعيداً عن منصات التقييم.';

export const REVIEW_PLATFORM_LABELS_AR: Record<ReviewPlatform, string> = {
  google: 'خرائط جوجل',
  facebook: 'فيسبوك',
  tripadvisor: 'تريب أدفايزور',
  other: 'منصة تقييم أخرى',
};

export function getDefaultReviewLinks(fallbackGoogleUrl?: string | null): ReviewPlatformLink[] {
  const safeGoogle = validateSafeExternalUrl(fallbackGoogleUrl);
  return [
    {
      id: 'google',
      platform: 'google',
      label: REVIEW_PLATFORM_LABELS_AR.google,
      url: safeGoogle.ok ? safeGoogle.url : '',
      enabled: Boolean(safeGoogle.ok),
    },
    {
      id: 'facebook',
      platform: 'facebook',
      label: REVIEW_PLATFORM_LABELS_AR.facebook,
      url: '',
      enabled: false,
    },
    {
      id: 'tripadvisor',
      platform: 'tripadvisor',
      label: REVIEW_PLATFORM_LABELS_AR.tripadvisor,
      url: '',
      enabled: false,
    },
    {
      id: 'other',
      platform: 'other',
      label: 'منصة إضافية',
      url: '',
      enabled: false,
    },
  ];
}

/**
 * Normalizes multi-platform review links with strict URL safety and equal visual prominence.
 * Zero rating pre-filters, zero negative-routing logic, Google is default primary entry.
 */
export function normalizeReviewLinks(
  links: ReviewPlatformLink[] | undefined | null,
  fallbackGoogleUrl?: string | null
): ReviewPlatformLink[] {
  const base = getDefaultReviewLinks(fallbackGoogleUrl);
  if (!Array.isArray(links) || links.length === 0) {
    return base;
  }

  const byPlatform = new Map<ReviewPlatform, ReviewPlatformLink>();
  for (const item of base) {
    byPlatform.set(item.platform, item);
  }

  for (const raw of links) {
    if (!raw || (raw.platform !== 'google' && raw.platform !== 'facebook' && raw.platform !== 'tripadvisor' && raw.platform !== 'other')) {
      continue;
    }
    const urlCheck = validateSafeExternalUrl(raw.url);
    const defaultLabel = REVIEW_PLATFORM_LABELS_AR[raw.platform];
    const customLabel =
      raw.platform === 'other' && typeof raw.label === 'string' && raw.label.trim()
        ? raw.label.trim().slice(0, 40)
        : defaultLabel;

    byPlatform.set(raw.platform, {
      id: raw.platform,
      platform: raw.platform,
      label: customLabel,
      url: urlCheck.ok ? urlCheck.url : '',
      enabled: Boolean(raw.enabled && urlCheck.ok),
    });
  }

  // Always return deterministic order with Google default first; equal prominence at render time
  return (['google', 'facebook', 'tripadvisor', 'other'] as ReviewPlatform[]).map(
    (p) => byPlatform.get(p)!
  );
}

export function getActivePublicReviewLinks(
  links: ReviewPlatformLink[] | undefined | null,
  fallbackGoogleUrl?: string | null
): ReviewPlatformLink[] {
  return normalizeReviewLinks(links, fallbackGoogleUrl).filter(
    (item) => item.enabled && Boolean(item.url)
  );
}
