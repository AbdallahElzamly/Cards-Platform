'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AdminClientReviewItem } from '@/app/actions/admin';
import {
  adminRefreshClientReviewsAction,
  adminSetBaselineManualAction,
} from '@/app/actions/reviews';

interface AdminClientReviewsPanelProps {
  clientReviews: AdminClientReviewItem[];
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export default function AdminClientReviewsPanel({
  clientReviews,
  onNotify,
}: AdminClientReviewsPanelProps) {
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingBaselineId, setEditingBaselineId] = useState<string | null>(null);
  const [baseRatingDraft, setBaseRatingDraft] = useState('');
  const [baseCountDraft, setBaseCountDraft] = useState('');
  const [baseDateDraft, setBaseDateDraft] = useState('');
  const [isPending, startTransition] = useTransition();

  const totalGained = clientReviews.reduce(
    (sum, item) => sum + Math.max(0, item.bundle.comparison?.reviewCountDelta || 0),
    0
  );
  const ratedItems = clientReviews.filter(
    (item) => typeof item.bundle.current?.rating === 'number'
  );
  const avgRating =
    ratedItems.length > 0
      ? Math.round(
          (ratedItems.reduce((sum, i) => sum + Number(i.bundle.current?.rating || 0), 0) /
            ratedItems.length) *
            100
        ) / 100
      : null;

  const handleRefresh = (cardId: string) => {
    startTransition(async () => {
      const res = await adminRefreshClientReviewsAction(cardId);
      if (!res.success) {
        onNotify('error', res.error || 'تعذر تحديث قراءة المكان.');
      } else {
        onNotify('success', res.bundle?.noticeAr || 'تم تحديث تقييمات المكان.');
        router.refresh();
      }
    });
  };

  const handleSaveManualBaseline = (e: React.FormEvent, cardId: string) => {
    e.preventDefault();
    startTransition(async () => {
      const parsedRating = baseRatingDraft.trim() ? Number(baseRatingDraft.trim()) : null;
      const parsedCount = Number(baseCountDraft.trim() || 0);
      const res = await adminSetBaselineManualAction(cardId, {
        rating: parsedRating,
        reviewCount: parsedCount,
        capturedAt: baseDateDraft || undefined,
      });
      if (!res.success) {
        onNotify('error', res.error || 'تعذر حفظ خط الأساس.');
      } else {
        onNotify('success', 'تم حفظ خط الأساس (قبل التعاقد) بنجاح.');
        setEditingBaselineId(null);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-col gap-6 text-white">
      {/* Executive Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="kuwi-admin-surface p-5 rounded-3xl">
          <div className="text-xs text-[#9A9AB0] font-semibold">أماكن وكروت التقييمات</div>
          <div className="text-2xl font-black text-white font-mono mt-1">
            {clientReviews.length}
          </div>
        </div>
        <div className="kuwi-admin-surface p-5 rounded-3xl">
          <div className="text-xs text-[#9A9AB0] font-semibold">إجمالي التقييمات المكتسبة</div>
          <div className="text-2xl font-black text-[#C8FF2E] font-mono mt-1" dir="ltr">
            +{totalGained}
          </div>
        </div>
        <div className="kuwi-admin-surface p-5 rounded-3xl">
          <div className="text-xs text-[#9A9AB0] font-semibold">متوسط تقييم العملاء</div>
          <div className="text-2xl font-black text-[#C4B5FD] font-mono mt-1" dir="ltr">
            {avgRating !== null ? `${avgRating} / 5` : '—'}
          </div>
        </div>
      </div>

      {/* Disabled GBP Reply Architecture Banner */}
      <div className="kuwi-admin-surface p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="text-[#C8C8D6] leading-relaxed">
          <strong className="text-white">قراءة التقييمات (Read-Only):</strong> تُجلب البيانات من Google Places API وتُخزَّن مؤقتاً لحماية الكوتا. الرد المباشر معطّل لحين تفعيل{' '}
          <span className="font-mono text-[#C8FF2E]">Google Business Profile OAuth</span>.
        </div>
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="min-h-[42px] px-4 py-1.5 rounded-xl bg-[#1B1B26] border border-white/10 text-[#9A9AB0] font-semibold cursor-not-allowed"
        >
          الرد المباشر — قريباً (GBP OAuth)
        </button>
      </div>

      {clientReviews.length === 0 ? (
        <div className="kuwi-admin-surface p-8 rounded-3xl text-center text-xs text-[#9A9AB0]">
          لا توجد كروت تقييمات أو أماكن مربوطة بـ Place ID حالياً.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {clientReviews.map((item) => {
            const base = item.bundle.baseline;
            const cur = item.bundle.current;
            const comp = item.bundle.comparison;
            const isExpanded = expandedId === item.cardId;
            const isEditingBase = editingBaselineId === item.cardId;

            return (
              <div
                key={item.cardId}
                className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-sm text-[#C8FF2E]" dir="ltr">
                        {item.cardCode}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#1B1B26] border border-white/10 text-white text-xs font-bold">
                        {item.placeName}
                      </span>
                      {item.topCity && (
                        <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/20 text-[#C4B5FD] border border-[#7C3AED]/40 text-[11px] font-bold">
                          أعلى مدينة: {item.topCity}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9A9AB0] mt-1.5">
                      {item.ownerEmail && (
                        <span className="font-mono text-[#C8C8D6]" dir="ltr">
                          {item.ownerEmail}
                        </span>
                      )}
                      {item.placeId && (
                        <span className="font-mono" dir="ltr">
                          Place ID: {item.placeId}
                        </span>
                      )}
                      <span>
                        المسحات: <strong className="text-white">{item.totalScans}</strong> (آخر 14 يوم:{' '}
                        {item.scansLast14d})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleRefresh(item.cardId)}
                      className="min-h-[42px] px-4 py-1.5 kuwi-cta-lime rounded-xl text-xs cursor-pointer disabled:opacity-50"
                    >
                      تحديث القراءة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBaselineId(isEditingBase ? null : item.cardId);
                        setBaseRatingDraft(
                          base?.baseline_rating !== null && base?.baseline_rating !== undefined
                            ? String(base.baseline_rating)
                            : ''
                        );
                        setBaseCountDraft(
                          base ? String(base.baseline_review_count) : ''
                        );
                        setBaseDateDraft(
                          base?.captured_at ? base.captured_at.slice(0, 10) : ''
                        );
                      }}
                      className="min-h-[42px] px-3.5 py-1.5 bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-white font-semibold rounded-xl text-xs cursor-pointer"
                    >
                      ضبط خط الأساس
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.cardId)}
                      className="min-h-[42px] px-3.5 py-1.5 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
                    >
                      {isExpanded
                        ? 'إخفاء التعليقات'
                        : `أحدث التعليقات (${cur?.recentReviews?.length || 0})`}
                    </button>
                  </div>
                </div>

                {/* Before vs Now Comparison Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#0B0B0F] border border-white/10">
                    <div className="text-[#9A9AB0]">قبل التعاقد</div>
                    <div className="font-mono font-bold text-white text-sm mt-1" dir="ltr">
                      {base && base.source_provider !== 'unavailable'
                        ? `${base.baseline_rating ?? '—'}/5 (${base.baseline_review_count})`
                        : 'غير مسجل'}
                    </div>
                    {base?.captured_at && (
                      <div className="text-[10px] font-mono text-[#9A9AB0] mt-0.5" dir="ltr">
                        {new Date(base.captured_at).toLocaleDateString('ar-EG')}
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#0B0B0F] border border-white/10">
                    <div className="text-[#9A9AB0]">الآن</div>
                    <div className="font-mono font-bold text-white text-sm mt-1" dir="ltr">
                      {cur ? `${cur.rating ?? '—'}/5 (${cur.reviewCount})` : '—'}
                    </div>
                    {cur?.fetchedAt && (
                      <div className="text-[10px] font-mono text-[#9A9AB0] mt-0.5" dir="ltr">
                        {new Date(cur.fetchedAt).toLocaleDateString('ar-EG')}
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/35">
                    <div className="text-[#C8FF2E] font-bold">الفرق المكتسب</div>
                    <div className="font-mono font-black text-[#C8FF2E] text-sm mt-1" dir="ltr">
                      {comp
                        ? `${comp.reviewCountDelta >= 0 ? '+' : ''}${comp.reviewCountDelta}`
                        : '—'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/35">
                    <div className="text-[#C4B5FD] font-bold">المعدل اليومي</div>
                    <div className="font-mono font-black text-white text-sm mt-1" dir="ltr">
                      {comp ? `${comp.avgNewReviewsPerDay}/day` : '—'}
                    </div>
                  </div>
                </div>

                {isEditingBase && (
                  <form
                    onSubmit={(e) => handleSaveManualBaseline(e, item.cardId)}
                    className="p-3.5 rounded-2xl bg-[#0B0B0F] border border-white/15 flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs"
                  >
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="5"
                      dir="ltr"
                      value={baseRatingDraft}
                      onChange={(e) => setBaseRatingDraft(e.target.value)}
                      placeholder="التقييم (4.3)"
                      className="sm:w-32 min-h-[42px] px-3 kuwi-input font-mono text-left"
                    />
                    <input
                      type="number"
                      min="0"
                      required
                      dir="ltr"
                      value={baseCountDraft}
                      onChange={(e) => setBaseCountDraft(e.target.value)}
                      placeholder="عدد التقييمات"
                      className="sm:w-36 min-h-[42px] px-3 kuwi-input font-mono text-left"
                    />
                    <input
                      type="date"
                      dir="ltr"
                      value={baseDateDraft}
                      onChange={(e) => setBaseDateDraft(e.target.value)}
                      className="sm:w-40 min-h-[42px] px-3 kuwi-input font-mono text-left"
                    />
                    <button
                      type="submit"
                      disabled={isPending}
                      className="min-h-[42px] px-4 kuwi-cta-lime rounded-xl font-bold cursor-pointer"
                    >
                      حفظ خط الأساس
                    </button>
                  </form>
                )}

                {isExpanded && (
                  <div className="pt-3 border-t border-white/10 flex flex-col gap-2 text-xs">
                    {!cur || cur.recentReviews.length === 0 ? (
                      <div className="text-[#9A9AB0]">لا توجد تعليقات محفوظة لهذا المكان بعد.</div>
                    ) : (
                      cur.recentReviews.map((rev, idx) => (
                        <div
                          key={`${rev.authorName}-${idx}`}
                          className="p-3.5 rounded-xl bg-[#0B0B0F] border border-white/10 flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white">{rev.authorName}</span>
                            <span className="font-mono font-bold text-[#C8FF2E]" dir="ltr">
                              {rev.rating}/5 {rev.relativeTime ? `• ${rev.relativeTime}` : ''}
                            </span>
                          </div>
                          {rev.text && <p className="text-[#C8C8D6] leading-relaxed">{rev.text}</p>}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
