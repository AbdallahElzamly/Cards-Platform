'use client';

import React from 'react';
import { CardTargetChange } from '@/types/smart-cards';
import { AdminDailyScanStat, AdminGeoCityStat } from '@/app/actions/admin';

interface AdminTargetChangesPanelProps {
  targetChanges: CardTargetChange[];
  scanCities: AdminGeoCityStat[];
  dailyScans: AdminDailyScanStat[];
}

const ROLE_LABELS: Record<CardTargetChange['changed_by_role'], string> = {
  activation: 'تفعيل أول مرة',
  merchant: 'تاجر',
  admin: 'مشرف عام',
};

export default function AdminTargetChangesPanel({
  targetChanges,
  scanCities,
  dailyScans,
}: AdminTargetChangesPanelProps) {
  const maxDaily = Math.max(1, ...dailyScans.map((d) => d.count));

  return (
    <div className="flex flex-col gap-6 text-white">
      {/* Platform Geo & Daily Scans */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col gap-4">
          <div>
            <h2 className="text-base font-black text-white">
              المسحات اليومية على المنصة (آخر 14 يوم)
            </h2>
            <p className="text-xs text-[#C8C8D6] mt-0.5">
              إجمالي تفاعلات NFC و QR لجميع أنواع الكروت.
            </p>
          </div>
          <div className="flex items-end gap-1.5 h-32 pt-4">
            {dailyScans.map((d) => {
              const heightPct = Math.max(6, Math.round((d.count / maxDaily) * 100));
              return (
                <div
                  key={d.date}
                  className="flex-1 flex flex-col items-center gap-1 group"
                  title={`${d.date}: ${d.count}`}
                >
                  <span className="text-[10px] font-mono text-[#C8C8D6]">{d.count}</span>
                  <div className="w-full bg-[#0B0B0F] border border-white/10 rounded-t-lg h-20 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-gradient-to-t from-[#7C3AED] to-[#C8FF2E] rounded-t-lg transition-all"
                      style={{ height: `${d.count === 0 ? 4 : heightPct}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-[#9A9AB0]">
                    {d.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col gap-4">
          <div>
            <h2 className="text-base font-black text-white">
              خريطة المدن والمناطق التقريبية
            </h2>
            <p className="text-xs text-[#C8C8D6] mt-0.5">
              توزيع المسحات التقريبي من ترويسات Cloudflare (بدون GPS).
            </p>
          </div>
          {scanCities.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 text-xs text-[#9A9AB0] text-center">
              لا توجد بيانات مدن مسجلة بعد.
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
              {scanCities.map((c) => (
                <div
                  key={c.location}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-xs"
                >
                  <span className="font-bold text-white">{c.location}</span>
                  <span className="font-mono font-bold text-[#C8FF2E]">{c.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Global Target Changes Audit Log */}
      <div className="kuwi-admin-surface p-5 sm:p-7 rounded-3xl flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-black text-white">
            سجل تغييرات وجهات الكروت ({targetChanges.length})
          </h2>
          <p className="text-xs text-[#C8C8D6] mt-0.5">
            كل تعديل تم على روابط التقييم أو التفعيل (مين غيّر، إمتى، القديم والجديد).
          </p>
        </div>

        {targetChanges.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 text-xs text-[#9A9AB0] text-center">
            لا توجد تغييرات مسجلة بعد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#9A9AB0]">
                  <th className="pb-3 pr-2 font-semibold">الكارت</th>
                  <th className="pb-3 px-2 font-semibold">بواسطة</th>
                  <th className="pb-3 px-2 font-semibold">القديم ← الجديد</th>
                  <th className="pb-3 px-2 font-semibold">السبب</th>
                  <th className="pb-3 pl-2 font-semibold">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {targetChanges.map((ch) => (
                  <tr key={ch.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-2 font-mono font-black text-[#C8FF2E]" dir="ltr">
                      {ch.card_code || ch.card_id.slice(0, 8)}
                    </td>
                    <td className="py-3 px-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 font-bold text-[#C4B5FD]">
                        {ROLE_LABELS[ch.changed_by_role] || ch.changed_by_role}
                      </span>
                      {ch.changed_by_email && (
                        <div className="text-[11px] font-mono text-[#9A9AB0] mt-1" dir="ltr">
                          {ch.changed_by_email}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2 max-w-xs">
                      <div className="text-[#C8C8D6] truncate">
                        {ch.old_place_name || ch.old_target_url || '—'} ←{' '}
                        <span className="font-bold text-white">
                          {ch.new_place_name || ch.new_target_url || 'تمت إعادة الضبط'}
                        </span>
                      </div>
                      {ch.new_target_url && (
                        <div className="text-[10px] font-mono text-[#9A9AB0] truncate mt-0.5" dir="ltr">
                          {ch.new_target_url}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2 text-[#C8C8D6]">{ch.reason || '—'}</td>
                    <td className="py-3 pl-2 font-mono text-[11px] text-[#9A9AB0]" dir="ltr">
                      {new Date(ch.created_at).toLocaleString('ar-EG')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
