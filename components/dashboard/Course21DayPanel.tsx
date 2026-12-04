'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CardChallengeBundle } from '@/types/smart-cards';
import {
  CHALLENGE_PLANS,
  COURSE_21D_LESSONS,
  getIsoWeekKey,
  getTodayIsoDate,
} from '@/lib/challenge-21d';
import {
  logDailyApplyAction,
  logWeeklyPhotoUpdateAction,
  submitReturnVideoAction,
  toggleCourseLessonWatchedAction,
} from '@/app/actions/challenge';
import { CheckIcon, ShieldIcon } from '@/components/ui/Icons';

interface Course21DayPanelProps {
  cardId: string;
  cardCode: string;
  initialBundle: CardChallengeBundle;
}

const REFUND_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  not_applicable: { label: 'خطة A (بدون ضمان)', cls: 'bg-white/10 text-[#C8C8D6] border-white/15' },
  tracking: { label: 'جاري المتابعة (365 يوم)', cls: 'bg-[#7C3AED]/25 text-[#A78BFA] border-[#7C3AED]/45' },
  eligible: { label: 'مستحق للاسترداد', cls: 'bg-[#C8FF2E]/20 text-[#C8FF2E] border-[#C8FF2E]/50' },
  approved: { label: 'تمت الموافقة', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45' },
  paid: { label: 'تم الصرف ✓', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45' },
  ineligible: { label: 'غير مستوفي الشروط', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40' },
};

export default function Course21DayPanel({
  cardId,
  cardCode,
  initialBundle,
}: Course21DayPanelProps) {
  const router = useRouter();
  const [dailyNote, setDailyNote] = useState('');
  const [weekKey, setWeekKey] = useState(getIsoWeekKey());
  const [profileUpdated, setProfileUpdated] = useState(true);
  const [photosCount, setPhotosCount] = useState(3);
  const [weeklyNote, setWeeklyNote] = useState('');

  const rv = initialBundle.returnVideo;
  const [videoUrl, setVideoUrl] = useState(rv?.video_url || '');
  const [confirmedReturn, setConfirmedReturn] = useState(Boolean(rv?.confirmed_card_return));
  const [confirmedBeforeAfter, setConfirmedBeforeAfter] = useState(Boolean(rv?.confirmed_before_after));
  const [confirmedReviewsGained, setConfirmedReviewsGained] = useState(Boolean(rv?.confirmed_reviews_gained));
  const [marketingConsent, setMarketingConsent] = useState(Boolean(rv?.marketing_consent));

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const elig = initialBundle.eligibility;
  const planSpec = CHALLENGE_PLANS[elig.planTier];
  const todayIso = getTodayIsoDate();
  const loggedToday = initialBundle.dailyLogs.some(
    (d) => d.log_date.slice(0, 10) === todayIso && d.applied
  );

  const watchedByDay = new Map<number, string>();
  for (const row of initialBundle.lessonsWatched) {
    watchedByDay.set(row.lesson_day, row.watched_at);
  }

  const refundBadge =
    REFUND_STATUS_LABELS[initialBundle.enrollment?.refund_status || 'not_applicable'] ||
    REFUND_STATUS_LABELS.not_applicable;

  const handleToggleLesson = (day: number) => {
    setErrorMsg(null);
    setStatusMsg(null);
    startTransition(async () => {
      const res = await toggleCourseLessonWatchedAction(cardId, day);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تحديث الدرس.');
        return;
      }
      setStatusMsg(res.watched ? `تم تسجيل مشاهدة درس اليوم ${day}.` : `تم إلغاء تحديد درس اليوم ${day}.`);
      router.refresh();
    });
  };

  const handleLogDaily = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    startTransition(async () => {
      const res = await logDailyApplyAction(cardId, dailyNote);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تسجيل التطبيق اليومي.');
        return;
      }
      setDailyNote('');
      setStatusMsg(`تم تسجيل التطبيق اليومي ليوم ${res.logDate} بنجاح.`);
      router.refresh();
    });
  };

  const handleLogWeekly = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    startTransition(async () => {
      const res = await logWeeklyPhotoUpdateAction(cardId, {
        weekKey,
        profileUpdated,
        photosCount,
        note: weeklyNote,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر حفظ سجل الصور الأسبوعي.');
        return;
      }
      setWeeklyNote('');
      setStatusMsg(`تم حفظ تحديث الأسبوع (${res.weekKey}) بنجاح.`);
      router.refresh();
    });
  };

  const handleSubmitReturnVideo = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    startTransition(async () => {
      const res = await submitReturnVideoAction(cardId, {
        videoUrl,
        confirmedCardReturn: confirmedReturn,
        confirmedBeforeAfter: confirmedBeforeAfter,
        confirmedReviewsGained: confirmedReviewsGained,
        marketingConsent,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر إرسال فيديو تسليم الكارت.');
        return;
      }
      setStatusMsg('تم إرسال فيديو تسليم الكارت وهو قيد المراجعة من الإدارة.');
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {initialBundle.migrationPending && (
        <div className="p-4 rounded-2xl bg-amber-400/15 border border-amber-400/45 text-amber-200 text-xs font-bold text-center">
          جداول تحدي 21 يوم لم تُطبق في قاعدة البيانات بعد (Migration Phase C) — البيانات المعروضة للعرض فقط حتى يتم تشغيل ملف الترحيل.
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold text-center">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
          {errorMsg}
        </div>
      )}

      {/* 1. Plan & 1000 EGP Guarantee Overview */}
      <section className="kuwi-glass rounded-3xl p-5 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-bold text-[#C8FF2E] block mb-1" dir="ltr">
              {cardCode} • 21-DAY CHALLENGE
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              برنامج وكورس تحدي الـ 21 يوم
            </h1>
            <p className="text-xs sm:text-sm text-[#C8C8D6] mt-1 leading-relaxed">
              {planSpec.summaryAr}
            </p>
          </div>
          <span className={`px-3 py-1.5 rounded-full border text-xs font-bold shrink-0 ${refundBadge.cls}`}>
            {refundBadge.label}
          </span>
        </div>

        {/* Plan A vs Plan Premium Comparison */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {(['plan_a', 'plan_premium'] as const).map((tier) => {
            const spec = CHALLENGE_PLANS[tier];
            const isCurrent = elig.planTier === tier;
            return (
              <div
                key={tier}
                className={`p-4 rounded-2xl border flex flex-col gap-2 ${
                  isCurrent
                    ? 'bg-[#7C3AED]/20 border-[#C8FF2E]'
                    : 'bg-white/[0.03] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black text-white">{spec.nameAr}</span>
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-full bg-[#C8FF2E] text-[#0B0B0F] text-[10px] font-black">
                      خطتك الحالية
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-[#C8C8D6]">
                  <span>
                    سعر الشراء للتاجر: <strong className="text-white">{spec.traderBuyEgp} ج.م</strong>
                  </span>
                  <span>
                    سعر البيع: <strong className="text-white">{spec.traderSellRangeEgp}</strong>
                  </span>
                </div>
                <p className="text-[11px] text-[#9A9AB0] leading-relaxed">
                  {spec.hasGuarantee
                    ? 'استرداد ثابت 1000 ج.م بعد 365 يوم (كاش أو رصيد داخل KUWI) عند استيفاء الشروط الخمسة بالكامل.'
                    : 'بدون ضمان استرداد مالي.'}
                </p>
              </div>
            );
          })}
        </div>

        {/* Overall Eligibility Progress Bar */}
        <div className="p-4 rounded-2xl bg-[#1B1B26] border border-white/10 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white">
              نسبة استيفاء الشروط الخمسة: {elig.conditionsMetCount} من 5 ({elig.overallProgressPct}%)
            </span>
            <span className="font-mono text-[#C8FF2E]" dir="ltr">
              اليوم {elig.daysElapsed} / 365
              {elig.daysRemainingUntil365 > 0
                ? ` (متبقي ${elig.daysRemainingUntil365} يوم)`
                : ' (اكتملت 365 يوم)'}
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#C8FF2E] to-[#7C3AED] transition-all duration-500"
              style={{ width: `${Math.max(4, elig.overallProgressPct)}%` }}
            />
          </div>
          <p className="text-[11px] text-[#9A9AB0] leading-relaxed">
            ملاحظة: يمكن صرف الاسترداد في خطة Premium كاش أو رصيد داخل KUWI بعد إتمام 365 يوماً ومراجعة الشروط الخمسة (دون أي وعود مرتبطة ببرامج الولاء).
          </p>
        </div>

        {/* 5 KPI Condition Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {elig.conditions.map((cond, idx) => (
            <div
              key={cond.key}
              className={`p-4 rounded-2xl border flex flex-col justify-between gap-2 ${
                cond.met
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : 'bg-white/[0.04] border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-black text-white">
                  {idx + 1}. {cond.titleAr}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    cond.met
                      ? 'bg-[#C8FF2E] text-[#0B0B0F]'
                      : 'bg-white/10 text-[#C8C8D6]'
                  }`}
                >
                  {cond.progressLabelAr}
                </span>
              </div>
              <p className="text-[11px] text-[#C8C8D6] leading-relaxed">{cond.detailAr}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Daily Apply & Weekly Photo Log Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-white">التطبيق اليومي (الشرط 2)</h2>
              <p className="text-xs text-[#C8C8D6] mt-0.5">
                سجّل تطبيقك اليومي لعرض الكارت للعملاء ({elig.appliedDaysCount} يوم مسجل).
              </p>
            </div>
            {loggedToday && (
              <span className="px-2.5 py-1 rounded-full bg-[#C8FF2E]/20 border border-[#C8FF2E]/45 text-[#C8FF2E] text-[11px] font-bold">
                مسجل اليوم ✓
              </span>
            )}
          </div>

          <form onSubmit={handleLogDaily} className="flex flex-col gap-3">
            <input
              type="text"
              maxLength={300}
              value={dailyNote}
              onChange={(e) => setDailyNote(e.target.value)}
              placeholder="ملاحظة سريعة عن تطبيق النهاردة (اختياري)..."
              className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
            />
            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] kuwi-cta-lime rounded-2xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckIcon size={17} />
              <span>{loggedToday ? 'تحديث سجل النهاردة' : 'تم التطبيق اليوم ✓'}</span>
            </button>
          </form>

          {initialBundle.dailyLogs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {initialBundle.dailyLogs.slice(0, 10).map((d) => (
                <span
                  key={d.id}
                  className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[10px] font-mono text-[#C8C8D6]"
                  dir="ltr"
                >
                  {d.log_date.slice(0, 10)}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h2 className="text-base font-black text-white">تحديث البروفايل والصور الأسبوعي (الشرط 4)</h2>
            <p className="text-xs text-[#C8C8D6] mt-0.5">
              المطلوب تحديث البروفايل + إضافة 2–3 صور جديدة أسبوعياً ({elig.qualifyingWeeksCount} أسبوع مكتمل).
            </p>
          </div>

          <form onSubmit={handleLogWeekly} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-bold text-[#C8C8D6]">الأسبوع</label>
                <input
                  type="text"
                  dir="ltr"
                  value={weekKey}
                  onChange={(e) => setWeekKey(e.target.value)}
                  className="min-h-[44px] px-3 py-2 text-xs font-mono text-left kuwi-input"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-bold text-[#C8C8D6]">عدد الصور المضافة</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  dir="ltr"
                  value={photosCount}
                  onChange={(e) => setPhotosCount(Number(e.target.value || 0))}
                  className="min-h-[44px] px-3 py-2 text-xs font-mono text-left kuwi-input"
                />
              </div>
            </div>

            <label className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-2.5 text-xs font-bold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={profileUpdated}
                onChange={(e) => setProfileUpdated(e.target.checked)}
                className="w-4 h-4 accent-[#C8FF2E]"
              />
              <span>تم تحديث بيانات أو وصف النشاط هذا الأسبوع</span>
            </label>

            <input
              type="text"
              maxLength={300}
              value={weeklyNote}
              onChange={(e) => setWeeklyNote(e.target.value)}
              placeholder="ملاحظة (مثلاً: صور المنيو الجديد)..."
              className="w-full min-h-[44px] px-3.5 py-2 text-xs kuwi-input"
            />

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] kuwi-cta-violet rounded-2xl text-sm font-bold cursor-pointer"
            >
              حفظ سجل الأسبوع
            </button>
          </form>
        </section>
      </div>

      {/* 3. 21-Day Course Curriculum (Condition 1) */}
      <section className="kuwi-glass rounded-3xl p-5 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-white">دروس كورس الـ 21 يوم (الشرط 1)</h2>
            <p className="text-xs text-[#C8C8D6] mt-0.5">
              اضغط على كل درس بعد مشاهدته وتطبيقه ليتم تسجيل تاريخ المشاهدة في حسابك.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-xs font-bold text-[#C8FF2E]">
            {elig.watchedWithin21dCount} / 21 داخل أول 21 يوم
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {COURSE_21D_LESSONS.map((lesson) => {
            const watchedAt = watchedByDay.get(lesson.day);
            const watched = Boolean(watchedAt);
            return (
              <div
                key={lesson.day}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                  watched
                    ? 'bg-[#C8FF2E]/10 border-[#C8FF2E]/45'
                    : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[10px] font-bold text-[#C8FF2E]">
                      اليوم {lesson.day} • {lesson.phaseAr}
                    </span>
                    <span className="text-[11px] font-mono text-[#9A9AB0]" dir="ltr">
                      {lesson.durationMin}m
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-white">{lesson.titleAr}</h3>
                  <p className="text-xs text-[#C8C8D6] mt-1 leading-relaxed">
                    {lesson.actionChecklistAr}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  {watchedAt ? (
                    <span className="text-[10px] font-mono text-[#C8FF2E]" dir="ltr">
                      شُوهد: {new Date(watchedAt).toLocaleDateString('ar-EG')}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#9A9AB0]">لم يُشاهد بعد</span>
                  )}

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggleLesson(lesson.day)}
                    className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      watched
                        ? 'bg-[#C8FF2E] text-[#0B0B0F]'
                        : 'kuwi-glass-interactive text-white'
                    }`}
                  >
                    <CheckIcon size={14} />
                    <span>{watched ? 'تمت المشاهدة ✓' : 'تحديد كمشاهد'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Return Video Submission (Condition 5) */}
      <section className="kuwi-glass rounded-3xl p-5 sm:p-7 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <ShieldIcon size={18} className="text-[#C8FF2E]" />
              <span>فيديو تسليم الكارت والمراجعة (الشرط 5)</span>
            </h2>
            <p className="text-xs text-[#C8C8D6] mt-1 leading-relaxed">
              عند إرجاع الكارت بعد انتهاء المدة، صوّر فيديو يوضح: إرجاع الكارت، حالة البروفايل قبل وبعد، عدد التقييمات المكتسبة، مع الموافقة على الاستخدام التسويقي.
            </p>
          </div>
          {rv && (
            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#C8FF2E]">
              الحالة:{' '}
              {rv.verification_status === 'approved'
                ? 'معتمد ✓'
                : rv.verification_status === 'rejected'
                ? 'مرفوض'
                : 'قيد المراجعة'}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmitReturnVideo} className="flex flex-col gap-3">
          <input
            type="url"
            required
            dir="ltr"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://drive.google.com/... أو رابط الفيديو"
            className="w-full min-h-[48px] px-4 py-2.5 text-sm font-mono text-left kuwi-input"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedReturn}
                onChange={(e) => setConfirmedReturn(e.target.checked)}
                className="w-4 h-4 accent-[#C8FF2E]"
              />
              <span>الفيديو يوثّق تسليم/إرجاع الكارت الفعلي</span>
            </label>
            <label className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedBeforeAfter}
                onChange={(e) => setConfirmedBeforeAfter(e.target.checked)}
                className="w-4 h-4 accent-[#C8FF2E]"
              />
              <span>يوضح حالة البروفايل قبل وبعد</span>
            </label>
            <label className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedReviewsGained}
                onChange={(e) => setConfirmedReviewsGained(e.target.checked)}
                className="w-4 h-4 accent-[#C8FF2E]"
              />
              <span>يوضح عدد التقييمات المكتسبة</span>
            </label>
            <label className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="w-4 h-4 accent-[#C8FF2E]"
              />
              <span>موافق على استخدام الفيديو تسويقياً بواسطة KUWI</span>
            </label>
          </div>

          {rv?.admin_note && (
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-[#C8FF2E]">
              ملاحظة الإدارة: {rv.admin_note}
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="min-h-[50px] px-6 py-3 kuwi-cta-lime rounded-2xl text-sm font-black self-start cursor-pointer"
          >
            {isPending ? 'جاري الإرسال...' : 'إرسال فيديو الإرجاع للمراجعة'}
          </button>
        </form>
      </section>
    </div>
  );
}
