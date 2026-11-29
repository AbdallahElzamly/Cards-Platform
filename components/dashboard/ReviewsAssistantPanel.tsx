'use client';

import React, { useEffect, useState, useTransition } from 'react';
import {
  ReviewCountSnapshot,
  ReviewReplyDraft,
  ReviewReplyLanguage,
  ReviewReplyTone,
} from '@/types/smart-cards';
import {
  approveReviewReplyDraftAction,
  checkReviewCountSnapshotAction,
  generateReviewReplyDraftAction,
  getReviewMonitorDataAction,
} from '@/app/actions/reviews';
import { CheckIcon, CopyIcon, SparklesIcon, StarIcon } from '@/components/ui/Icons';

interface ReviewsAssistantPanelProps {
  cardId: string;
  initialPlaceId?: string;
}

export default function ReviewsAssistantPanel({
  cardId,
  initialPlaceId = '',
}: ReviewsAssistantPanelProps) {
  const [snapshots, setSnapshots] = useState<ReviewCountSnapshot[]>([]);
  const [drafts, setDrafts] = useState<ReviewReplyDraft[]>([]);
  const [apiConfigured, setApiConfigured] = useState(false);

  const [placeId, setPlaceId] = useState(initialPlaceId);
  const [manualCount, setManualCount] = useState('');
  const [monitorNotice, setMonitorNotice] = useState<string | null>(null);
  const [monitorErr, setMonitorErr] = useState<string | null>(null);

  const [reviewerName, setReviewerName] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [language, setLanguage] = useState<ReviewReplyLanguage>('ar-EG');
  const [tone, setTone] = useState<ReviewReplyTone>('warm');
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [editableDraft, setEditableDraft] = useState('');
  const [draftStatus, setDraftStatus] = useState<string | null>(null);
  const [draftErr, setDraftErr] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    getReviewMonitorDataAction(cardId).then((res) => {
      if (!active || !res.success) return;
      setSnapshots(res.snapshots);
      setDrafts(res.drafts);
      setApiConfigured(res.apiConfigured);
    });
    return () => {
      active = false;
    };
  }, [cardId]);

  const handleCheckCount = (e: React.FormEvent) => {
    e.preventDefault();
    setMonitorNotice(null);
    setMonitorErr(null);

    const parsedManual = manualCount.trim() ? Number(manualCount.trim()) : undefined;
    const latestPrev = snapshots[0]?.review_count ?? null;

    startTransition(async () => {
      const res = await checkReviewCountSnapshotAction(cardId, {
        placeId: placeId.trim() || undefined,
        manualCount: parsedManual,
        previousCountHint: latestPrev,
      });

      if (!res.success) {
        setMonitorErr(res.error || 'تعذر تحديث القراءة.');
        return;
      }

      if (res.snapshot) {
        setSnapshots((prev) => [res.snapshot!, ...prev].slice(0, 12));
      }
      setMonitorNotice(res.notificationAr || 'تم تسجيل القراءة بنجاح.');
      setManualCount('');
    });
  };

  const handleGenerateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    setDraftStatus(null);
    setDraftErr(null);

    startTransition(async () => {
      const res = await generateReviewReplyDraftAction(cardId, {
        reviewerName,
        reviewText,
        language,
        tone,
      });

      if (!res.success || !res.draft) {
        setDraftErr(res.error || 'تعذر توليد مسودة الرد.');
        return;
      }

      setActiveDraftId(res.draft.id);
      setEditableDraft(res.draft.draft_text);
      setDrafts((prev) => [res.draft!, ...prev].slice(0, 12));
      setDraftStatus('تم تجهيز المسودة — راجعها وعدّلها ثم انسخها يدوياً.');
    });
  };

  const handleApproveAndCopy = () => {
    if (!editableDraft.trim()) return;
    setDraftErr(null);
    startTransition(async () => {
      const res = await approveReviewReplyDraftAction(
        activeDraftId || `draft-${Date.now()}`,
        editableDraft
      );
      if (!res.success) {
        setDraftErr(res.error || 'تعذر اعتماد الرد.');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(res.approvedText || editableDraft);
      }
      setDrafts((prev) =>
        prev.map((d) =>
          d.id === activeDraftId
            ? { ...d, draft_text: editableDraft, status: 'approved' }
            : d
        )
      );
      setDraftStatus('تم اعتماد الرد ونسخه للحافظة! تقدر تلصقه الآن يدوياً للعميل.');
    });
  };

  const latestSnapshot = snapshots[0];

  return (
    <div className="flex flex-col gap-6">
      {/* Review Count Change Monitor */}
      <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] flex items-center justify-center shrink-0">
              <StarIcon size={18} />
            </span>
            <div>
              <h3 className="text-base font-black text-white">متابعة تغيّر عدد التقييمات</h3>
              <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
                متابعة عدد التقييمات من المصادر الرسمية المسموحة فقط (أو وضع القراءة اليدوي Stub عند عدم ربط API).
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1.5 rounded-full border text-[11px] font-bold self-start shrink-0 ${
              apiConfigured
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                : 'bg-white/5 border-white/15 text-[#C8C8D6]'
            }`}
          >
            {apiConfigured ? 'Google Places API مفعّل' : 'وضع بيانات Stub / يدوي'}
          </span>
        </div>

        <form onSubmit={handleCheckCount} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
              Google Place ID (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={placeId}
              onChange={(e) => setPlaceId(e.target.value)}
              placeholder="ChIJ..."
              className="w-full min-h-[44px] px-3.5 text-xs font-mono text-left kuwi-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
              عدد التقييمات الحالي (للتجربة / اليدوي)
            </label>
            <input
              type="number"
              min={0}
              dir="ltr"
              value={manualCount}
              onChange={(e) => setManualCount(e.target.value)}
              placeholder={latestSnapshot ? String(latestSnapshot.review_count) : '42'}
              className="w-full min-h-[44px] px-3.5 text-xs font-mono text-left kuwi-input"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer disabled:opacity-60"
            >
              {isPending ? 'جاري الفحص...' : 'تسجيل وفحص التغيير'}
            </button>
          </div>
        </form>

        {monitorNotice && (
          <div className="p-3.5 rounded-2xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/40 text-xs font-bold text-[#C8FF2E]">
            {monitorNotice}
          </div>
        )}
        {monitorErr && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-400/40 text-xs font-bold text-rose-200">
            {monitorErr}
          </div>
        )}

        {snapshots.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {snapshots.slice(0, 3).map((snap) => (
              <div
                key={snap.id}
                className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-base font-black font-mono text-white">
                    {snap.review_count}
                  </div>
                  <div className="text-[11px] text-[#9A9AB0]">
                    {new Date(snap.checked_at).toLocaleDateString('ar-EG', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-bold ${
                    snap.delta > 0
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : snap.delta < 0
                      ? 'bg-rose-500/15 text-rose-300'
                      : 'bg-white/10 text-[#C8C8D6]'
                  }`}
                >
                  {snap.delta > 0 ? `+${snap.delta}` : snap.delta}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* AI Review Reply Drafts (Owner Approves — Never Auto-Post) */}
      <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] flex items-center justify-center shrink-0">
              <SparklesIcon size={18} />
            </span>
            <div>
              <h3 className="text-base font-black text-white">
                مساعد الرد على التقييمات (مسودة يراجعها المالك)
              </h3>
              <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
                اكتب أو الصق تقييم العميل واحصل على مسودة رد بالعامية المصرية أو الإنجليزية للمراجعة والنسخ اليدوي — KUWI لا ينشر أي رد تلقائياً.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleGenerateDraft} className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                اسم العميل (اختياري)
              </label>
              <input
                type="text"
                maxLength={60}
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="مثال: أحمد"
                className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">لغة الرد</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as ReviewReplyLanguage)}
                className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
              >
                <option value="ar-EG" className="bg-[#13131A]">
                  العامية المصرية
                </option>
                <option value="en" className="bg-[#13131A]">
                  English
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">أسلوب الرد</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as ReviewReplyTone)}
                className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
              >
                <option value="warm" className="bg-[#13131A]">
                  ودود ومرحب
                </option>
                <option value="professional" className="bg-[#13131A]">
                  احترافي ورسمي
                </option>
                <option value="apologetic" className="bg-[#13131A]">
                  اعتذار ومتابعة مشكلة
                </option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
              نص تعليق / تقييم العميل
            </label>
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="مثال: الخدمة سريعة والمكان نظيف جداً، شكراً لكم..."
              className="w-full px-3.5 py-2.5 text-xs kuwi-input"
            />
          </div>

          <button
            type="submit"
            disabled={isPending || reviewText.trim().length < 3}
            className="min-h-[46px] px-5 py-2 kuwi-cta-violet rounded-xl text-xs self-start cursor-pointer disabled:opacity-50"
          >
            {isPending ? 'جاري تجهيز المسودة...' : 'توليد مسودة الرد'}
          </button>
        </form>

        {editableDraft && (
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-[#C8FF2E]/35 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C8FF2E]">
                مسودة الرد (عدّلها براحتك قبل النسخ)
              </span>
              <span className="text-[11px] text-[#9A9AB0]">نشر يدوي فقط بواسطة المالك</span>
            </div>
            <textarea
              rows={4}
              value={editableDraft}
              onChange={(e) => setEditableDraft(e.target.value)}
              dir={language === 'en' ? 'ltr' : 'rtl'}
              className="w-full px-3.5 py-2.5 text-xs kuwi-input leading-relaxed"
            />
            <button
              type="button"
              onClick={handleApproveAndCopy}
              disabled={isPending}
              className="min-h-[46px] px-5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-2 self-start cursor-pointer"
            >
              {draftStatus?.includes('نسخه') ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
              <span>اعتماد ونسخ الرد</span>
            </button>
          </div>
        )}

        {draftStatus && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-xs font-bold text-emerald-200">
            {draftStatus}
          </div>
        )}
        {draftErr && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/35 text-xs font-bold text-rose-200">
            {draftErr}
          </div>
        )}

        {drafts.length > 0 && (
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            <span className="text-xs font-bold text-[#9A9AB0]">آخر المسودات المحفوظة</span>
            {drafts.slice(0, 3).map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
              >
                <p className="text-xs text-[#C8C8D6] line-clamp-1">{d.draft_text}</p>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    d.status === 'approved'
                      ? 'bg-[#C8FF2E]/15 text-[#C8FF2E]'
                      : 'bg-white/10 text-[#C8C8D6]'
                  }`}
                >
                  {d.status === 'approved' ? 'معتمد' : 'مسودة'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
