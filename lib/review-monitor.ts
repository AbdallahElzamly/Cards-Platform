export interface ReviewDeltaResult {
  delta: number;
  direction: 'up' | 'down' | 'same' | 'initial';
  notificationAr: string;
}

export type ReviewCountFetchResult =
  | {
      mode: 'google_places_api';
      available: true;
      reviewCount: number;
      placeDisplayName?: string;
    }
  | {
      mode: 'manual_stub';
      available: false;
      reasonAr: string;
    };

/**
 * Pure review count change notification computer.
 */
export function computeReviewDelta(
  previousCount: number | null | undefined,
  currentCount: number
): ReviewDeltaResult {
  const safeCurrent = Math.max(0, Math.round(currentCount));
  if (previousCount === null || previousCount === undefined || Number.isNaN(previousCount)) {
    return {
      delta: 0,
      direction: 'initial',
      notificationAr: `تم تسجيل أول قراءة لعدد التقييمات: ${safeCurrent} تقييم.`,
    };
  }

  const safePrev = Math.max(0, Math.round(previousCount));
  const delta = safeCurrent - safePrev;

  if (delta > 0) {
    return {
      delta,
      direction: 'up',
      notificationAr: `إشعار تغيير: زاد عدد التقييمات بمقدار +${delta} (${safeCurrent} إجمالي).`,
    };
  }

  if (delta < 0) {
    return {
      delta,
      direction: 'down',
      notificationAr: `تحديث العدد: نقص العدد بمقدار ${Math.abs(delta)} (${safeCurrent} إجمالي).`,
    };
  }

  return {
    delta: 0,
    direction: 'same',
    notificationAr: `لا يوجد تغيير في عدد التقييمات حتى الآن (${safeCurrent}).`,
  };
}

export function isValidGooglePlaceId(placeId: string | null | undefined): boolean {
  const trimmed = (placeId || '').trim();
  return /^[A-Za-z0-9_-]{10,120}$/.test(trimmed);
}

/**
 * Queries ONLY allowed official APIs (Google Places API v1 with FieldMask) when configured.
 * Zero scraping of Google Maps pages; cleanly returns stub mode when no API key is configured.
 */
export async function fetchAllowedReviewCount(params: {
  placeId?: string | null;
}): Promise<ReviewCountFetchResult> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const placeId = (params.placeId || '').trim();

  if (!apiKey) {
    return {
      mode: 'manual_stub',
      available: false,
      reasonAr:
        'مفتاح GOOGLE_PLACES_API_KEY غير مضاف في البيئة — النظام شغّال حالياً بوضع تسجيل القراءات اليدوي (Stub) بدون أي كشط للمواقع.',
    };
  }

  if (!isValidGooglePlaceId(placeId)) {
    return {
      mode: 'manual_stub',
      available: false,
      reasonAr: 'أدخل Google Place ID صحيح لقراءة العدد من Google Places API الرسمي.',
    };
  }

  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        method: 'GET',
        headers: {
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'displayName,userRatingCount',
        },
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      return {
        mode: 'manual_stub',
        available: false,
        reasonAr: `تعذر جلب العدد من Google Places API (رمز ${res.status}). يمكنك استخدام وضع التسجيل التجريبي حالياً.`,
      };
    }

    const data = (await res.json()) as {
      userRatingCount?: number;
      displayName?: { text?: string };
    };

    if (typeof data.userRatingCount !== 'number') {
      return {
        mode: 'manual_stub',
        available: false,
        reasonAr: 'الاستجابة من API لم تتضمن حقل userRatingCount لهذا المكان.',
      };
    }

    return {
      mode: 'google_places_api',
      available: true,
      reviewCount: data.userRatingCount,
      placeDisplayName: data.displayName?.text,
    };
  } catch {
    return {
      mode: 'manual_stub',
      available: false,
      reasonAr: 'حدث تعذر في الاتصال بـ Google Places API. استخدم القراءة اليدوية مؤقتاً.',
    };
  }
}
