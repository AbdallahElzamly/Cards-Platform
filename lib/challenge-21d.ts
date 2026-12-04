export type ChallengePlanTier = 'plan_a' | 'plan_premium';
export type ChallengeRefundStatus =
  | 'not_applicable'
  | 'tracking'
  | 'eligible'
  | 'approved'
  | 'paid'
  | 'ineligible';

export interface ChallengePlanSpec {
  key: ChallengePlanTier;
  nameAr: string;
  traderBuyEgp: number;
  traderSellRangeEgp: string;
  hasGuarantee: boolean;
  refundAmountEgp: number;
  guaranteeDays: number;
  summaryAr: string;
}

export const CHALLENGE_PLANS: Record<ChallengePlanTier, ChallengePlanSpec> = {
  plan_a: {
    key: 'plan_a',
    nameAr: 'خطة A — تاجر أساسي',
    traderBuyEgp: 300,
    traderSellRangeEgp: '350 – 400 ج.م',
    hasGuarantee: false,
    refundAmountEgp: 0,
    guaranteeDays: 0,
    summaryAr:
      'التاجر يشتري الكارت بـ 300 ج.م ويبيعه بـ 350–400 ج.م. تشمل الكورس التدريبي ومتابعة الأداء بدون ضمان استرداد.',
  },
  plan_premium: {
    key: 'plan_premium',
    nameAr: 'خطة Premium — ضمان استرداد 1000 ج.م',
    traderBuyEgp: 350,
    traderSellRangeEgp: '500 – 600 ج.م',
    hasGuarantee: true,
    refundAmountEgp: 1000,
    guaranteeDays: 365,
    summaryAr:
      'التاجر يشتري الكارت بـ 350 ج.م ويبيعه بـ 500–600 ج.م — استرداد ثابت 1000 ج.م من KUWI بعد 365 يوم (كاش أو رصيد KUWI بدون أي وعود ببرامج ولاء) عند استيفاء الشروط الخمسة.',
  },
};

export interface Course21DayLesson {
  day: number;
  week: 1 | 2 | 3;
  phaseAr: string;
  titleAr: string;
  durationMin: number;
  actionChecklistAr: string;
}

export const COURSE_21D_LESSONS: Course21DayLesson[] = [
  { day: 1, week: 1, phaseAr: 'الأسبوع 1: التأسيس', titleAr: 'تهيئة الكارت وربطه بصفحة النشاط الرسمية', durationMin: 4, actionChecklistAr: 'فعّل الكارت بالكود السري وتأكد من ظهور اسم المكان الصحيح.' },
  { day: 2, week: 1, phaseAr: 'الأسبوع 1: التأسيس', titleAr: 'تصوير خط الأساس قبل بدء التحدي', durationMin: 3, actionChecklistAr: 'راجع عدد التقييمات والتقييم العام المسجل قبل التعاقد.' },
  { day: 3, week: 1, phaseAr: 'الأسبوع 1: التأسيس', titleAr: 'أين تضع الكارت أمام العميل؟ (نقطة الكاشير)', durationMin: 5, actionChecklistAr: 'ضع الكارت في مكان واضح عند الدفع مع تجربة المسح بالآيفون والأندرويد.' },
  { day: 4, week: 1, phaseAr: 'الأسبوع 1: التأسيس', titleAr: 'تحديث بيانات النشاط وساعات العمل الرسمية', durationMin: 4, actionChecklistAr: 'حدّث العنوان، رقم الهاتف، ومواعيد العمل على الخريطة.' },
  { day: 5, week: 1, phaseAr: 'الأسبوع 1: التأسيس', titleAr: 'تجهيز أول دفعة صور حقيقية للمكان', durationMin: 5, actionChecklistAr: 'ارفع 2–3 صور واضحة للمنتجات أو الواجهة من داخل المكان.' },
  { day: 6, week: 1, phaseAr: 'الأسبوع 1: التأسيس', titleAr: 'تدريب الكاشير أو المضيف على جملة الطلب المهذبة', durationMin: 4, actionChecklistAr: 'علّم الفريق طلب التقييم بوضوح بدون أي إكراه أو مقابل.' },
  { day: 7, week: 1, phaseAr: 'الأسبوع 1: التأسيس', titleAr: 'مراجعة الأسبوع الأول ومتابعة المسحات اليومية', durationMin: 5, actionChecklistAr: 'افتح لوحة التحكم وشاهد عدد المسحات والمدن خلال الأسبوع.' },
  { day: 8, week: 2, phaseAr: 'الأسبوع 2: التشغيل اليومي', titleAr: 'استخدام QR الاحتياطي مع الهواتف التي لا تدعم NFC', durationMin: 4, actionChecklistAr: 'تأكد من تجربة الكاميرا مع رمز QR المطبوع على الكارت.' },
  { day: 9, week: 2, phaseAr: 'الأسبوع 2: التشغيل اليومي', titleAr: 'أفضل توقيت لطلب التقييم من العميل السعيد', durationMin: 5, actionChecklistAr: 'اطلب المسحة بعد إنهاء الخدمة مباشرة وقبل مغادرة العميل.' },
  { day: 10, week: 2, phaseAr: 'الأسبوع 2: التشغيل اليومي', titleAr: 'الالتزام بسياسات المنصات (بدون انتقاء أو فلترة)', durationMin: 4, actionChecklistAr: 'وجّه كل العملاء لنفس صفحة التقييم الرسمية بشفافية.' },
  { day: 11, week: 2, phaseAr: 'الأسبوع 2: التشغيل اليومي', titleAr: 'تحديث الصور الأسبوعي (الأسبوع 2)', durationMin: 5, actionChecklistAr: 'أضف 2–3 صور جديدة تعكس الخدمة اليومية أو الأصناف الجديدة.' },
  { day: 12, week: 2, phaseAr: 'الأسبوع 2: التشغيل اليومي', titleAr: 'أسلوب الرد المحترم والسريع على تعليقات العملاء', durationMin: 5, actionChecklistAr: 'رد بنفسك على التعليقات الجديدة بأسلوب مصري مهذب.' },
  { day: 13, week: 2, phaseAr: 'الأسبوع 2: التشغيل اليومي', titleAr: 'تحويل الزبائن المتكررين لمسح الكارت بعد كل تجربة', durationMin: 4, actionChecklistAr: 'شجّع العملاء الدائمين على مشاركة تجربتهم الصادقة.' },
  { day: 14, week: 2, phaseAr: 'الأسبوع 2: التشغيل اليومي', titleAr: 'مراجعة نصف التحدي: مقارنة اليوم 14 بخط الأساس', durationMin: 5, actionChecklistAr: 'قارن متوسط التقييمات اليومي بهدف +1 تقييم يومياً.' },
  { day: 15, week: 3, phaseAr: 'الأسبوع 3: التوسع والثبات', titleAr: 'تنظيم مناوبات الفريق حول هدف يومي بسيط', durationMin: 4, actionChecklistAr: 'حدد مسؤولاً في كل وردية لمتابعة عرض الكارت.' },
  { day: 16, week: 3, phaseAr: 'الأسبوع 3: التوسع والثبات', titleAr: 'معالجة الملاحظات المتكررة في التعليقات', durationMin: 5, actionChecklistAr: 'حوّل شكاوى العملاء المتكررة لتحسين عملي في الخدمة.' },
  { day: 17, week: 3, phaseAr: 'الأسبوع 3: التوسع والثبات', titleAr: 'ربط الفروع أو نقل الكارت التجريبي عند الحاجة', durationMin: 4, actionChecklistAr: 'تأكد من إمكانية تعديل وجهة الكارت من لوحة التحكم.' },
  { day: 18, week: 3, phaseAr: 'الأسبوع 3: التوسع والثبات', titleAr: 'تحديث الصور الأسبوعي (الأسبوع 3) ووصف النشاط', durationMin: 5, actionChecklistAr: 'ارفع 2–3 صور جديدة وحدّث نبذة المكان والخدمات.' },
  { day: 19, week: 3, phaseAr: 'الأسبوع 3: التوسع والثبات', titleAr: 'قراءة توزيع المدن والأجهزة من تحليلات KUWI', durationMin: 4, actionChecklistAr: 'راجع نسبة iOS مقابل Android وأكثر المناطق تفاعلاً.' },
  { day: 20, week: 3, phaseAr: 'الأسبوع 3: التوسع والثبات', titleAr: 'بناء عادة تطبيق يومية تستمر طوال 365 يوماً', durationMin: 5, actionChecklistAr: 'ثبّت الروتين اليومي في دفتر التطبيق داخل لوحة التحكم.' },
  { day: 21, week: 3, phaseAr: 'الأسبوع 3: التوسع والثبات', titleAr: 'مراجعة إتمام الكورس والاستعداد لرحلة السنة الكاملة', durationMin: 6, actionChecklistAr: 'تأكد من إتمام الـ 21 درساً داخل المدة ومواصلة التحديث الأسبوعي.' },
];

export function getTodayIsoDate(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getIsoWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export interface ChallengeEligibilityCondition {
  key: 'course_21d' | 'daily_apply' | 'review_rate' | 'weekly_photos' | 'return_video';
  titleAr: string;
  met: boolean;
  progressLabelAr: string;
  detailAr: string;
}

export interface ChallengeEligibilitySummary {
  planTier: ChallengePlanTier;
  daysElapsed: number;
  daysRemainingUntil365: number;
  isMaturityReached: boolean;
  watchedWithin21dCount: number;
  appliedDaysCount: number;
  avgNewReviewsPerDay: number;
  qualifyingWeeksCount: number;
  expectedWeeksCount: number;
  videoSubmitted: boolean;
  videoApproved: boolean;
  conditionsMetCount: number;
  overallProgressPct: number;
  eligibleFor1000EgpRefund: boolean;
  conditions: ChallengeEligibilityCondition[];
}

export function evaluateChallengeEligibility(params: {
  planTier: ChallengePlanTier;
  enrolledAt: string;
  lessonsWatched: Array<{ lesson_day: number; watched_at: string }>;
  dailyLogs: Array<{ log_date: string; applied: boolean }>;
  weeklyPhotoLogs: Array<{ week_key: string; profile_updated: boolean; photos_count: number }>;
  returnVideo: {
    video_url: string;
    confirmed_card_return: boolean;
    confirmed_before_after: boolean;
    confirmed_reviews_gained: boolean;
    marketing_consent: boolean;
    verification_status: 'pending' | 'approved' | 'rejected';
  } | null;
  reviewComparison: {
    hasBaseline: boolean;
    baselineReviewCount: number;
    currentReviewCount: number;
    avgNewReviewsPerDay: number;
  } | null;
  nowMs?: number;
}): ChallengeEligibilitySummary {
  const nowMs = params.nowMs ?? Date.now();
  const enrolledMs = new Date(params.enrolledAt).getTime();
  const safeEnrolledMs = Number.isNaN(enrolledMs) ? nowMs : enrolledMs;
  const elapsedRaw = Math.max(0, Math.floor((nowMs - safeEnrolledMs) / 86_400_000));
  const daysElapsed = Math.max(1, elapsedRaw);
  const daysRemainingUntil365 = Math.max(0, 365 - elapsedRaw);
  const isMaturityReached = elapsedRaw >= 365;

  // 1. Course watched within first 21 days
  const window21dEndMs = safeEnrolledMs + 21 * 86_400_000;
  const watchedDaysSet = new Set<number>();
  for (const row of params.lessonsWatched) {
    if (row.lesson_day < 1 || row.lesson_day > 21) continue;
    const wMs = new Date(row.watched_at).getTime();
    if (!Number.isNaN(wMs) && wMs <= window21dEndMs) {
      watchedDaysSet.add(row.lesson_day);
    }
  }
  const watchedWithin21dCount = watchedDaysSet.size;
  const condCourseMet = watchedWithin21dCount >= 21;

  // 2. Daily apply checklist
  const appliedDateSet = new Set<string>();
  for (const log of params.dailyLogs) {
    if (log.applied && log.log_date) {
      appliedDateSet.add(log.log_date.slice(0, 10));
    }
  }
  const appliedDaysCount = appliedDateSet.size;
  const targetAppliedDays = Math.min(365, daysElapsed);
  const requiredDailyThreshold = Math.max(1, Math.ceil(targetAppliedDays * 0.8));
  const condDailyMet = appliedDaysCount >= requiredDailyThreshold;

  // 3. Average >= 1 new review/day vs dated baseline snapshot
  const hasBaseline = Boolean(params.reviewComparison?.hasBaseline);
  const avgNewReviewsPerDay = params.reviewComparison?.avgNewReviewsPerDay ?? 0;
  const condReviewRateMet = hasBaseline && avgNewReviewsPerDay >= 1.0;

  // 4. Updated profile + 2-3 new photos weekly
  const qualifyingWeekSet = new Set<string>();
  for (const wk of params.weeklyPhotoLogs) {
    if (wk.profile_updated && wk.photos_count >= 2 && wk.week_key) {
      qualifyingWeekSet.add(wk.week_key);
    }
  }
  const qualifyingWeeksCount = qualifyingWeekSet.size;
  const expectedWeeksCount = Math.max(1, Math.floor(elapsedRaw / 7) || 1);
  const condWeeklyMet = qualifyingWeeksCount >= expectedWeeksCount;

  // 5. Return video with 4 confirmations + admin approval
  const rv = params.returnVideo;
  const allConsents = Boolean(
    rv &&
      rv.video_url &&
      rv.confirmed_card_return &&
      rv.confirmed_before_after &&
      rv.confirmed_reviews_gained &&
      rv.marketing_consent
  );
  const videoSubmitted = allConsents;
  const videoApproved = Boolean(allConsents && rv?.verification_status === 'approved');
  const condVideoMet = videoApproved;

  const conditions: ChallengeEligibilityCondition[] = [
    {
      key: 'course_21d',
      titleAr: 'مشاهدة الكورس في أول 21 يوم',
      met: condCourseMet,
      progressLabelAr: `${watchedWithin21dCount} / 21 درس`,
      detailAr: condCourseMet
        ? 'تم إتمام جميع الدروس الـ 21 خلال المهلة المحددة.'
        : 'شاهد جميع الدروس خلال أول 21 يوم من التفعيل.',
    },
    {
      key: 'daily_apply',
      titleAr: 'التطبيق اليومي (Daily Checklist)',
      met: condDailyMet,
      progressLabelAr: `${appliedDaysCount} / ${targetAppliedDays} يوم`,
      detailAr: `الحد الأدنى للمتابعة المنتظمة حتى الآن: ${requiredDailyThreshold} يوم.`,
    },
    {
      key: 'review_rate',
      titleAr: 'معدل ≥ 1 تقييم جديد/يوم مقابل خط الأساس',
      met: condReviewRateMet,
      progressLabelAr: hasBaseline ? `${avgNewReviewsPerDay} / يوم` : 'بدون خط أساس',
      detailAr: hasBaseline
        ? `المطلوب متوسط 1.00 تقييم جديد يومياً منذ خط الأساس.`
        : 'اربط مكانك بـ Google Place ID لتفعيل خط الأساس.',
    },
    {
      key: 'weekly_photos',
      titleAr: 'تحديث البروفايل + 2–3 صور أسبوعياً',
      met: condWeeklyMet,
      progressLabelAr: `${qualifyingWeeksCount} / ${expectedWeeksCount} أسبوع`,
      detailAr: 'يجب تأكيد تحديث البروفايل وإضافة صورتين على الأقل أسبوعياً.',
    },
    {
      key: 'return_video',
      titleAr: 'فيديو تسليم الكارت + الإقرارات الـ 4',
      met: condVideoMet,
      progressLabelAr: videoApproved ? 'معتمد ✓' : videoSubmitted ? 'قيد المراجعة' : 'لم يُرفع بعد',
      detailAr:
        'تأكيد الإرجاع + البروفايل قبل/بعد + التقييمات المكتسبة + موافقة الاستخدام التسويقي.',
    },
  ];

  const conditionsMetCount = conditions.filter((c) => c.met).length;
  const overallProgressPct = Math.round((conditionsMetCount / 5) * 100);
  const eligibleFor1000EgpRefund =
    params.planTier === 'plan_premium' && isMaturityReached && conditionsMetCount === 5;

  return {
    planTier: params.planTier,
    daysElapsed,
    daysRemainingUntil365,
    isMaturityReached,
    watchedWithin21dCount,
    appliedDaysCount,
    avgNewReviewsPerDay,
    qualifyingWeeksCount,
    expectedWeeksCount,
    videoSubmitted,
    videoApproved,
    conditionsMetCount,
    overallProgressPct,
    eligibleFor1000EgpRefund,
    conditions,
  };
}
