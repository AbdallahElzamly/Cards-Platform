'use client';

import React, { useState, useTransition } from 'react';
import { CardReviewsBundle } from '@/types/smart-cards';
import { getCardGoogleReviewsOverviewAction } from '@/app/actions/reviews';
import { CheckIcon, MapPinIcon, ShieldIcon } from '@/components/ui/Icons';

interface GoogleReviewsOverviewPanelProps {
  cardId: string;
  initialBundle?: CardReviewsBundle | null;
}

export default function GoogleReviewsOverviewPanel({
  cardId,
  initialBundle = null,
}: GoogleReviewsOverviewPanelProps) {
  const [bundle, setBundle] = useState<CardReviewsBundle | null>(initialBundle);
  const [showOAuthNote, setShowOAuthNote] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleRefresh = (forceRefresh: boolean) => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await getCardGoogleReviewsOverviewAction(cardId, forceRefresh);
      if (!res.success || !res.bundle) {
        setErrorMsg(res.error || 'تعذر تحديث تقييمات المكان.');
        return;
      }
      setBundle(res.bundle);
    });
  };

  const baseline = bundle?.baseline || null;
  const current = bundle?.current || null;
  const comp = bundle?.comparison || null;

  return (
    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8FF2E] mb-1">
            <MapPinIcon size={14} />
            <span>قراءة التقييمات الرسمية (Read-Only)</span>
          </span>
          <h2 className="text-lg font-black text-white">
            {bundle?.placeName || 'ملخص تقييمات المكان قبل التعاقد والآن'}
          </h2>
          {bundle?.placeId && (
            <p className="text-[11px] font-mono text-[#9A9AB0] mt-0.5 break-all" dir="ltr">
              Place ID: {bundle.placeId}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={isPending}
          onClick={() => handleRefresh(true)}
          className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <span>{isPending ? 'جاري التحديث...' : 'تحديث القراءة'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
          {errorMsg}
        </div>
      )}

      {bundle?.noticeAr && (
        <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/15 text-[#C8C8D6] text-xs leading-relaxed">
          {bundle.noticeAr}
        </div>
      )}

      {/* Before Signing vs Now Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#9A9AB0]">قبل التعاقد (خط الأساس)</span>
            {baseline?.captured_at && (
              <span className="text-[11px] font-mono text-[#9A9AB0]" dir="ltr">
                {new Date(baseline.captured_at).toLocaleDateString('ar-EG')}
              </span>
            )}
          </div>
          {baseline && baseline.source_provider !== 'unavailable' ? (
            <div className="flex items-end justify-between gap-3 pt-1">
              <div>
                <div className="text-[11px] text-[#9A9AB0]">التقييم</div>
                <div className="text-2xl font-black text-white font-mono" dir="ltr">
                  {baseline.baseline_rating !== null ? `${baseline.baseline_rating} / 5` : '—'}
                </div>
              </div>
              <div className="text-left">
                <div className="text-[11px] text-[#9A9AB0]">عدد التقييمات</div>
                <div className="text-2xl font-black text-[#C8C8D6] font-mono" dir="ltr">
                  {baseline.baseline_review_count}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#9A9AB0] leading-relaxed">
              سيتم حفظ خط الأساس تلقائياً فور توفر مفتاح Google Places API وقراءة المكان.
            </p>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#1B1B26] border border-[#7C3AED]/45 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#C8FF2E]">الوضع الحالي (الآن)</span>
            {current?.fetchedAt && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#C8C8D6]">
                {current.fromCache ? 'مخزن مؤقتاً' : 'قراءة مباشرة'}
              </span>
            )}
          </div>
          {current ? (
            <>
              <div className="flex items-end justify-between gap-3 pt-1">
                <div>
                  <div className="text-[11px] text-[#9A9AB0]">التقييم</div>
                  <div className="text-2xl font-black text-white font-mono" dir="ltr">
                    {current.rating !== null ? `${current.rating} / 5` : '—'}
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-[11px] text-[#9A9AB0]">إجمالي التقييمات</div>
                  <div className="text-2xl font-black text-[#C8FF2E] font-mono" dir="ltr">
                    {current.reviewCount}
                  </div>
                </div>
              </div>
              {current.fetchedAt && (
                <div className="text-[10px] font-mono text-[#9A9AB0]" dir="ltr">
                  آخر تحديث: {new Date(current.fetchedAt).toLocaleString('ar-EG')}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-[#C8C8D6] leading-relaxed">
              اضغط «تحديث القراءة» لجلب أحدث تقييمات المكان من الخادم.
            </p>
          )}
        </div>
      </div>

      {/* Delta Summary Strip */}
      {comp && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-center">
            <div className="text-[11px] text-[#9A9AB0]">الفرق في العدد</div>
            <div
              className={`text-base font-black font-mono mt-0.5 ${
                comp.reviewCountDelta > 0 ? 'text-[#C8FF2E]' : 'text-white'
              }`}
              dir="ltr"
            >
              {comp.reviewCountDelta >= 0 ? `+${comp.reviewCountDelta}` : comp.reviewCountDelta}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-center">
            <div className="text-[11px] text-[#9A9AB0]">تغير التقييم</div>
            <div className="text-base font-black font-mono text-white mt-0.5" dir="ltr">
              {comp.ratingDelta === null
                ? '—'
                : comp.ratingDelta >= 0
                ? `+${comp.ratingDelta}`
                : comp.ratingDelta}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-center">
            <div className="text-[11px] text-[#9A9AB0]">المعدل / يوم</div>
            <div className="text-base font-black font-mono text-[#A78BFA] mt-0.5" dir="ltr">
              {comp.avgNewReviewsPerDay}
            </div>
          </div>
        </div>
      )}

      {/* Recent Reviews (Read-Only) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white">أحدث التقييمات (للقراءة فقط)</h3>
          <span className="text-[11px] text-[#9A9AB0]">
            {current?.recentReviews?.length || 0} تقييم معروض
          </span>
        </div>

        {!current || current.recentReviews.length === 0 ? (
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-dashed border-white/15 text-xs text-[#9A9AB0] text-center">
            لا توجد تعليقات حديثة معروضة حالياً.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {current.recentReviews.map((rev, idx) => (
              <article
                key={`${rev.authorName}-${idx}`}
                className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white">{rev.authorName}</span>
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] font-mono text-[11px] font-bold"
                      dir="ltr"
                    >
                      {rev.rating} / 5
                    </span>
                    {rev.relativeTime && (
                      <span className="text-[11px] text-[#9A9AB0]">{rev.relativeTime}</span>
                    )}
                  </div>
                </div>
                {rev.text ? (
                  <p className="text-xs text-[#C8C8D6] leading-relaxed">{rev.text}</p>
                ) : (
                  <p className="text-[11px] text-[#9A9AB0] italic">تقييم بدون نص مكتوب</p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Disabled Placeholder for Future GBP OAuth Direct Reply */}
      <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/5 border border-white/15 text-[#9A9AB0] text-xs font-bold inline-flex items-center justify-center gap-2 opacity-60 cursor-not-allowed"
          >
            <CheckIcon size={14} />
            <span>الرد على التقييمات من المنصة — قريباً (GBP OAuth)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOAuthNote((v) => !v)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] font-bold text-[#C8C8D6] hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ShieldIcon size={13} />
            <span>{showOAuthNote ? 'إخفاء الملاحظة الهندسية' : 'تفاصيل ربط Google Business Profile'}</span>
          </button>
        </div>

        {showOAuthNote && (
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 text-[11px] text-[#C8C8D6] leading-relaxed">
            الرد المباشر على تقييمات العملاء يتطلب ربط حساب النشاط التجاري عبر{' '}
            <strong className="text-white">Google Business Profile OAuth 2.0</strong> (صلاحية{' '}
            <span className="font-mono" dir="ltr">
              business.manage
            </span>
            ) بعد التحقق من ملكية النشاط. في المرحلة الحالية (Phase B) تعرض المنصة التقييمات للقراءة فقط.
          </div>
        )}
      </div>
    </section>
  );
}
