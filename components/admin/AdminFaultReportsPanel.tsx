'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CardFaultReport, CardFaultStatus } from '@/types/smart-cards';
import { adminUpdateFaultReportStatusAction } from '@/app/actions/admin';

interface AdminFaultReportsPanelProps {
  faultReports: CardFaultReport[];
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

const REASON_LABELS: Record<string, string> = {
  nfc_dead: 'شريحة NFC لا تعمل',
  qr_damaged: 'رمز QR تالف',
  physical_broken: 'كسر أو تلف مادي',
  wrong_print: 'خطأ في الطباعة',
  other: 'مشكلة أخرى',
};

const STATUS_BADGE: Record<CardFaultStatus, string> = {
  open: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  reviewing: 'bg-[#7C3AED]/20 text-[#C4B5FD] border-[#7C3AED]/45',
  replaced: 'bg-[#C8FF2E]/15 text-[#C8FF2E] border-[#C8FF2E]/35',
  resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
};

export default function AdminFaultReportsPanel({
  faultReports,
  onNotify,
}: AdminFaultReportsPanelProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<'ALL' | CardFaultStatus>('ALL');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const filtered =
    filter === 'ALL' ? faultReports : faultReports.filter((r) => r.status === filter);

  const handleStatusUpdate = (reportId: string, status: CardFaultStatus) => {
    startTransition(async () => {
      const res = await adminUpdateFaultReportStatusAction(reportId, status, noteById[reportId]);
      if (!res.success) {
        onNotify('error', res.error || 'تعذر تحديث حالة البلاغ.');
      } else {
        onNotify('success', 'تم تحديث حالة بلاغ الكارت التالف.');
        router.refresh();
      }
    });
  };

  return (
    <div className="kuwi-admin-surface p-5 sm:p-7 rounded-3xl flex flex-col gap-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">
            بلاغات الكروت التالفة ({filtered.length})
          </h2>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            متابعة شكاوى الأعطال من العملاء والشركات وتحديث حالة الاستبدال.
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'ALL' | CardFaultStatus)}
          className="min-h-[44px] px-3.5 py-2 kuwi-input text-xs font-bold"
        >
          <option value="ALL">كل الحالات</option>
          <option value="open">مفتوح</option>
          <option value="reviewing">قيد المراجعة</option>
          <option value="replaced">تم الاستبدال</option>
          <option value="resolved">تم الحل</option>
          <option value="rejected">مرفوض</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 text-xs text-[#9A9AB0] text-center">
          لا توجد بلاغات أعطال مطابقة للفلتر الحالي.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((rep) => (
            <div
              key={rep.id}
              className="p-4 rounded-2xl border border-white/10 bg-[#0B0B0F] flex flex-col gap-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-black text-sm text-[#C8FF2E]" dir="ltr">
                    {rep.card_code || rep.card_id.slice(0, 8)}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#1B1B26] border border-white/10 text-white font-bold">
                    {REASON_LABELS[rep.reason] || rep.reason}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full border font-bold ${
                      STATUS_BADGE[rep.status] || STATUS_BADGE.open
                    }`}
                  >
                    {rep.status}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#9A9AB0]" dir="ltr">
                  {new Date(rep.created_at).toLocaleString('ar-EG')}
                </span>
              </div>

              {rep.reported_by_email && (
                <div className="text-[#C8C8D6] font-mono" dir="ltr">
                  {rep.reported_by_email}
                </div>
              )}

              {rep.note && (
                <div className="p-3 rounded-xl bg-[#13131A] border border-white/10 text-[#E5E7EB]">
                  {rep.note}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={noteById[rep.id] ?? rep.admin_note ?? ''}
                  onChange={(e) =>
                    setNoteById((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                  placeholder="ملاحظة الإدارة للعميل (اختياري)..."
                  className="flex-1 min-h-[44px] px-3.5 py-2 kuwi-input text-xs"
                />
                <select
                  disabled={isPending}
                  value={rep.status}
                  onChange={(e) =>
                    handleStatusUpdate(rep.id, e.target.value as CardFaultStatus)
                  }
                  className="min-h-[44px] px-3.5 py-2 kuwi-cta-violet rounded-xl text-xs font-bold cursor-pointer"
                >
                  <option value="open">مفتوح (open)</option>
                  <option value="reviewing">قيد المراجعة (reviewing)</option>
                  <option value="replaced">تم الاستبدال (replaced)</option>
                  <option value="resolved">تم الحل (resolved)</option>
                  <option value="rejected">مرفوض (rejected)</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
