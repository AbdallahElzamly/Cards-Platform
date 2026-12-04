'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  computeReviewDelta,
  fetchAllowedReviewCount,
  isValidGooglePlaceId,
} from '@/lib/review-monitor';
import { generateReviewReplyDraft } from '@/lib/review-reply-ai';
import { getOrRefreshCardReviews } from '@/lib/card-reviews-service';
import { checkCardFeaturePermission } from '@/lib/permissions-service';
import {
  CardReviewsBundle,
  ReviewCountSnapshot,
  ReviewReplyDraft,
  ReviewReplyLanguage,
  ReviewReplyTone,
  parseSocialLinks,
} from '@/types/smart-cards';

async function getAuthorizedCard(cardId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'يجب تسجيل الدخول أولاً.' as const, user: null, card: null };
  }

  const { data: card } = await supabaseAdmin
    .from('cards')
    .select('id, owner_id, batch_name')
    .eq('id', cardId)
    .maybeSingle();

  if (!card) {
    return { error: 'البطاقة غير موجودة.' as const, user: null, card: null };
  }

  let authorized =
    (card.owner_id && card.owner_id === user.id) || isSuperAdminEmail(user.email);

  if (!authorized && user.email && card.batch_name && card.batch_name !== 'SELF_INDIVIDUAL') {
    const { data: company } = await supabaseAdmin
      .from('companies')
      .select('id')
      .eq('batch_name', card.batch_name)
      .ilike('contact_email', user.email.trim())
      .maybeSingle();
    if (company) authorized = true;
  }

  if (!authorized) {
    return { error: 'غير مصرح لك بالوصول لهذه البطاقة.' as const, user: null, card: null };
  }

  return { error: null, user, card };
}

function isMissingTableOrCol(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205'
  );
}

export async function getReviewMonitorDataAction(cardId: string): Promise<{
  success: boolean;
  snapshots: ReviewCountSnapshot[];
  drafts: ReviewReplyDraft[];
  migrationPending: boolean;
  apiConfigured: boolean;
}> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return {
      success: false,
      snapshots: [],
      drafts: [],
      migrationPending: false,
      apiConfigured: Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim()),
    };
  }

  let migrationPending = false;
  let snapshots: ReviewCountSnapshot[] = [];
  let drafts: ReviewReplyDraft[] = [];

  try {
    const snapRes = await supabaseAdmin
      .from('review_count_snapshots')
      .select('*')
      .eq('card_id', cardId)
      .order('checked_at', { ascending: false })
      .limit(12);

    if (snapRes.error) {
      if (isMissingTableOrCol(snapRes.error)) migrationPending = true;
    } else {
      snapshots = (snapRes.data || []) as ReviewCountSnapshot[];
    }

    const draftRes = await supabaseAdmin
      .from('review_reply_drafts')
      .select('*')
      .eq('card_id', cardId)
      .order('created_at', { ascending: false })
      .limit(12);

    if (draftRes.error) {
      if (isMissingTableOrCol(draftRes.error)) migrationPending = true;
    } else {
      drafts = (draftRes.data || []) as ReviewReplyDraft[];
    }
  } catch {
    migrationPending = true;
  }

  return {
    success: true,
    snapshots,
    drafts,
    migrationPending,
    apiConfigured: Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim()),
  };
}

export async function checkReviewCountSnapshotAction(
  cardId: string,
  payload: { placeId?: string; manualCount?: number; previousCountHint?: number | null }
): Promise<{
  success: boolean;
  error?: string;
  notificationAr?: string;
  snapshot?: ReviewCountSnapshot;
  mode?: 'google_places_api' | 'manual_stub';
}> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const perm = await checkCardFeaturePermission({
    userId: auth.user.id,
    userEmail: auth.user.email,
    cardId,
    featureKey: 'reviews_ai_assistant',
  });
  if (!perm.allowed) {
    return { success: false, error: perm.reasonAr || 'مساعد صياغة الردود ميزة مدفوعة غير مفعّلة في باقتك الحالية.' };
  }

  const rate = await consumeRateLimit({
    scope: 'review_snapshot_user',
    targetId: auth.user.id,
    maxRequests: 30,
    windowSeconds: 900,
  });
  if (!rate.allowed) {
    return { success: false, error: 'تم إجراء فحوصات كثيرة مؤخراً. حاول بعد قليل.' };
  }

  const placeId = (payload.placeId || '').trim();
  if (placeId && !isValidGooglePlaceId(placeId)) {
    return { success: false, error: 'صيغة Google Place ID غير صالحة.' };
  }

  // Persist Place ID into business_cards.social_links for convenience
  const { data: bc } = await supabaseAdmin
    .from('business_cards')
    .select('id, social_links')
    .eq('card_id', cardId)
    .maybeSingle();

  if (bc && placeId) {
    await supabaseAdmin
      .from('business_cards')
      .update({
        social_links: {
          ...parseSocialLinks(bc.social_links),
          google_place_id: placeId,
        },
      })
      .eq('id', bc.id);
  }

  // Try official Google Places API first, else fallback to manual stub input
  const fetched = await fetchAllowedReviewCount({ placeId });

  let countToRecord: number | null = null;
  let sourceProvider: 'google_places_api' | 'manual_stub' = 'manual_stub';
  let noteText = '';

  if (fetched.available) {
    countToRecord = fetched.reviewCount;
    sourceProvider = 'google_places_api';
    noteText = fetched.placeDisplayName
      ? `تم الجلب من Google Places API (${fetched.placeDisplayName})`
      : 'تم الجلب من Google Places API الرسمي';
  } else {
    if (
      typeof payload.manualCount !== 'number' ||
      !Number.isFinite(payload.manualCount) ||
      payload.manualCount < 0 ||
      payload.manualCount > 5_000_000
    ) {
      return {
        success: false,
        error: fetched.reasonAr,
        mode: 'manual_stub',
      };
    }
    countToRecord = Math.round(payload.manualCount);
    noteText = 'قراءة مسجلة في وضع Stub (بدون ربط خارجي مباشر)';
  }

  let previousCount: number | null =
    typeof payload.previousCountHint === 'number' ? payload.previousCountHint : null;

  try {
    const prevRes = await supabaseAdmin
      .from('review_count_snapshots')
      .select('review_count')
      .eq('card_id', cardId)
      .order('checked_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!prevRes.error && prevRes.data && typeof prevRes.data.review_count === 'number') {
      previousCount = prevRes.data.review_count;
    }
  } catch {
    // Table may not be migrated yet
  }

  const deltaInfo = computeReviewDelta(previousCount, countToRecord);

  const syntheticSnapshot: ReviewCountSnapshot = {
    id: `temp-${Date.now()}`,
    owner_id: auth.user.id,
    card_id: cardId,
    source_provider: sourceProvider,
    place_id: placeId || null,
    review_count: countToRecord,
    previous_count: previousCount,
    delta: deltaInfo.delta,
    notes: noteText,
    checked_at: new Date().toISOString(),
  };

  try {
    const insertRes = await supabaseAdmin
      .from('review_count_snapshots')
      .insert({
        owner_id: auth.user.id,
        card_id: cardId,
        source_provider: sourceProvider,
        place_id: placeId || null,
        review_count: countToRecord,
        previous_count: previousCount,
        delta: deltaInfo.delta,
        notes: noteText,
      })
      .select('*')
      .single();

    if (!insertRes.error && insertRes.data) {
      revalidatePath('/dashboard');
      return {
        success: true,
        notificationAr: deltaInfo.notificationAr,
        snapshot: insertRes.data as ReviewCountSnapshot,
        mode: sourceProvider,
      };
    }
  } catch {
    // Graceful fallback when migration pending
  }

  return {
    success: true,
    notificationAr: deltaInfo.notificationAr,
    snapshot: syntheticSnapshot,
    mode: sourceProvider,
  };
}

export async function generateReviewReplyDraftAction(
  cardId: string,
  payload: {
    reviewerName?: string;
    reviewText: string;
    language: ReviewReplyLanguage;
    tone: ReviewReplyTone;
  }
): Promise<{
  success: boolean;
  error?: string;
  draft?: ReviewReplyDraft;
}> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const perm = await checkCardFeaturePermission({
    userId: auth.user.id,
    userEmail: auth.user.email,
    cardId,
    featureKey: 'reviews_ai_assistant',
  });
  if (!perm.allowed) {
    return { success: false, error: perm.reasonAr || 'مساعد صياغة الردود ميزة مدفوعة غير مفعّلة في باقتك الحالية.' };
  }

  const rate = await consumeRateLimit({
    scope: 'review_reply_ai_user',
    targetId: auth.user.id,
    maxRequests: 25,
    windowSeconds: 900,
  });
  if (!rate.allowed) {
    return { success: false, error: 'تم توليد مسودات كثيرة مؤخراً. انتظر بضع دقائق.' };
  }

  const reviewText = (payload.reviewText || '').trim();
  const reviewerName = (payload.reviewerName || '').trim().slice(0, 60);
  if (reviewText.length < 3 || reviewText.length > 1000) {
    return {
      success: false,
      error: 'يرجى كتابة أو لصق نص تعليق العميل (من 3 إلى 1000 حرف).',
    };
  }

  const language: ReviewReplyLanguage = payload.language === 'en' ? 'en' : 'ar-EG';
  const tone: ReviewReplyTone =
    payload.tone === 'professional' || payload.tone === 'apologetic' ? payload.tone : 'warm';

  const { data: bc } = await supabaseAdmin
    .from('business_cards')
    .select('company, full_name')
    .eq('card_id', cardId)
    .maybeSingle();

  const generated = await generateReviewReplyDraft({
    businessName: bc?.company || bc?.full_name || 'KUWI Partner',
    reviewerName,
    reviewText,
    language,
    tone,
  });

  const fallbackDraft: ReviewReplyDraft = {
    id: `draft-${Date.now()}`,
    owner_id: auth.user.id,
    card_id: cardId,
    reviewer_name: reviewerName || null,
    review_text: reviewText,
    language,
    tone,
    draft_text: generated.draftText,
    provider: generated.provider,
    status: 'draft',
    approved_at: null,
    created_at: new Date().toISOString(),
  };

  try {
    const insertRes = await supabaseAdmin
      .from('review_reply_drafts')
      .insert({
        owner_id: auth.user.id,
        card_id: cardId,
        reviewer_name: reviewerName || null,
        review_text: reviewText,
        language,
        tone,
        draft_text: generated.draftText,
        provider: generated.provider,
        status: 'draft',
      })
      .select('*')
      .single();

    if (!insertRes.error && insertRes.data) {
      return { success: true, draft: insertRes.data as ReviewReplyDraft };
    }
  } catch {
    // Graceful fallback if migration pending
  }

  return { success: true, draft: fallbackDraft };
}

export async function approveReviewReplyDraftAction(
  draftId: string,
  editedDraftText: string
): Promise<{ success: boolean; error?: string; approvedText?: string }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const text = (editedDraftText || '').trim();
  if (text.length < 5 || text.length > 1500) {
    return { success: false, error: 'نص الرد يجب أن يكون بين 5 و 1500 حرف.' };
  }

  // Strictly saves approval locally for owner manual copy/paste — NEVER auto-posts externally
  if (draftId.startsWith('draft-')) {
    return { success: true, approvedText: text };
  }

  try {
    const { data: existing } = await supabaseAdmin
      .from('review_reply_drafts')
      .select('id, owner_id')
      .eq('id', draftId)
      .maybeSingle();

    if (!existing) {
      return { success: true, approvedText: text };
    }

    if (existing.owner_id !== user.id && !isSuperAdminEmail(user.email)) {
      return { success: false, error: 'غير مصرح لك بتعديل هذه المسودة.' };
    }

    await supabaseAdmin
      .from('review_reply_drafts')
      .update({
        draft_text: text,
        status: 'approved',
        approved_at: new Date().toISOString(),
      })
      .eq('id', draftId);

    return { success: true, approvedText: text };
  } catch {
    return { success: true, approvedText: text };
  }
}

export async function getCardGoogleReviewsOverviewAction(
  cardId: string,
  forceRefresh = false
): Promise<{ success: boolean; error?: string; bundle?: CardReviewsBundle }> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const perm = await checkCardFeaturePermission({
    userId: auth.user.id,
    userEmail: auth.user.email,
    cardId,
    featureKey: 'review_analytics_overview',
  });
  if (!perm.allowed) {
    return { success: false, error: perm.reasonAr || 'مؤشر تقييمات جوجل غير مفعّل في باقتك الحالية.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('id', cardId)
      .maybeSingle();

    const { data: bc } = await supabaseAdmin
      .from('business_cards')
      .select('social_links')
      .eq('card_id', cardId)
      .maybeSingle();

    const socials = parseSocialLinks(bc?.social_links);
    const cardObj = (card || {}) as {
      google_place_id?: string | null;
      google_place_name?: string | null;
    };

    const placeId = cardObj.google_place_id || socials.google_place_id || null;
    const placeName = cardObj.google_place_name || null;

    const bundle = await getOrRefreshCardReviews({
      cardId,
      placeId,
      placeName,
      forceRefresh,
      actorUserId: auth.user.id,
    });

    return { success: true, bundle };
  } catch (err) {
    console.error('getCardGoogleReviewsOverviewAction error:', err);
    return { success: false, error: 'تعذر تحميل بيانات تقييمات المكان حالياً.' };
  }
}

export async function adminRefreshClientReviewsAction(
  cardId: string
): Promise<{ success: boolean; error?: string; bundle?: CardReviewsBundle }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isSuperAdminEmail(user.email)) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  return getCardGoogleReviewsOverviewAction(cardId, true);
}

export async function adminSetBaselineManualAction(
  cardId: string,
  payload: { rating: number | null; reviewCount: number; capturedAt?: string }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isSuperAdminEmail(user.email)) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const safeCount = Math.max(0, Math.round(Number(payload.reviewCount || 0)));
  let safeRating: number | null = null;
  if (payload.rating !== null && payload.rating !== undefined && !Number.isNaN(Number(payload.rating))) {
    safeRating = Math.min(5, Math.max(0, Math.round(Number(payload.rating) * 100) / 100));
  }

  const capturedAt =
    payload.capturedAt && !Number.isNaN(new Date(payload.capturedAt).getTime())
      ? new Date(payload.capturedAt).toISOString()
      : new Date().toISOString();

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('id', cardId)
      .maybeSingle();

    const cardObj = (card || {}) as {
      google_place_id?: string | null;
      google_place_name?: string | null;
    };

    const { error } = await supabaseAdmin.from('card_review_baselines').upsert(
      {
        card_id: cardId,
        place_id: cardObj.google_place_id || null,
        place_name: cardObj.google_place_name || null,
        baseline_rating: safeRating,
        baseline_review_count: safeCount,
        source_provider: 'manual_initial',
        captured_by: user.id,
        captured_at: capturedAt,
      },
      { onConflict: 'card_id' }
    );

    if (error) {
      return { success: false, error: `تعذر حفظ خط الأساس: ${error.message}` };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر حفظ خط الأساس.' };
  }
}
