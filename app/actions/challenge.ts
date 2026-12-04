'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import {
  ChallengePlanTier,
  ChallengeRefundStatus,
  getIsoWeekKey,
  getTodayIsoDate,
} from '@/lib/challenge-21d';
import { fetchChallengeBundleForCard, isMissingPhaseCTable } from '@/lib/challenge-service';
import { getOrRefreshCardReviews } from '@/lib/card-reviews-service';
import { checkCardFeaturePermission } from '@/lib/permissions-service';
import { CardChallengeBundle, parseSocialLinks } from '@/types/smart-cards';

async function getAuthorizedChallengeCard(cardId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'يجب تسجيل الدخول أولاً.' as const, user: null, card: null };
  }

  const { data: card } = await supabaseAdmin
    .from('cards')
    .select('*')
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

async function ensureEnrollmentExists(cardId: string, ownerId: string) {
  const { data: existing } = await supabaseAdmin
    .from('challenge_enrollments')
    .select('id')
    .eq('card_id', cardId)
    .maybeSingle();

  if (!existing) {
    await supabaseAdmin.from('challenge_enrollments').insert({
      card_id: cardId,
      owner_id: ownerId,
      plan_tier: 'plan_a',
      refund_status: 'not_applicable',
    });
  }
}

export async function getCardChallengeBundleAction(
  cardId: string
): Promise<{ success: boolean; error?: string; bundle?: CardChallengeBundle }> {
  const auth = await getAuthorizedChallengeCard(cardId);
  if (auth.error || !auth.user || !auth.card) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const { data: bc } = await supabaseAdmin
    .from('business_cards')
    .select('social_links')
    .eq('card_id', cardId)
    .maybeSingle();

  const socials = parseSocialLinks(bc?.social_links);
  const cardObj = auth.card as {
    created_at: string;
    google_place_id?: string | null;
    google_place_name?: string | null;
  };

  const reviewsBundle = await getOrRefreshCardReviews({
    cardId,
    placeId: cardObj.google_place_id || socials.google_place_id || null,
    placeName: cardObj.google_place_name || null,
    forceRefresh: false,
    actorUserId: auth.user.id,
  });

  const bundle = await fetchChallengeBundleForCard({
    cardId,
    cardCreatedAt: cardObj.created_at,
    reviewsBundle,
  });

  return { success: true, bundle };
}

export async function toggleCourseLessonWatchedAction(
  cardId: string,
  lessonDay: number
): Promise<{ success: boolean; error?: string; watched?: boolean }> {
  const auth = await getAuthorizedChallengeCard(cardId);
  if (auth.error || !auth.user || !auth.card) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const perm = await checkCardFeaturePermission({
    userId: auth.user.id,
    userEmail: auth.user.email,
    cardId,
    featureKey: 'course_21_day',
  });
  if (!perm.allowed) {
    return { success: false, error: perm.reasonAr || 'كورس تحدي الـ 21 يوم متاح لباقة Premium أو عبر التفعيل من الإدارة.' };
  }

  const day = Math.round(Number(lessonDay));
  if (!Number.isFinite(day) || day < 1 || day > 21) {
    return { success: false, error: 'رقم الدرس غير صالح (1 إلى 21).' };
  }

  const rate = await consumeRateLimit({
    scope: 'challenge_lesson_user',
    targetId: auth.user.id,
    maxRequests: 60,
    windowSeconds: 600,
  });
  if (!rate.allowed) {
    return { success: false, error: 'محاولات سريعة جداً — استنى شوية وجرب تاني.' };
  }

  try {
    const ownerId = (auth.card as { owner_id?: string | null }).owner_id || auth.user.id;
    await ensureEnrollmentExists(cardId, ownerId);

    const { data: existing, error: selErr } = await supabaseAdmin
      .from('course_lesson_progress')
      .select('id')
      .eq('card_id', cardId)
      .eq('lesson_day', day)
      .maybeSingle();

    if (selErr && isMissingPhaseCTable(selErr)) {
      return { success: false, error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase C) أولاً.' };
    }

    if (existing) {
      await supabaseAdmin.from('course_lesson_progress').delete().eq('id', existing.id);
      revalidatePath('/dashboard');
      revalidatePath('/admin');
      return { success: true, watched: false };
    }

    const { error: insErr } = await supabaseAdmin.from('course_lesson_progress').insert({
      card_id: cardId,
      owner_id: ownerId,
      lesson_day: day,
      watched_at: new Date().toISOString(),
    });

    if (insErr) {
      return { success: false, error: 'تعذر حفظ تقدم الدرس.' };
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    return { success: true, watched: true };
  } catch {
    return { success: false, error: 'تعذر تحديث حالة الدرس.' };
  }
}

export async function logDailyApplyAction(
  cardId: string,
  note?: string
): Promise<{ success: boolean; error?: string; logDate?: string }> {
  const auth = await getAuthorizedChallengeCard(cardId);
  if (auth.error || !auth.user || !auth.card) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const perm = await checkCardFeaturePermission({
    userId: auth.user.id,
    userEmail: auth.user.email,
    cardId,
    featureKey: 'challenge_kpi_submit',
  });
  if (!perm.allowed) {
    return { success: false, error: perm.reasonAr || 'تسجيل متطلبات تحدي الـ 21 يوم غير مفعّل في باقتك الحالية.' };
  }

  const rate = await consumeRateLimit({
    scope: 'challenge_daily_user',
    targetId: auth.user.id,
    maxRequests: 20,
    windowSeconds: 600,
  });
  if (!rate.allowed) {
    return { success: false, error: 'محاولات كثيرة في وقت قصير.' };
  }

  const today = getTodayIsoDate();
  const ownerId = (auth.card as { owner_id?: string | null }).owner_id || auth.user.id;
  const cleanNote = (note || '').trim().slice(0, 300) || null;

  try {
    await ensureEnrollmentExists(cardId, ownerId);
    const { error } = await supabaseAdmin.from('challenge_daily_logs').upsert(
      {
        card_id: cardId,
        owner_id: ownerId,
        log_date: today,
        applied: true,
        note: cleanNote,
      },
      { onConflict: 'card_id,log_date' }
    );

    if (error) {
      if (isMissingPhaseCTable(error)) {
        return { success: false, error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase C) أولاً.' };
      }
      return { success: false, error: 'تعذر تسجيل التطبيق اليومي.' };
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    return { success: true, logDate: today };
  } catch {
    return { success: false, error: 'تعذر تسجيل التطبيق اليومي.' };
  }
}

export async function logWeeklyPhotoUpdateAction(
  cardId: string,
  payload: {
    weekKey?: string;
    profileUpdated: boolean;
    photosCount: number;
    note?: string;
  }
): Promise<{ success: boolean; error?: string; weekKey?: string }> {
  const auth = await getAuthorizedChallengeCard(cardId);
  if (auth.error || !auth.user || !auth.card) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const perm = await checkCardFeaturePermission({
    userId: auth.user.id,
    userEmail: auth.user.email,
    cardId,
    featureKey: 'challenge_kpi_submit',
  });
  if (!perm.allowed) {
    return { success: false, error: perm.reasonAr || 'تسجيل متطلبات تحدي الـ 21 يوم غير مفعّل في باقتك الحالية.' };
  }

  const photosCount = Math.min(20, Math.max(0, Math.round(Number(payload.photosCount || 0))));
  const weekKey =
    payload.weekKey && /^\d{4}-W\d{2}$/.test(payload.weekKey.trim())
      ? payload.weekKey.trim()
      : getIsoWeekKey();
  const ownerId = (auth.card as { owner_id?: string | null }).owner_id || auth.user.id;
  const cleanNote = (payload.note || '').trim().slice(0, 300) || null;

  try {
    await ensureEnrollmentExists(cardId, ownerId);
    const { error } = await supabaseAdmin.from('challenge_weekly_photo_logs').upsert(
      {
        card_id: cardId,
        owner_id: ownerId,
        week_key: weekKey,
        profile_updated: Boolean(payload.profileUpdated),
        photos_count: photosCount,
        note: cleanNote,
        logged_at: new Date().toISOString(),
      },
      { onConflict: 'card_id,week_key' }
    );

    if (error) {
      if (isMissingPhaseCTable(error)) {
        return { success: false, error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase C) أولاً.' };
      }
      return { success: false, error: 'تعذر تسجيل تحديث الصور الأسبوعي.' };
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    return { success: true, weekKey };
  } catch {
    return { success: false, error: 'تعذر تسجيل تحديث الصور الأسبوعي.' };
  }
}

export async function submitReturnVideoAction(
  cardId: string,
  payload: {
    videoUrl: string;
    confirmedCardReturn: boolean;
    confirmedBeforeAfter: boolean;
    confirmedReviewsGained: boolean;
    marketingConsent: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthorizedChallengeCard(cardId);
  if (auth.error || !auth.user || !auth.card) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const perm = await checkCardFeaturePermission({
    userId: auth.user.id,
    userEmail: auth.user.email,
    cardId,
    featureKey: 'challenge_kpi_submit',
  });
  if (!perm.allowed) {
    return { success: false, error: perm.reasonAr || 'تسجيل فيديو الاسترداد غير مفعّل في باقتك الحالية.' };
  }

  const urlCheck = validateSafeExternalUrl(payload.videoUrl);
  if (!urlCheck.ok) {
    return { success: false, error: urlCheck.error || 'أدخل رابط فيديو صحيح (يبدأ بـ https://).' };
  }

  if (
    !payload.confirmedCardReturn ||
    !payload.confirmedBeforeAfter ||
    !payload.confirmedReviewsGained ||
    !payload.marketingConsent
  ) {
    return {
      success: false,
      error: 'يجب تأكيد جميع البنود الأربعة (تسليم الكارت، البروفايل قبل/بعد، التقييمات المكتسبة، والموافقة التسويقية).',
    };
  }

  const ownerId = (auth.card as { owner_id?: string | null }).owner_id || auth.user.id;

  try {
    await ensureEnrollmentExists(cardId, ownerId);
    const { error } = await supabaseAdmin.from('challenge_return_videos').upsert(
      {
        card_id: cardId,
        owner_id: ownerId,
        video_url: urlCheck.url,
        confirmed_card_return: true,
        confirmed_before_after: true,
        confirmed_reviews_gained: true,
        marketing_consent: true,
        verification_status: 'pending',
        submitted_at: new Date().toISOString(),
        verified_at: null,
      },
      { onConflict: 'card_id' }
    );

    if (error) {
      if (isMissingPhaseCTable(error)) {
        return { success: false, error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase C) أولاً.' };
      }
      return { success: false, error: 'تعذر حفظ رابط فيديو الإرجاع.' };
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر حفظ رابط فيديو الإرجاع.' };
  }
}

export async function adminUpsertChallengeEnrollmentAction(
  cardId: string,
  payload: {
    planTier: ChallengePlanTier;
    refundStatus?: ChallengeRefundStatus;
    refundPayoutMethod?: 'cash' | 'credit' | null;
    adminNotes?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isSuperAdminEmail(user.email)) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const { data: card } = await supabaseAdmin
    .from('cards')
    .select('id, owner_id')
    .eq('id', cardId)
    .maybeSingle();

  if (!card) {
    return { success: false, error: 'الكارت غير موجود.' };
  }

  const ownerId = card.owner_id || user.id;
  const refundStatus: ChallengeRefundStatus =
    payload.planTier === 'plan_a'
      ? 'not_applicable'
      : payload.refundStatus || 'tracking';

  try {
    const { error } = await supabaseAdmin.from('challenge_enrollments').upsert(
      {
        card_id: cardId,
        owner_id: ownerId,
        plan_tier: payload.planTier,
        refund_status: refundStatus,
        refund_payout_method: payload.refundPayoutMethod || null,
        admin_notes: payload.adminNotes?.trim().slice(0, 500) || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'card_id' }
    );

    if (error) {
      return { success: false, error: `تعذر تحديث خطة التحدي: ${error.message}` };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر تحديث خطة التحدي.' };
  }
}

export async function adminVerifyReturnVideoAction(
  cardId: string,
  status: 'approved' | 'rejected' | 'pending',
  adminNote?: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isSuperAdminEmail(user.email)) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const { error } = await supabaseAdmin
      .from('challenge_return_videos')
      .update({
        verification_status: status,
        admin_note: adminNote?.trim().slice(0, 500) || null,
        verified_at: status === 'pending' ? null : new Date().toISOString(),
      })
      .eq('card_id', cardId);

    if (error) {
      return { success: false, error: `تعذر تحديث حالة الفيديو: ${error.message}` };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر تحديث حالة الفيديو.' };
  }
}
