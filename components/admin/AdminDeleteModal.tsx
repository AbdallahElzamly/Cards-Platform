'use client';

import React, { useState } from 'react';
import { AdminCardSummary } from '@/app/actions/admin';
import { assessCardDeletionRisk } from '@/lib/admin-cards-query';
import { AlertTriangleIcon, CloseIcon, TrashIcon } from '@/components/ui/Icons';

export interface AdminDeleteModalProps {
  isOpen: boolean;
  mode: 'soft' | 'permanent';
  targetCards: AdminCardSummary[];
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
}

export default function AdminDeleteModal({
  isOpen,
  mode,
  targetCards,
  isPending,
  onCancel,
  onConfirm,
}: AdminDeleteModalProps) {
  const [reason, setReason] = useState('');
  const [permanentConfirmed, setPermanentConfirmed] = useState(false);

  if (!isOpen || targetCards.length === 0) {
    return null;
  }

  const risk = assessCardDeletionRisk(targetCards);
  const single = targetCards.length === 1 ? targetCards[0] : null;
  const previewCards = targetCards.slice(0, 6);
  const remainingCount = Math.max(0, targetCards.length - previewCards.length);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-delete-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-[#13131A] border border-white/15 p-5 sm:p-6 flex flex-col gap-4 text-white"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-300 flex items-center justify-center shrink-0">
              <TrashIcon size={20} />
            </span>
            <div className="min-w-0">
              <h2 id="admin-delete-modal-title" className="text-base sm:text-lg font-black text-white">
                {mode === 'permanent'
                  ? targetCards.length === 1
                    ? 'تأكيد الحذف النهائي للكارت'
                    : `تأكيد الحذف النهائي (${targetCards.length} كروت)`
                  : targetCards.length === 1
                  ? 'نقل الكارت إلى سلة المحذوفات'
                  : `نقل ${targetCards.length} كروت إلى سلة المحذوفات`}
              </h2>
              <p className="text-xs text-[#C8C8D6] mt-0.5">
                {mode === 'permanent'
                  ? 'هذا الإجراء يمسح السجل نهائياً من قاعدة البيانات ولا يمكن التراجع عنه.'
                  : 'سيتم إيقاف الكارت مؤقتاً وإخفاؤه من القائمة مع إمكانية التراجع أو الاستعادة لاحقاً.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق نافذة الحذف"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#C8C8D6] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {/* Target Card Identity Box */}
        <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-3.5 flex flex-col gap-2">
          {single ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs text-[#9A9AB0]">الاسم / الهدف</div>
                <div className="text-sm font-bold text-white truncate">
                  {single.business_card?.full_name || single.target_url || 'كارت غير مفعل'}
                </div>
                {single.owner_email && (
                  <div className="text-[11px] font-mono text-[#9A9AB0] truncate" dir="ltr">
                    {single.owner_email}
                  </div>
                )}
              </div>
              <span
                className="px-3 py-1.5 rounded-xl bg-[#1B1B26] border border-[#7C3AED]/45 text-[#C8FF2E] font-mono text-sm font-bold"
                dir="ltr"
              >
                {single.code}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="text-xs font-bold text-[#C8C8D6]">
                الكروت المحددة ({targetCards.length}):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {previewCards.map((c) => (
                  <span
                    key={c.id}
                    className="px-2.5 py-1 rounded-lg bg-[#1B1B26] border border-white/10 text-xs font-mono text-[#C8FF2E]"
                    dir="ltr"
                  >
                    {c.code}
                    {c.business_card?.full_name ? ` • ${c.business_card.full_name}` : ''}
                  </span>
                ))}
                {remainingCount > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-white/5 text-xs text-[#C8C8D6]">
                    +{remainingCount} أخرى
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Explicit Customer Impact Warning when card is assigned or has taps */}
        {risk.hasRisk && (
          <div className="rounded-2xl bg-amber-500/15 border border-amber-400/45 p-4 flex items-start gap-3">
            <AlertTriangleIcon size={20} className="text-amber-300 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1 text-xs leading-relaxed text-amber-100">
              <span className="font-black text-amber-200">
                تحذير مهم: هذه البطاقة قد تكون مع عميل حالي!
              </span>
              <p>
                {risk.assignedCount > 0 && (
                  <>
                    عدد الكروت المفعّلة أو المربوطة بحساب عميل: <strong>{risk.assignedCount}</strong>.{' '}
                  </>
                )}
                {risk.tappedCount > 0 && (
                  <>
                    عدد الكروت التي سجّلت لمسات NFC/QR: <strong>{risk.tappedCount}</strong> (إجمالي{' '}
                    <strong className="font-mono">{risk.totalScans}</strong> مسحة).{' '}
                  </>
                )}
              </p>
              <p className="text-amber-200/90">
                حذف الكارت سيوقف رابط المسح (<span className="font-mono" dir="ltr">/q/CODE</span>) وصفحة البروفايل فوراً عن الزوار.
              </p>
            </div>
          </div>
        )}

        {mode === 'soft' ? (
          <div>
            <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
              سبب الحذف (اختياري — يُسجل في سجل التدقيق)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={180}
              placeholder="مثال: كارت اختبار / دفعة مكررة"
              className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
            />
          </div>
        ) : (
          <label className="min-h-[44px] flex items-center gap-3 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 cursor-pointer">
            <input
              type="checkbox"
              checked={permanentConfirmed}
              onChange={(e) => setPermanentConfirmed(e.target.checked)}
              className="w-5 h-5 accent-rose-500 shrink-0 cursor-pointer"
            />
            <span className="text-xs font-bold text-rose-100 leading-relaxed">
              أفهم أن الحذف النهائي سيمسح بيانات الكارت نهائياً ولا يمكن استعادته من سلة المحذوفات.
            </span>
          </label>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={isPending || (mode === 'permanent' && !permanentConfirmed)}
            onClick={() => onConfirm(reason.trim() || undefined)}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <TrashIcon size={16} />
            <span>
              {isPending
                ? 'جاري التنفيذ...'
                : mode === 'permanent'
                ? 'تأكيد الحذف النهائي'
                : 'نقل لسلة المحذوفات'}
            </span>
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-[#C8C8D6] hover:text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center transition cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
