import fs from 'node:fs';
import path from 'node:path';
import {
  CHALLENGE_PLANS,
  COURSE_21D_LESSONS,
  evaluateChallengeEligibility,
  getIsoWeekKey,
  getTodayIsoDate,
} from '../lib/challenge-21d';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string) {
  if (cond) {
    console.log(`✅ ${label}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${label}`);
    failed++;
  }
}

async function runTests() {
  console.log('=== KUWI v2 Phase C Verification Suite ===\n');

  // 1. Plan specs
  assert(
    CHALLENGE_PLANS.plan_a.traderBuyEgp === 300 &&
      CHALLENGE_PLANS.plan_a.hasGuarantee === false &&
      CHALLENGE_PLANS.plan_a.refundAmountEgp === 0,
    'Plan A specifies 300 EGP buy price and no guarantee'
  );
  assert(
    CHALLENGE_PLANS.plan_premium.traderBuyEgp === 350 &&
      CHALLENGE_PLANS.plan_premium.hasGuarantee === true &&
      CHALLENGE_PLANS.plan_premium.refundAmountEgp === 1000 &&
      CHALLENGE_PLANS.plan_premium.guaranteeDays === 365,
    'Plan Premium specifies 350 EGP buy price and 1000 EGP 365-day refund'
  );

  // 2. 21-Day Curriculum
  assert(COURSE_21D_LESSONS.length === 21, 'Course contains exactly 21 daily lessons');
  assert(
    COURSE_21D_LESSONS.every((l, idx) => l.day === idx + 1 && l.titleAr.length > 0),
    'Lessons are numbered 1..21 sequentially with Arabic titles'
  );

  // 3. Date helpers
  assert(/^\d{4}-\d{2}-\d{2}$/.test(getTodayIsoDate()), 'getTodayIsoDate formats YYYY-MM-DD');
  assert(/^\d{4}-W\d{2}$/.test(getIsoWeekKey()), 'getIsoWeekKey formats YYYY-Www');

  // 4. Eligibility engine: 21-day course window enforcement
  const enrolledAt = '2025-01-01T00:00:00.000Z';
  const enrolledMs = new Date(enrolledAt).getTime();
  const after365Ms = enrolledMs + 366 * 86_400_000;

  // Watch 20 lessons on day 5, 1 lesson on day 25 (OUTSIDE 21-day window)
  const mixedLessons = [
    ...Array.from({ length: 20 }, (_, i) => ({
      lesson_day: i + 1,
      watched_at: new Date(enrolledMs + 5 * 86_400_000).toISOString(),
    })),
    {
      lesson_day: 21,
      watched_at: new Date(enrolledMs + 25 * 86_400_000).toISOString(),
    },
  ];

  const lateCourseEval = evaluateChallengeEligibility({
    planTier: 'plan_premium',
    enrolledAt,
    lessonsWatched: mixedLessons,
    dailyLogs: [],
    weeklyPhotoLogs: [],
    returnVideo: null,
    reviewComparison: null,
    nowMs: after365Ms,
  });
  assert(
    lateCourseEval.watchedWithin21dCount === 20 &&
      lateCourseEval.conditions.find((c) => c.key === 'course_21d')?.met === false,
    'Rejects lesson watched after day 21 from the 21-day course condition'
  );

  // Full qualifying Premium scenario at day 366
  const all21InTime = Array.from({ length: 21 }, (_, i) => ({
    lesson_day: i + 1,
    watched_at: new Date(enrolledMs + i * 86_400_000).toISOString(),
  }));
  const all365DailyLogs = Array.from({ length: 320 }, (_, i) => ({
    log_date: new Date(enrolledMs + i * 86_400_000).toISOString().slice(0, 10),
    applied: true,
  }));
  const all52WeeklyLogs = Array.from({ length: 52 }, (_, i) => ({
    week_key: `2025-W${String(i + 1).padStart(2, '0')}`,
    profile_updated: true,
    photos_count: 3,
  }));

  const fullPremiumEval = evaluateChallengeEligibility({
    planTier: 'plan_premium',
    enrolledAt,
    lessonsWatched: all21InTime,
    dailyLogs: all365DailyLogs,
    weeklyPhotoLogs: all52WeeklyLogs,
    returnVideo: {
      video_url: 'https://drive.google.com/file/d/demo/view',
      confirmed_card_return: true,
      confirmed_before_after: true,
      confirmed_reviews_gained: true,
      marketing_consent: true,
      verification_status: 'approved',
    },
    reviewComparison: {
      hasBaseline: true,
      baselineReviewCount: 50,
      currentReviewCount: 450,
      avgNewReviewsPerDay: 1.09,
    },
    nowMs: after365Ms,
  });

  assert(
    fullPremiumEval.isMaturityReached === true &&
      fullPremiumEval.conditionsMetCount === 5 &&
      fullPremiumEval.overallProgressPct === 100 &&
      fullPremiumEval.eligibleFor1000EgpRefund === true,
    'Plan Premium becomes eligible for 1000 EGP refund after 365 days when all 5 conditions pass'
  );

  // Before 365 days, even with 5/5 conditions met, refund is NOT yet mature
  const earlyPremiumEval = evaluateChallengeEligibility({
    planTier: 'plan_premium',
    enrolledAt,
    lessonsWatched: all21InTime,
    dailyLogs: all365DailyLogs,
    weeklyPhotoLogs: all52WeeklyLogs,
    returnVideo: {
      video_url: 'https://drive.google.com/file/d/demo/view',
      confirmed_card_return: true,
      confirmed_before_after: true,
      confirmed_reviews_gained: true,
      marketing_consent: true,
      verification_status: 'approved',
    },
    reviewComparison: {
      hasBaseline: true,
      baselineReviewCount: 50,
      currentReviewCount: 150,
      avgNewReviewsPerDay: 1.5,
    },
    nowMs: enrolledMs + 60 * 86_400_000,
  });
  assert(
    earlyPremiumEval.isMaturityReached === false &&
      earlyPremiumEval.eligibleFor1000EgpRefund === false,
    'Plan Premium blocks refund eligibility before 365 days complete'
  );

  // Plan A never eligible for 1000 EGP refund
  const planAEval = evaluateChallengeEligibility({
    planTier: 'plan_a',
    enrolledAt,
    lessonsWatched: all21InTime,
    dailyLogs: all365DailyLogs,
    weeklyPhotoLogs: all52WeeklyLogs,
    returnVideo: {
      video_url: 'https://drive.google.com/file/d/demo/view',
      confirmed_card_return: true,
      confirmed_before_after: true,
      confirmed_reviews_gained: true,
      marketing_consent: true,
      verification_status: 'approved',
    },
    reviewComparison: {
      hasBaseline: true,
      baselineReviewCount: 50,
      currentReviewCount: 450,
      avgNewReviewsPerDay: 1.09,
    },
    nowMs: after365Ms,
  });
  assert(
    planAEval.eligibleFor1000EgpRefund === false,
    'Plan A is never eligible for 1000 EGP refund'
  );

  // 5. Static Migration RLS Audit
  const phaseCSql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261208_kuwi_v2_phase_c.sql'),
    'utf8'
  );
  const tables = [
    'challenge_enrollments',
    'course_lesson_progress',
    'challenge_daily_logs',
    'challenge_weekly_photo_logs',
    'challenge_return_videos',
  ];
  for (const tbl of tables) {
    assert(
      new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${tbl}`, 'i').test(phaseCSql) &&
        new RegExp(`REVOKE INSERT, UPDATE, DELETE ON TABLE public\\.${tbl} FROM anon, authenticated`, 'i').test(
          phaseCSql
        ),
      `Phase C migration creates ${tbl} and revokes client writes`
    );
  }

  // 6. Docs & Policy checks
  const courseUi = fs.readFileSync(
    path.resolve(process.cwd(), 'components/dashboard/Course21DayPanel.tsx'),
    'utf8'
  );
  const adminChallengeUi = fs.readFileSync(
    path.resolve(process.cwd(), 'components/admin/AdminChallengePanel.tsx'),
    'utf8'
  );
  const archDoc = fs.readFileSync(
    path.resolve(process.cwd(), 'docs/ARCHITECTURE_AND_FLOWCHART.md'),
    'utf8'
  );
  const dbDoc = fs.readFileSync(
    path.resolve(process.cwd(), 'docs/DATABASE_SETUP_GUIDE.md'),
    'utf8'
  );

  assert(!/GoogleIcon/i.test(courseUi) && !/GoogleIcon/i.test(adminChallengeUi), 'Phase C UI has zero GoogleIcon usage');
  assert(archDoc.includes('mermaid') && archDoc.includes('flowchart'), 'Architecture doc contains Mermaid Miro-style flowcharts');
  assert(dbDoc.includes('20261208_kuwi_v2_phase_c.sql') && dbDoc.includes('FIX_SUPABASE_PERMISSIONS.sql'), 'Database setup guide lists all migrations and grants');

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Phase C test error:', err);
  process.exit(1);
});
