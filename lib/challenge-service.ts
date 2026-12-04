import 'server-only';

import { getSupabaseAdmin } from '@/lib/supabase-admin';
import {
  ChallengePlanTier,
  evaluateChallengeEligibility,
} from '@/lib/challenge-21d';
import {
  CardChallengeBundle,
  CardReviewsBundle,
  ChallengeDailyLog,
  ChallengeEnrollment,
  ChallengeReturnVideo,
  ChallengeWeeklyPhotoLog,
  CourseLessonProgress,
} from '@/types/smart-cards';

export function isMissingPhaseCTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    Boolean(err.message?.includes('challenge_')) ||
    Boolean(err.message?.includes('course_lesson_progress'))
  );
}

export function buildCardChallengeBundle(params: {
  cardCreatedAt: string;
  enrollment: ChallengeEnrollment | null;
  lessonsWatched: CourseLessonProgress[];
  dailyLogs: ChallengeDailyLog[];
  weeklyPhotoLogs: ChallengeWeeklyPhotoLog[];
  returnVideo: ChallengeReturnVideo | null;
  reviewsBundle?: CardReviewsBundle | null;
  migrationPending?: boolean;
}): CardChallengeBundle {
  const planTier: ChallengePlanTier = params.enrollment?.plan_tier || 'plan_a';
  const enrolledAt = params.enrollment?.enrolled_at || params.cardCreatedAt;

  const hasBaseline = Boolean(
    params.reviewsBundle?.baseline &&
      params.reviewsBundle.baseline.source_provider !== 'unavailable'
  );
  const reviewComparison = params.reviewsBundle
    ? {
        hasBaseline,
        baselineReviewCount: params.reviewsBundle.baseline?.baseline_review_count || 0,
        currentReviewCount: params.reviewsBundle.current?.reviewCount || 0,
        avgNewReviewsPerDay: params.reviewsBundle.comparison?.avgNewReviewsPerDay || 0,
      }
    : null;

  const eligibility = evaluateChallengeEligibility({
    planTier,
    enrolledAt,
    lessonsWatched: params.lessonsWatched,
    dailyLogs: params.dailyLogs,
    weeklyPhotoLogs: params.weeklyPhotoLogs,
    returnVideo: params.returnVideo,
    reviewComparison,
  });

  return {
    enrollment: params.enrollment,
    lessonsWatched: params.lessonsWatched,
    dailyLogs: params.dailyLogs,
    weeklyPhotoLogs: params.weeklyPhotoLogs,
    returnVideo: params.returnVideo,
    eligibility,
    migrationPending: params.migrationPending,
  };
}

export async function fetchChallengeBundleForCard(params: {
  cardId: string;
  cardCreatedAt: string;
  reviewsBundle?: CardReviewsBundle | null;
}): Promise<CardChallengeBundle> {
  const admin = getSupabaseAdmin();

  let enrollment: ChallengeEnrollment | null = null;
  let lessonsWatched: CourseLessonProgress[] = [];
  let dailyLogs: ChallengeDailyLog[] = [];
  let weeklyPhotoLogs: ChallengeWeeklyPhotoLog[] = [];
  let returnVideo: ChallengeReturnVideo | null = null;
  let migrationPending = false;

  try {
    const [enRes, lesRes, dayRes, wkRes, vidRes] = await Promise.all([
      admin.from('challenge_enrollments').select('*').eq('card_id', params.cardId).maybeSingle(),
      admin
        .from('course_lesson_progress')
        .select('*')
        .eq('card_id', params.cardId)
        .order('lesson_day', { ascending: true }),
      admin
        .from('challenge_daily_logs')
        .select('*')
        .eq('card_id', params.cardId)
        .order('log_date', { ascending: false })
        .limit(365),
      admin
        .from('challenge_weekly_photo_logs')
        .select('*')
        .eq('card_id', params.cardId)
        .order('logged_at', { ascending: false })
        .limit(60),
      admin.from('challenge_return_videos').select('*').eq('card_id', params.cardId).maybeSingle(),
    ]);

    if (
      isMissingPhaseCTable(enRes.error) ||
      isMissingPhaseCTable(lesRes.error) ||
      isMissingPhaseCTable(dayRes.error) ||
      isMissingPhaseCTable(wkRes.error) ||
      isMissingPhaseCTable(vidRes.error)
    ) {
      migrationPending = true;
    } else {
      enrollment = (enRes.data as ChallengeEnrollment | null) || null;
      lessonsWatched = (lesRes.data || []) as CourseLessonProgress[];
      dailyLogs = (dayRes.data || []) as ChallengeDailyLog[];
      weeklyPhotoLogs = (wkRes.data || []) as ChallengeWeeklyPhotoLog[];
      returnVideo = (vidRes.data as ChallengeReturnVideo | null) || null;
    }
  } catch {
    migrationPending = true;
  }

  return buildCardChallengeBundle({
    cardCreatedAt: params.cardCreatedAt,
    enrollment,
    lessonsWatched,
    dailyLogs,
    weeklyPhotoLogs,
    returnVideo,
    reviewsBundle: params.reviewsBundle,
    migrationPending,
  });
}
