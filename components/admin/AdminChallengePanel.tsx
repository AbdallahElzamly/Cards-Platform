'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AdminClientChallengeItem } from '@/app/actions/admin';
import {
  adminUpsertChallengeEnrollmentAction,
  adminVerifyReturnVideoAction,
} from '@/app/actions/challenge';
import {
  CHALLENGE_PLANS,
  ChallengePlanTier,
  ChallengeRefundStatus,
} from '@/lib/challenge-21d';

interface AdminChallengePanelProps {
  clientChallenges: AdminClientChallengeItem[];
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export default function AdminChallengePanel({
  clientChallenges,
  onNotify,
}: AdminChallengePanelProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<'ALL' | 'plan_a' | 'plan_premium' | 'video_pending'>('ALL');
  const [videoNoteById, setVideoNoteById] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const filtered = clientChallenges.filter((item) => {
    if (filter === 'plan_a') return item.bundle.eligibility.planTier === 'plan_a';
    if (filter === 'plan_premium') return item.bundle.eligibility.planTier === 'plan_premium';
    if (filter === 'video_pending') {
      return item.bundle.returnVideo?.verification_status === 'pending';
    }
    return true;
  });

  const premiumCount = clientChallenges.filter(
    (c) => c.bundle.eligibility.planTier === 'plan_premium'
  ).length;
  const eligibleCount = clientChallenges.filter(
    (c) => c.bundle.eligibility.eligibleFor1000EgpRefund
  ).length;
  const pendingVideosCount = clientChallenges.filter(
    (c) => c.bundle.returnVideo?.verification_status === 'pending'
  ).length;

  const handleUpdatePlan = (
    cardId: string,
    planTier: ChallengePlanTier,
    refundStatus?: ChallengeRefundStatus,
    refundPayoutMethod?: 'cash' | 'credit' | null
  ) => {
    startTransition(async () => {
      const res = await adminUpsertChallengeEnrollmentAction(cardId, {
        planTier,
        refundStatus,
        refundPayoutMethod,
      });
      if (!res.success) {
        onNotify('error', res.error || 'تعذر تحديث خطة التحدي.');
      } else {
        onNotify('success', 'تم تحديث خطة التحدي وحالة الضمان بنجاح.');
        router.refresh();
      }
    });
  };

  const handleVerifyVideo = (
    cardId: string,
    status: 'approved' | 'rejected' | 'pending'
  ) => {
    startTransition(async () => {
      const res = await adminVerifyReturnVideoAction(cardId, status, videoNoteById[cardId]);
      if (!res.success) {
        onNotify('error', res.error || 'تعذر تحديث حالة الفيديو.');
      } else {
        onNotify('success', 'تم تحديث حالة مراجعة الفيديو.');
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-col gap-6 text-white">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="kuwi-admin-surface p-5 rounded-3xl">
          <div className="text-xs text-[#9A9AB0] font-semibold">مشتركو خطة Premium (ضمان 1000 ج.م)</div>
          <div className="text-2xl font-black text-white font-mono mt-1">{premiumCount}</div>
        </div>
        <div className="kuwi-admin-surface p-5 rounded-3xl">
          <div className="text-xs text-[#9A9AB0] font-semibold">مستحقون للاسترداد الآن (365 يوم + 5/5)</div>
          <div className="text-2xl font-black text-[#C8FF2E] font-mono mt-1">{eligibleCount}</div>
        </div>
        <div className="kuwi-admin-surface p-5 rounded-3xl">
          <div className="text-xs text-[#9A9AB0] font-semibold">فيديوهات بانتظار المراجعة</div>
          <div className="text-2xl font-black text-amber-300 font-mono mt-1">{pendingVideosCount}</div>
        </div>
      </div>

      <div className="kuwi-admin-surface p-5 sm:p-7 rounded-3xl flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-white">
              متابعة كورس الـ 21 يوم وأهلية ضمان 1000 ج.م ({filtered.length})
            </h2>
            <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
              خطة A (300/350–400 بدون ضمان) • خطة Premium (350/500–600 استرداد 1000 ج.م بعد 365 يوم كاش أو رصيد).
            </p>
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="min-h-[44px] px-3.5 py-2 kuwi-input text-xs font-bold"
          >
            <option value="ALL">كل الكروت</option>
            <option value="plan_premium">خطة Premium فقط</option>
            <option value="plan_a">خطة A فقط</option>
            <option value="video_pending">فيديوهات بانتظار المراجعة</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 text-xs text-[#9A9AB0] text-center">
            لا توجد كروت مطابقة للفلتر الحالي.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filtered.map((item) => {
              const el = item.bundle.eligibility;
              const en = item.bundle.enrollment;
              const rv = item.bundle.returnVideo;
              const currentPlan = el.planTier;
              const currentStatus = en?.refund_status || (currentPlan === 'plan_premium' ? 'tracking' : 'not_applicable');
              const currentPayout = en?.refund_payout_method || '';

              return (
                <div
                  key={item.cardId}
                  className="p-5 rounded-2xl border border-white/10 bg-[#0B0B0F] flex flex-col gap-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-sm text-[#C8FF2E]" dir="ltr">
                          {item.cardCode}
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-[#1B1B26] border border-white/10 font-bold text-white">
                          {item.placeName}
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C4B5FD] font-bold">
                          {CHALLENGE_PLANS[currentPlan].nameAr}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full font-bold border ${
                            el.eligibleFor1000EgpRefund
                              ? 'bg-[#C8FF2E]/15 text-[#C8FF2E] border-[#C8FF2E]/35'
                              : 'bg-white/5 text-[#C8C8D6] border-white/15'
                          }`}
                        >
                          {el.conditionsMetCount}/5 شروط ({el.overallProgressPct}%) • يوم {el.daysElapsed}/365
                        </span>
                      </div>
                      {item.ownerEmail && (
                        <div className="font-mono text-[11px] text-[#9A9AB0] mt-1.5" dir="ltr">
                          {item.ownerEmail}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        disabled={isPending}
                        value={currentPlan}
                        onChange={(e) =>
                          handleUpdatePlan(
                            item.cardId,
                            e.target.value as ChallengePlanTier,
                            e.target.value === 'plan_premium' ? 'tracking' : 'not_applicable',
                            en?.refund_payout_method || null
                          )
                        }
                        className="min-h-[42px] px-3 py-1.5 kuwi-input font-semibold"
                      >
                        <option value="plan_a">خطة A (بدون ضمان)</option>
                        <option value="plan_premium">خطة Premium (1000 ج.م)</option>
                      </select>

                      {currentPlan === 'plan_premium' && (
                        <>
                          <select
                            disabled={isPending}
                            value={currentStatus}
                            onChange={(e) =>
                              handleUpdatePlan(
                                item.cardId,
                                'plan_premium',
                                e.target.value as ChallengeRefundStatus,
                                en?.refund_payout_method || null
                              )
                            }
                            className="min-h-[42px] px-3 py-1.5 kuwi-input font-semibold"
                          >
                            <option value="tracking">قيد المتابعة (tracking)</option>
                            <option value="eligible">مستحق (eligible)</option>
                            <option value="approved">معتمد (approved)</option>
                            <option value="paid">تم الصرف (paid)</option>
                            <option value="ineligible">غير مستوفي (ineligible)</option>
                          </select>

                          <select
                            disabled={isPending}
                            value={currentPayout}
                            onChange={(e) =>
                              handleUpdatePlan(
                                item.cardId,
                                'plan_premium',
                                currentStatus as ChallengeRefundStatus,
                                (e.target.value || null) as 'cash' | 'credit' | null
                              )
                            }
                            className="min-h-[42px] px-3 py-1.5 kuwi-input font-semibold"
                          >
                            <option value="">طريقة الصرف...</option>
                            <option value="cash">كاش (Cash)</option>
                            <option value="credit">رصيد KUWI (Credit)</option>
                          </select>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 5 KPI Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {el.conditions.map((cond) => (
                      <div
                        key={cond.key}
                        className={`p-3 rounded-xl border ${
                          cond.met
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                            : 'bg-[#13131A] border-white/10 text-[#C8C8D6]'
                        }`}
                      >
                        <div className="font-bold truncate">{cond.titleAr}</div>
                        <div className="font-mono text-[11px] mt-1">{cond.progressLabelAr}</div>
                      </div>
                    ))}
                  </div>

                  {/* Return video review */}
                  {rv && (
                    <div className="p-4 rounded-xl bg-[#13131A] border border-white/10 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                          href={rv.video_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          dir="ltr"
                          className="font-mono font-bold text-[#C4B5FD] hover:underline break-all"
                        >
                          {rv.video_url} ↗
                        </a>
                        <span className="font-bold text-[#C8FF2E]">
                          حالة الفيديو: {rv.verification_status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px] text-[#C8C8D6]">
                        <span>تسليم الكارت: {rv.confirmed_card_return ? '✓' : '✗'}</span>
                        <span>قبل/بعد: {rv.confirmed_before_after ? '✓' : '✗'}</span>
                        <span>التقييمات المكتسبة: {rv.confirmed_reviews_gained ? '✓' : '✗'}</span>
                        <span>موافقة التسويق: {rv.marketing_consent ? '✓' : '✗'}</span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={videoNoteById[item.cardId] ?? rv.admin_note ?? ''}
                          onChange={(e) =>
                            setVideoNoteById((prev) => ({
                              ...prev,
                              [item.cardId]: e.target.value,
                            }))
                          }
                          placeholder="ملاحظة المراجعة..."
                          className="flex-1 min-h-[42px] px-3 py-1.5 kuwi-input"
                        />
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleVerifyVideo(item.cardId, 'approved')}
                          className="min-h-[42px] px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl cursor-pointer"
                        >
                          اعتماد الفيديو
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleVerifyVideo(item.cardId, 'rejected')}
                          className="min-h-[42px] px-4 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl cursor-pointer"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
