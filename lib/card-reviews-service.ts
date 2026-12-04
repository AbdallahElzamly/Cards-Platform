import 'server-only';

import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  DEFAULT_PLACES_CACHE_TTL_MS,
  DEFAULT_PLACES_DAILY_QUOTA,
  PLACE_REFRESH_COOLDOWN_SECONDS,
  computeBaselineComparison,
  fetchGooglePlaceReviewsReadOnly,
  isCacheFresh,
  isValidPlaceIdFormat,
} from '@/lib/google-places-reviews';
import {
  CardPlaceReviewsCache,
  CardReviewBaseline,
  CardReviewsBundle,
} from '@/types/smart-cards';

function isMissingPhaseBTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    Boolean(err.message?.includes('card_review_baselines')) ||
    Boolean(err.message?.includes('card_place_reviews_cache'))
  );
}

function getDailyQuotaLimit(): number {
  const raw = Number(process.env.GOOGLE_PLACES_DAILY_QUOTA || DEFAULT_PLACES_DAILY_QUOTA);
  if (!Number.isFinite(raw) || raw < 10) return DEFAULT_PLACES_DAILY_QUOTA;
  return Math.min(5000, Math.round(raw));
}

export function assembleCardReviewsBundle(params: {
  placeId: string | null;
  placeName: string | null;
  baseline: CardReviewBaseline | null;
  cache: CardPlaceReviewsCache | null;
  fromCache?: boolean;
  noticeAr?: string | null;
  migrationPending?: boolean;
}): CardReviewsBundle {
  const apiConfigured = Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim());
  const baseline = params.baseline;
  const cache = params.cache;

  const current = cache
    ? {
        rating: cache.rating !== null && cache.rating !== undefined ? Number(cache.rating) : null,
        reviewCount: cache.review_count || 0,
        recentReviews: Array.isArray(cache.recent_reviews) ? cache.recent_reviews : [],
        fetchedAt: cache.fetched_at,
        expiresAt: cache.expires_at,
        fromCache: params.fromCache ?? true,
      }
    : null;

  const comparison =
    baseline && current
      ? computeBaselineComparison({
          baselineRating:
            baseline.baseline_rating !== null && baseline.baseline_rating !== undefined
              ? Number(baseline.baseline_rating)
              : null,
          baselineReviewCount: baseline.baseline_review_count || 0,
          baselineCapturedAt: baseline.captured_at,
          currentRating: current.rating,
          currentReviewCount: current.reviewCount,
        })
      : null;

  return {
    placeId: params.placeId || baseline?.place_id || cache?.place_id || null,
    placeName: cache?.place_name || baseline?.place_name || params.placeName || null,
    baseline,
    current,
    comparison,
    apiConfigured,
    migrationPending: params.migrationPending,
    noticeAr: params.noticeAr || null,
  };
}

/**
 * Captures an immutable "before signing" baseline snapshot on first link.
 * Never overwrites an existing real baseline.
 */
export async function captureInitialReviewBaselineIfMissing(params: {
  cardId: string;
  placeId?: string | null;
  placeName?: string | null;
  capturedBy?: string | null;
}): Promise<{ captured: boolean; migrationPending?: boolean }> {
  if (!params.cardId) return { captured: false };

  try {
    const admin = getSupabaseAdmin();
    const { data: existing, error: existErr } = await admin
      .from('card_review_baselines')
      .select('id, source_provider')
      .eq('card_id', params.cardId)
      .maybeSingle();

    if (existErr) {
      if (isMissingPhaseBTable(existErr)) {
        return { captured: false, migrationPending: true };
      }
      return { captured: false };
    }

    if (existing && existing.source_provider !== 'unavailable') {
      // Immutable baseline already recorded — do not overwrite
      return { captured: false };
    }

    const placeId = (params.placeId || '').trim();
    const fallbackName = (params.placeName || '').trim() || null;

    let baselineRating: number | null = null;
    let baselineReviewCount = 0;
    let resolvedPlaceName = fallbackName;
    let provider: CardReviewBaseline['source_provider'] = 'unavailable';

    if (isValidPlaceIdFormat(placeId) && process.env.GOOGLE_PLACES_API_KEY?.trim()) {
      const quota = await consumeRateLimit({
        scope: 'google_places_api_daily',
        targetId: 'global',
        maxRequests: getDailyQuotaLimit(),
        windowSeconds: 86400,
      });

      if (quota.allowed) {
        const live = await fetchGooglePlaceReviewsReadOnly({ placeId });
        if (live.ok) {
          baselineRating = live.snapshot.rating;
          baselineReviewCount = live.snapshot.reviewCount;
          resolvedPlaceName = live.snapshot.placeName || fallbackName;
          provider = 'google_places_api';

          const now = Date.now();
          const expiresAt = new Date(now + DEFAULT_PLACES_CACHE_TTL_MS).toISOString();
          await admin.from('card_place_reviews_cache').upsert(
            {
              card_id: params.cardId,
              place_id: placeId,
              place_name: resolvedPlaceName,
              rating: baselineRating,
              review_count: baselineReviewCount,
              recent_reviews: live.snapshot.recentReviews,
              source_provider: 'google_places_api',
              fetched_at: new Date(now).toISOString(),
              expires_at: expiresAt,
            },
            { onConflict: 'card_id' }
          );
        }
      }
    }

    if (existing && existing.source_provider === 'unavailable') {
      if (provider === 'google_places_api') {
        await admin
          .from('card_review_baselines')
          .update({
            place_id: placeId || null,
            place_name: resolvedPlaceName,
            baseline_rating: baselineRating,
            baseline_review_count: baselineReviewCount,
            source_provider: provider,
            captured_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
        return { captured: true };
      }
      return { captured: false };
    }

    const { error: insertErr } = await admin.from('card_review_baselines').insert({
      card_id: params.cardId,
      place_id: placeId || null,
      place_name: resolvedPlaceName,
      baseline_rating: baselineRating,
      baseline_review_count: baselineReviewCount,
      source_provider: provider,
      captured_by: params.capturedBy || null,
      captured_at: new Date().toISOString(),
    });

    return { captured: !insertErr };
  } catch (err) {
    console.error('captureInitialReviewBaselineIfMissing error:', err);
    return { captured: false };
  }
}

/**
 * Returns cached Google Places reviews snapshot, refreshing server-side only when
 * expired or explicitly requested (and within per-card cooldown + daily quota).
 */
export async function getOrRefreshCardReviews(params: {
  cardId: string;
  placeId?: string | null;
  placeName?: string | null;
  forceRefresh?: boolean;
  actorUserId?: string | null;
}): Promise<CardReviewsBundle> {
  const admin = getSupabaseAdmin();
  const cleanPlaceId = (params.placeId || '').trim() || null;
  const fallbackName = (params.placeName || '').trim() || null;

  let baseline: CardReviewBaseline | null = null;
  let cache: CardPlaceReviewsCache | null = null;
  let migrationPending = false;

  try {
    const [baseRes, cacheRes] = await Promise.all([
      admin
        .from('card_review_baselines')
        .select('*')
        .eq('card_id', params.cardId)
        .maybeSingle(),
      admin
        .from('card_place_reviews_cache')
        .select('*')
        .eq('card_id', params.cardId)
        .maybeSingle(),
    ]);

    if (isMissingPhaseBTable(baseRes.error) || isMissingPhaseBTable(cacheRes.error)) {
      migrationPending = true;
    } else {
      baseline = (baseRes.data as CardReviewBaseline | null) || null;
      cache = (cacheRes.data as CardPlaceReviewsCache | null) || null;
    }
  } catch {
    migrationPending = true;
  }

  if (migrationPending) {
    return assembleCardReviewsBundle({
      placeId: cleanPlaceId,
      placeName: fallbackName,
      baseline: null,
      cache: null,
      migrationPending: true,
      noticeAr: 'يلزم تطبيق تحديث قاعدة البيانات (Phase B) لحفظ خط الأساس وتخزين التقييمات مؤقتاً.',
    });
  }

  const effectivePlaceId = cleanPlaceId || cache?.place_id || baseline?.place_id || null;

  if (!params.forceRefresh && cache && isCacheFresh(cache.expires_at)) {
    return assembleCardReviewsBundle({
      placeId: effectivePlaceId,
      placeName: fallbackName,
      baseline,
      cache,
      fromCache: true,
    });
  }

  if (!effectivePlaceId || !isValidPlaceIdFormat(effectivePlaceId)) {
    return assembleCardReviewsBundle({
      placeId: effectivePlaceId,
      placeName: fallbackName,
      baseline,
      cache,
      fromCache: true,
      noticeAr: 'أضف رابط مكان يحتوي على Google Place ID لعرض التقييمات والمقارنة.',
    });
  }

  if (!process.env.GOOGLE_PLACES_API_KEY?.trim()) {
    return assembleCardReviewsBundle({
      placeId: effectivePlaceId,
      placeName: fallbackName,
      baseline,
      cache,
      fromCache: true,
      noticeAr: cache
        ? 'مفتاح GOOGLE_PLACES_API_KEY غير مضاف — يتم عرض آخر قراءة محفوظة.'
        : 'مفتاح GOOGLE_PLACES_API_KEY غير مضاف في إعدادات السيرفر بعد.',
    });
  }

  if (params.forceRefresh) {
    const cooldown = await consumeRateLimit({
      scope: 'places_refresh_card',
      targetId: params.cardId,
      maxRequests: 1,
      windowSeconds: PLACE_REFRESH_COOLDOWN_SECONDS,
    });
    if (!cooldown.allowed) {
      return assembleCardReviewsBundle({
        placeId: effectivePlaceId,
        placeName: fallbackName,
        baseline,
        cache,
        fromCache: true,
        noticeAr: 'تم التحديث مؤخراً — يرجى الانتظار 15 دقيقة قبل التحديث اليدوي مرة أخرى.',
      });
    }
  }

  const dailyQuota = await consumeRateLimit({
    scope: 'google_places_api_daily',
    targetId: 'global',
    maxRequests: getDailyQuotaLimit(),
    windowSeconds: 86400,
  });

  if (!dailyQuota.allowed) {
    return assembleCardReviewsBundle({
      placeId: effectivePlaceId,
      placeName: fallbackName,
      baseline,
      cache,
      fromCache: true,
      noticeAr: 'تم الوصول للحد اليومي لطلبات Google Places API — يتم عرض النسخة المخزنة مؤقتاً.',
    });
  }

  const live = await fetchGooglePlaceReviewsReadOnly({ placeId: effectivePlaceId });
  if (!live.ok) {
    return assembleCardReviewsBundle({
      placeId: effectivePlaceId,
      placeName: fallbackName,
      baseline,
      cache,
      fromCache: true,
      noticeAr: live.errorAr,
    });
  }

  const now = Date.now();
  const fetchedAt = new Date(now).toISOString();
  const expiresAt = new Date(now + DEFAULT_PLACES_CACHE_TTL_MS).toISOString();

  const updatedCacheRow: CardPlaceReviewsCache = {
    card_id: params.cardId,
    place_id: effectivePlaceId,
    place_name: live.snapshot.placeName || fallbackName,
    rating: live.snapshot.rating,
    review_count: live.snapshot.reviewCount,
    recent_reviews: live.snapshot.recentReviews,
    source_provider: 'google_places_api',
    fetched_at: fetchedAt,
    expires_at: expiresAt,
  };

  await admin
    .from('card_place_reviews_cache')
    .upsert(updatedCacheRow, { onConflict: 'card_id' });

  // If no real baseline exists yet, record it immutably now
  if (!baseline || baseline.source_provider === 'unavailable') {
    const newBaselinePayload = {
      card_id: params.cardId,
      place_id: effectivePlaceId,
      place_name: live.snapshot.placeName || fallbackName,
      baseline_rating: live.snapshot.rating,
      baseline_review_count: live.snapshot.reviewCount,
      source_provider: 'google_places_api' as const,
      captured_by: params.actorUserId || null,
      captured_at: fetchedAt,
    };

    if (baseline && baseline.source_provider === 'unavailable') {
      const { data: updatedBase } = await admin
        .from('card_review_baselines')
        .update(newBaselinePayload)
        .eq('id', baseline.id)
        .select('*')
        .maybeSingle();
      if (updatedBase) baseline = updatedBase as CardReviewBaseline;
    } else {
      const { data: insertedBase } = await admin
        .from('card_review_baselines')
        .insert(newBaselinePayload)
        .select('*')
        .maybeSingle();
      if (insertedBase) baseline = insertedBase as CardReviewBaseline;
    }
  }

  return assembleCardReviewsBundle({
    placeId: effectivePlaceId,
    placeName: live.snapshot.placeName || fallbackName,
    baseline,
    cache: updatedCacheRow,
    fromCache: false,
  });
}
