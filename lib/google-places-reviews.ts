export interface PlaceRecentReview {
  authorName: string;
  rating: number;
  relativeTime: string;
  publishTime: string | null;
  text: string;
}

export interface PlaceDetailsSnapshot {
  placeId: string;
  placeName: string;
  rating: number | null;
  reviewCount: number;
  recentReviews: PlaceRecentReview[];
  fetchedAt: string;
}

export interface BaselineComparisonMetrics {
  ratingDelta: number | null;
  reviewCountDelta: number;
  daysSinceBaseline: number;
  avgNewReviewsPerDay: number;
}

export type FetchGooglePlaceReviewsResult =
  | {
      ok: true;
      snapshot: PlaceDetailsSnapshot;
    }
  | {
      ok: false;
      code: 'NO_API_KEY' | 'INVALID_PLACE_ID' | 'QUOTA_EXCEEDED' | 'UPSTREAM_ERROR';
      errorAr: string;
    };

export const DEFAULT_PLACES_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
export const DEFAULT_PLACES_DAILY_QUOTA = 200;
export const PLACE_REFRESH_COOLDOWN_SECONDS = 900;

const PLACE_ID_REGEX = /^[A-Za-z0-9_-]{10,120}$/;

export function isValidPlaceIdFormat(placeId: string | null | undefined): boolean {
  const trimmed = (placeId || '').trim();
  return PLACE_ID_REGEX.test(trimmed);
}

export function isCacheFresh(
  expiresAtIso: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!expiresAtIso) return false;
  const expMs = new Date(expiresAtIso).getTime();
  if (Number.isNaN(expMs)) return false;
  return expMs > nowMs;
}

export function parseGooglePlacesV1Response(
  raw: unknown,
  fallbackPlaceId: string
): PlaceDetailsSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    id?: unknown;
    displayName?: { text?: unknown } | null;
    rating?: unknown;
    userRatingCount?: unknown;
    reviews?: unknown;
  };

  const placeId =
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallbackPlaceId.trim();
  const placeName =
    obj.displayName && typeof obj.displayName.text === 'string' && obj.displayName.text.trim()
      ? obj.displayName.text.trim().slice(0, 120)
      : 'نشاط على خرائط جوجل';

  let rating: number | null = null;
  if (typeof obj.rating === 'number' && Number.isFinite(obj.rating)) {
    const clamped = Math.min(5, Math.max(0, obj.rating));
    rating = Math.round(clamped * 100) / 100;
  }

  const reviewCount =
    typeof obj.userRatingCount === 'number' && Number.isFinite(obj.userRatingCount)
      ? Math.max(0, Math.round(obj.userRatingCount))
      : 0;

  const recentReviews: PlaceRecentReview[] = [];
  if (Array.isArray(obj.reviews)) {
    for (const item of obj.reviews.slice(0, 5)) {
      if (!item || typeof item !== 'object') continue;
      const rev = item as {
        rating?: unknown;
        relativePublishTimeDescription?: unknown;
        publishTime?: unknown;
        text?: { text?: unknown } | null;
        originalText?: { text?: unknown } | null;
        authorAttribution?: { displayName?: unknown } | null;
      };

      const authorNameRaw =
        rev.authorAttribution && typeof rev.authorAttribution.displayName === 'string'
          ? rev.authorAttribution.displayName.trim()
          : '';
      const authorName = (authorNameRaw || 'عميل').slice(0, 80);

      const revRatingRaw = typeof rev.rating === 'number' && Number.isFinite(rev.rating) ? rev.rating : 5;
      const revRating = Math.min(5, Math.max(1, Math.round(revRatingRaw)));

      const relativeTime =
        typeof rev.relativePublishTimeDescription === 'string'
          ? rev.relativePublishTimeDescription.trim().slice(0, 60)
          : '';

      const publishTime =
        typeof rev.publishTime === 'string' && rev.publishTime.trim()
          ? rev.publishTime.trim()
          : null;

      const textVal =
        (rev.text && typeof rev.text.text === 'string' ? rev.text.text : '') ||
        (rev.originalText && typeof rev.originalText.text === 'string'
          ? rev.originalText.text
          : '');
      const text = textVal.replace(/\s+/g, ' ').trim().slice(0, 500);

      recentReviews.push({
        authorName,
        rating: revRating,
        relativeTime,
        publishTime,
        text,
      });
    }
  }

  return {
    placeId,
    placeName,
    rating,
    reviewCount,
    recentReviews,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Fetches read-only rating, review count, and up to 5 recent reviews from
 * the official Google Places API v1. Zero scraping. Key is server-side only.
 */
export async function fetchGooglePlaceReviewsReadOnly(params: {
  placeId: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
  languageCode?: string;
}): Promise<FetchGooglePlaceReviewsResult> {
  const placeId = (params.placeId || '').trim();
  if (!isValidPlaceIdFormat(placeId)) {
    return {
      ok: false,
      code: 'INVALID_PLACE_ID',
      errorAr: 'معرف المكان (Place ID) غير متاح أو غير صالح لهذا الكارت.',
    };
  }

  const apiKey = (params.apiKey ?? process.env.GOOGLE_PLACES_API_KEY ?? '').trim();
  if (!apiKey) {
    return {
      ok: false,
      code: 'NO_API_KEY',
      errorAr:
        'مفتاح GOOGLE_PLACES_API_KEY غير مضاف على السيرفر — لا يمكن جلب التقييمات الحية حالياً.',
    };
  }

  const fetchImpl = params.fetchImpl || fetch;
  const lang = (params.languageCode || 'ar').trim();

  try {
    const res = await fetchImpl(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=${encodeURIComponent(lang)}`,
      {
        method: 'GET',
        headers: {
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'id,displayName,rating,userRatingCount,reviews',
        },
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      }
    );

    if (res.status === 429) {
      return {
        ok: false,
        code: 'QUOTA_EXCEEDED',
        errorAr: 'تم الوصول للحد اليومي لطلبات Google Places API — يتم عرض آخر نسخة محفوظة.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        code: 'UPSTREAM_ERROR',
        errorAr: `تعذر جلب التقييمات من Google Places API (رمز ${res.status}).`,
      };
    }

    const json = (await res.json()) as unknown;
    const snapshot = parseGooglePlacesV1Response(json, placeId);
    if (!snapshot) {
      return {
        ok: false,
        code: 'UPSTREAM_ERROR',
        errorAr: 'تعذر قراءة بيانات المكان من استجابة Google Places API.',
      };
    }

    return { ok: true, snapshot };
  } catch {
    return {
      ok: false,
      code: 'UPSTREAM_ERROR',
      errorAr: 'تعذر الاتصال بخدمة Google Places API مؤقتاً.',
    };
  }
}

export function computeBaselineComparison(params: {
  baselineRating: number | null;
  baselineReviewCount: number;
  baselineCapturedAt: string;
  currentRating: number | null;
  currentReviewCount: number;
  nowMs?: number;
}): BaselineComparisonMetrics {
  const nowMs = params.nowMs ?? Date.now();
  const capturedMs = new Date(params.baselineCapturedAt).getTime();
  const elapsedDaysRaw = Number.isNaN(capturedMs)
    ? 1
    : Math.max(0, (nowMs - capturedMs) / 86_400_000);
  const daysSinceBaseline = Math.max(1, Math.floor(elapsedDaysRaw) || 1);

  const reviewCountDelta = Math.round(params.currentReviewCount) - Math.round(params.baselineReviewCount);

  let ratingDelta: number | null = null;
  if (
    typeof params.baselineRating === 'number' &&
    Number.isFinite(params.baselineRating) &&
    typeof params.currentRating === 'number' &&
    Number.isFinite(params.currentRating)
  ) {
    ratingDelta = Math.round((params.currentRating - params.baselineRating) * 100) / 100;
  }

  const avgNewReviewsPerDay = Number(
    (Math.max(0, reviewCountDelta) / Math.max(1, daysSinceBaseline)).toFixed(2)
  );

  return {
    ratingDelta,
    reviewCountDelta,
    daysSinceBaseline,
    avgNewReviewsPerDay,
  };
}
