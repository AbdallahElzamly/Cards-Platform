import { CardProduct } from '@/types/smart-cards';

export function isGoogleReviewCard(product?: CardProduct | string | null): boolean {
  return product === 'review';
}

export function isPersonalCard(product?: CardProduct | string | null): boolean {
  return !product || product === 'business';
}

export interface CardTypeMeta {
  product: CardProduct;
  labelAr: string;
  shortLabelAr: string;
  supportsGoogleReview: boolean;
  supportsPersonalProfile: boolean;
  badgeClass: string;
}

export function getCardTypeMeta(product?: CardProduct | string | null): CardTypeMeta {
  if (product === 'review') {
    return {
      product: 'review',
      labelAr: 'كارت تقييم جوجل (نشاط تجاري)',
      shortLabelAr: 'كارت تقييم جوجل',
      supportsGoogleReview: true,
      supportsPersonalProfile: true,
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
    };
  }
  if (product === 'loyalty') {
    return {
      product: 'loyalty',
      labelAr: 'كارت ولاء مطاعم وكافيهات',
      shortLabelAr: 'ولاء مطاعم',
      supportsGoogleReview: false,
      supportsPersonalProfile: false,
      badgeClass: 'bg-[#7C3AED]/20 text-[#C8B8FF] border-[#7C3AED]/45',
    };
  }
  return {
    product: 'business',
    labelAr: 'كارت شخصي / أعمال',
    shortLabelAr: 'كارت شخصي',
    supportsGoogleReview: false,
    supportsPersonalProfile: true,
    badgeClass: 'bg-[#C8FF2E]/15 text-[#C8FF2E] border-[#C8FF2E]/35',
  };
}

export function sanitizeVisibleFieldsForCardType(
  fields: Record<string, boolean> | undefined | null,
  product?: CardProduct | string | null
): Record<string, boolean> {
  const next: Record<string, boolean> = { ...(fields || {}) };
  if (!isGoogleReviewCard(product)) {
    delete next.google_review_url;
  }
  return next;
}
