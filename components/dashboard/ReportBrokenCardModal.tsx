'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CardFaultReason, CardFaultReport, CardFaultStatus } from '@/types/smart-cards';
import { reportBrokenCardAction } from '@/app/actions/dashboard';
import { CloseIcon, ShieldIcon } from '@/components/ui/Icons';

interface ReportBrokenCardModalProps {
  cardId: string;
  cardCode: string;
  existingReports?: CardFaultReport[];
}

const FAULT_REASONS: Array<{ value: CardFaultReason; label: string }> = [
  { value: 'nfc_dead', label: 'شريحة NFC لا تقرأ على الموبايل' },
  { value: 'qr_damaged', label: 'رمز QR ممسوح أو غير مقروء' },
  { value: 'physical_broken', label: 'الكارت مكسور أو تالف مادياً' },
  { value: 'wrong_print', label: 'خطأ في الطباعة أو الكود' },
  { value: 'other', label: 'مشكلة أخرى' },
];

const STATUS_LABELS: Record<CardFaultStatus, { label: string; cls: string }> = {
  open: { label: 'مفتوح', cls: 'bg-amber-400/15 border-amber-400/45 text-amber-300' },
  reviewing: { label: 'قيد المراجعة', cls: 'bg-[#7C3AED]/25 border-[#7C3AED]/50 text-[#A78BFA]' },
  replaced: { label: 'تم الاستبدال', cls: 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300' },
  resolved: { label: 'تم الحل', cls: 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300' },
  rejected: { label: 'مرفوض', cls: 'bg-rose-500/15 border-rose-500/45 text-rose-300' },
};

export default function ReportBrokenCardModal({
  cardId,
  cardCode,
  existingReports = [],
}: ReportBrokenCardModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<CardFaultReason>('nfc_dead');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await reportBrokenCardAction({ cardId, reason, note });
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر إرسال البلاغ.');
        return;
      }
      setSuccessMsg('تم تسجيل بلاغ الكارت التالف وإرساله للإدارة للمتابعة.');
      setNote('');
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white">الكارت تالف أو لا يعمل؟</h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            لو الكارت اتكسر أو الـ NFC وقف، ابعت بلاغ عطل لإدارة KUWI فوراً (تحت ضمان 365 يوم).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setOpen(true);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/45 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <ShieldIcon size={15} />
          <span>الإبلاغ عن كارت تالف</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold text-center">
          {successMsg}
        </div>
      )}

      {existingReports.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
          <div className="text-xs font-bold text-[#9A9AB0]">بلاغات العطل السابقة ({existingReports.length})</div>
          {existingReports.map((rep) => {
            const st = STATUS_LABELS[rep.status] || STATUS_LABELS.open;
            const reasonLabel =
              FAULT_REASONS.find((r) => r.value === rep.reason)?.label || rep.reason;
            return (
              <div
                key={rep.id}
                className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{reasonLabel}</span>
                  <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${st.cls}`}>
                    {st.label}
                  </span>
                </div>
                {rep.note && <p className="text-[#C8C8D6]">{rep.note}</p>}
                {rep.admin_note && (
                  <p className="text-[#C8FF2E] text-[11px]">رد الإدارة: {rep.admin_note}</p>
                )}
                <span className="text-[10px] font-mono text-[#9A9AB0]" dir="ltr">
                  {new Date(rep.created_at).toLocaleString('ar-EG')}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full kuwi-glass-strong rounded-3xl p-5 sm:p-6 flex flex-col gap-4 border border-white/15">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-base font-black text-white">إبلاغ عن عطل كارت</h4>
                <span className="text-xs font-mono text-[#C8FF2E]" dir="ltr">
                  {cardCode}
                </span>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setOpen(false)}
                className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#C8C8D6]">سبب العطل</label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as CardFaultReason)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input bg-[#13131A]"
                >
                  {FAULT_REASONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#C8C8D6]">ملاحظات إضافية (اختياري)</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="احكيلنا إيه اللي حصل مع الكارت..."
                  className="w-full px-3.5 py-2.5 text-sm kuwi-input"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 min-h-[48px] kuwi-cta-lime rounded-2xl text-sm font-black cursor-pointer"
                >
                  {isPending ? 'جاري الإرسال...' : 'إرسال البلاغ'}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setOpen(false)}
                  className="min-h-[48px] px-4 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
