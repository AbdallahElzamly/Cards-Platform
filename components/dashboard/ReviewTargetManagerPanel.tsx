'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CardTargetChange } from '@/types/smart-cards';
import {
  previewMerchantMapsLinkAction,
  updateReviewCardTargetUrlAction,
} from '@/app/actions/dashboard';
import { CheckIcon, MapPinIcon, ShieldIcon } from '@/components/ui/Icons';

interface ReviewTargetManagerPanelProps {
  cardId: string;
  cardCode: string;
  currentTargetUrl: string | null;
  currentPlaceName?: string | null;
  currentPlaceId?: string | null;
  targetLocked?: boolean;
  changeCount?: number;
  targetChanges?: CardTargetChange[];
}

export default function ReviewTargetManagerPanel({
  cardId,
  cardCode,
  currentTargetUrl,
  currentPlaceName,
  currentPlaceId,
  targetLocked = false,
  changeCount = 0,
  targetChanges = [],
}: ReviewTargetManagerPanelProps) {
  const router = useRouter();
  const [mapsInput, setMapsInput] = useState(currentTargetUrl || '');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<{
    placeName: string;
    placeId: string | null;
    reviewUrl: string;
    resolvedFromShortLink: boolean;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handlePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await previewMerchantMapsLinkAction(cardId, mapsInput);
      if (!res.success || !res.preview) {
        setErrorMsg(res.error || 'تعذر فحص الرابط.');
        return;
      }
      setPreview(res.preview);
    });
  };

  const handleSave = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await updateReviewCardTargetUrlAction(cardId, mapsInput, reason);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تحديث وجهة الكارت.');
        return;
      }
      setPreview(null);
      setReason('');
      setSuccessMsg(
        `تم تحديث الوجهة${res.placeName ? ` إلى (${res.placeName})` : ''} بنجاح.`
      );
      router.refresh();
    });
  };

  const roleLabels: Record<CardTargetChange['changed_by_role'], string> = {
    activation: 'التفعيل الأول',
    merchant: 'صاحب الكارت',
    admin: 'الإدارة العليا',
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-[#C8FF2E] block mb-1" dir="ltr">
              {cardCode}
            </span>
            <h1 className="text-lg font-black text-white">تعديل وجهة كارت التقييمات</h1>
            <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
              تقدر تغيّر مكان خرائط جوجل أو رابط التقييم في أي وقت من غير ما تطبع الكارت من تاني.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/15 text-xs font-bold text-[#C8C8D6]">
              عدد التغييرات: <span className="text-[#C8FF2E] font-mono">{changeCount}</span>
            </span>
            {targetLocked && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-xs font-bold text-amber-300">
                <ShieldIcon size={13} />
                <span>مقفول من الإدارة</span>
              </span>
            )}
          </div>
        </div>

        {(currentPlaceName || currentTargetUrl) && (
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-1">
            <span className="text-[11px] font-bold text-[#9A9AB0]">الوجهة الحالية:</span>
            {currentPlaceName && (
              <div className="text-sm font-black text-white flex items-center gap-1.5">
                <MapPinIcon size={15} className="text-[#C8FF2E] shrink-0" />
                <span>{currentPlaceName}</span>
              </div>
            )}
            {currentPlaceId && (
              <div className="text-[11px] font-mono text-[#9A9AB0] break-all" dir="ltr">
                Place ID: {currentPlaceId}
              </div>
            )}
            {currentTargetUrl && (
              <div className="text-[11px] font-mono text-[#C8C8D6] break-all" dir="ltr">
                {currentTargetUrl}
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold text-center">
            {successMsg}
          </div>
        )}

        <form onSubmit={handlePreview} className="flex flex-col gap-3">
          <input
            type="text"
            required
            dir="ltr"
            disabled={targetLocked || isPending}
            value={mapsInput}
            onChange={(e) => {
              setMapsInput(e.target.value);
              setPreview(null);
            }}
            placeholder="https://maps.app.goo.gl/... أو رابط المكان على خرائط جوجل"
            className="w-full min-h-[48px] px-4 py-3 text-sm font-mono text-left kuwi-input disabled:opacity-50"
          />
          <input
            type="text"
            disabled={targetLocked || isPending}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="سبب التغيير (اختياري، مثلاً: نقل الكارت لفرع المعادي)"
            className="w-full min-h-[44px] px-4 py-2.5 text-xs kuwi-input disabled:opacity-50"
          />

          {!preview ? (
            <button
              type="submit"
              disabled={targetLocked || isPending}
              className="min-h-[48px] py-2.5 px-6 kuwi-cta-lime rounded-2xl text-sm self-start cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'جاري فحص الرابط...' : 'فحص ومعاينة المكان'}
            </button>
          ) : (
            <div className="p-4 rounded-2xl bg-[#1B1B26] border border-[#C8FF2E]/45 flex flex-col gap-3">
              <div className="text-xs font-bold text-[#C8FF2E]">المكان المكتشف:</div>
              <div className="text-base font-black text-white">{preview.placeName}</div>
              <div className="text-[11px] font-mono text-[#C8C8D6] break-all" dir="ltr">
                {preview.reviewUrl}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={targetLocked || isPending}
                  onClick={handleSave}
                  className="min-h-[46px] px-5 py-2.5 kuwi-cta-lime rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckIcon size={15} />
                  <span>{isPending ? 'جاري الحفظ...' : 'تأكيد وحفظ الوجهة الجديدة'}</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setPreview(null)}
                  className="min-h-[46px] px-4 py-2.5 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8C8D6] cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Audit Log */}
      <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-black text-white">سجل تغييرات الوجهة</h2>
          <span className="text-xs text-[#9A9AB0] font-bold">
            {targetChanges.length} سجل
          </span>
        </div>

        {targetChanges.length === 0 ? (
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-dashed border-white/15 text-xs text-[#9A9AB0] text-center">
            لا توجد تغييرات مسجلة بعد لهذا الكارت.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {targetChanges.map((ch) => (
              <div
                key={ch.id}
                className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] text-[11px] font-bold">
                    {roleLabels[ch.changed_by_role] || ch.changed_by_role}
                  </span>
                  <span className="text-[11px] font-mono text-[#9A9AB0]" dir="ltr">
                    {new Date(ch.created_at).toLocaleString('ar-EG')}
                  </span>
                </div>
                {ch.changed_by_email && (
                  <div className="text-[11px] text-[#C8C8D6]" dir="ltr">
                    {ch.changed_by_email}
                  </div>
                )}
                {(ch.old_place_name || ch.new_place_name) && (
                  <div className="text-[#C8C8D6]">
                    <span className="text-[#9A9AB0]">{ch.old_place_name || 'بدون'}</span> ←{' '}
                    <span className="text-white font-bold">{ch.new_place_name || 'بدون'}</span>
                  </div>
                )}
                {ch.new_target_url && (
                  <div className="text-[11px] font-mono text-[#9A9AB0] break-all" dir="ltr">
                    {ch.new_target_url}
                  </div>
                )}
                {ch.reason && <div className="text-[#C8FF2E] text-[11px]">السبب: {ch.reason}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
