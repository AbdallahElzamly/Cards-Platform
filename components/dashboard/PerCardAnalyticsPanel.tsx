'use client';

import React, { useMemo, useState } from 'react';
import { computePerCardAnalytics } from '@/lib/card-analytics';
import {
  AnalyticsDateRangeKey,
  RawCardAnalyticsBundle,
} from '@/types/smart-cards';
import { GlossyBarChart, GlossyDonutChart } from '@/components/charts/GlossyCharts';
import { ChartIcon, MapPinIcon, ShieldIcon } from '@/components/ui/Icons';

interface PerCardAnalyticsPanelProps {
  rawAnalytics?: RawCardAnalyticsBundle;
}

const RANGE_OPTIONS: Array<{ id: AnalyticsDateRangeKey; label: string }> = [
  { id: '7d', label: '7 أيام' },
  { id: '14d', label: '14 يوم' },
  { id: '30d', label: '30 يوم' },
  { id: '90d', label: '90 يوم' },
  { id: 'custom', label: 'مخصص' },
];

function PeriodDeltaBadge({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-[#9A9AB0]">
        بداية القياس
      </span>
    );
  }
  if (value > 0) {
    return (
      <span
        className="px-2 py-0.5 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/35 text-[10px] font-bold text-[#C8FF2E]"
        dir="ltr"
      >
        +{value}%
      </span>
    );
  }
  if (value < 0) {
    return (
      <span
        className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-[10px] font-bold text-rose-300"
        dir="ltr"
      >
        {value}%
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-[#C8C8D6]">
      0%
    </span>
  );
}

export default function PerCardAnalyticsPanel({ rawAnalytics }: PerCardAnalyticsPanelProps) {
  const [rangeKey, setRangeKey] = useState<AnalyticsDateRangeKey>('30d');
  const [customFrom, setCustomFrom] = useState<string>(() => {
    const d = new Date(Date.now() - 29 * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [activeDayIdx, setActiveDayIdx] = useState<number | null>(null);

  const summary = useMemo(() => {
    return computePerCardAnalytics({
      scans: rawAnalytics?.scans || [],
      events: rawAnalytics?.events || [],
      leads: rawAnalytics?.leads || [],
      rangeKey,
      customFrom,
      customTo,
    });
  }, [rawAnalytics, rangeKey, customFrom, customTo]);

  const series = summary.series;
  const maxVal = Math.max(4, ...series.map((p) => p.count));
  const W = 540;
  const H = 186;
  const padX = 18;
  const padTop = 18;
  const padBottom = 26;
  const chartW = W - padX * 2;
  const chartH = H - padTop - padBottom;

  const coords = series.map((pt, idx) => {
    const x = series.length <= 1 ? padX + chartW / 2 : padX + (idx / (series.length - 1)) * chartW;
    const y = padTop + chartH - (pt.count / maxVal) * chartH;
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((pt, idx) => {
      if (idx === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      const prev = coords[idx - 1];
      const cx = ((prev.x + pt.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : '';

  const safeIdx =
    activeDayIdx !== null && activeDayIdx < coords.length
      ? activeDayIdx
      : Math.max(0, coords.length - 1);
  const selectedDay = coords[safeIdx];

  return (
    <div className="flex flex-col gap-5">
      {/* Date Filter Bar */}
      <div className="kuwi-glass rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ChartIcon size={17} className="text-[#C8FF2E] shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">تحليلات البطاقة التفصيلية</h2>
              <p className="text-[11px] text-[#9A9AB0]">
                الفترة الحالية: {summary.periodLabel} • مقارنة تلقائية بالفترة السابقة ({summary.previousPeriodViews} زيارة)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {RANGE_OPTIONS.map((opt) => {
              const active = rangeKey === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setRangeKey(opt.id);
                    setActiveDayIdx(null);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 border ${
                    active
                      ? 'bg-[#7C3AED] border-[#C8FF2E]/50 text-white'
                      : 'bg-white/5 border-white/10 text-[#C8C8D6] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {rangeKey === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            <div>
              <label htmlFor="analytics-from-date" className="block text-[11px] text-[#9A9AB0] mb-1">
                من تاريخ
              </label>
              <input
                id="analytics-from-date"
                type="date"
                dir="ltr"
                value={customFrom}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  setActiveDayIdx(null);
                }}
                className="w-full px-3.5 py-2 text-sm font-mono kuwi-input"
              />
            </div>
            <div>
              <label htmlFor="analytics-to-date" className="block text-[11px] text-[#9A9AB0] mb-1">
                إلى تاريخ
              </label>
              <input
                id="analytics-to-date"
                type="date"
                dir="ltr"
                value={customTo}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setActiveDayIdx(null);
                }}
                className="w-full px-3.5 py-2 text-sm font-mono kuwi-input"
              />
            </div>
          </div>
        )}
      </div>

      {/* 5 Core KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="kuwi-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#C8C8D6]">المشاهدات</span>
            <PeriodDeltaBadge value={summary.viewsDeltaPct} />
          </div>
          <div className="text-2xl font-black font-mono text-white">{summary.views}</div>
          <div className="text-[11px] text-[#9A9AB0]">الفترة السابقة: {summary.previousPeriodViews}</div>
        </div>

        <div className="kuwi-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
          <span className="text-[11px] font-medium text-[#C8C8D6]">لمسات NFC</span>
          <div className="text-2xl font-black font-mono text-[#C8FF2E]">{summary.nfcTaps}</div>
          <div className="text-[11px] text-[#9A9AB0]">عبر ?src=nfc</div>
        </div>

        <div className="kuwi-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
          <span className="text-[11px] font-medium text-[#C8C8D6]">مسحات QR</span>
          <div className="text-2xl font-black font-mono text-[#A78BFA]">{summary.qrScans}</div>
          <div className="text-[11px] text-[#9A9AB0]">عبر ?src=qr</div>
        </div>

        <div className="kuwi-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#C8C8D6]">نقرات الروابط</span>
            <PeriodDeltaBadge value={summary.linkClicksDeltaPct} />
          </div>
          <div className="text-2xl font-black font-mono text-white">{summary.linkClicks}</div>
          <div className="text-[11px] text-[#9A9AB0]">واتساب، اتصال، سوشيال</div>
        </div>

        <div className="col-span-2 sm:col-span-1 kuwi-glass rounded-2xl p-4 flex flex-col justify-between gap-2 border-[#7C3AED]/45">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#C8C8D6]">معدل التحويل</span>
            <PeriodDeltaBadge value={summary.conversionDeltaPct} />
          </div>
          <div className="text-2xl font-black font-mono text-[#C8FF2E]" dir="ltr">
            {summary.conversionRate}%
          </div>
          <div className="text-[11px] text-[#9A9AB0]">
            {summary.saveContactCount} حفظ رقم • {summary.leadsCount} عميل
          </div>
        </div>
      </div>

      {/* Time-Series Chart */}
      <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs text-[#9A9AB0] block mb-0.5">منحنى الزيارات اليومي</span>
            <h3 className="text-base sm:text-lg font-black text-white">{summary.periodLabel}</h3>
          </div>
          {selectedDay && (
            <div className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs flex items-center gap-2">
              <span className="text-[#C8C8D6]">{selectedDay.label}</span>
              <span className="font-mono font-bold text-[#C8FF2E]">{selectedDay.count} زيارة</span>
            </div>
          )}
        </div>

        <div className="w-full overflow-hidden">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-44 select-none" role="img" aria-label="الزيارات اليومية">
            <defs>
              <linearGradient id="kuwiPhase1Line" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#C8FF2E" />
              </linearGradient>
              <linearGradient id="kuwiPhase1Area" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#0B0B0F" stopOpacity="0" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75, 1].map((step) => {
              const gy = padTop + chartH * (1 - step);
              return (
                <line
                  key={step}
                  x1={padX}
                  x2={W - padX}
                  y1={gy}
                  y2={gy}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray="4 4"
                />
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#kuwiPhase1Area)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="url(#kuwiPhase1Line)"
                strokeWidth="3"
                strokeLinecap="round"
              />
            )}

            {coords.map((pt, idx) => {
              const isSelected = idx === safeIdx;
              const tickStep = coords.length <= 10 ? 1 : Math.max(2, Math.ceil(coords.length / 6));
              const showTick = idx === 0 || idx === coords.length - 1 || idx % tickStep === 0;
              return (
                <g key={pt.date}>
                  {showTick && (
                    <text x={pt.x} y={H - 6} textAnchor="middle" fontSize="10" fill="#9A9AB0">
                      {pt.label}
                    </text>
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5 : 2.5}
                    fill={isSelected ? '#C8FF2E' : '#7C3AED'}
                    stroke="#0B0B0F"
                    strokeWidth="2"
                  />
                  <rect
                    x={pt.x - chartW / Math.max(coords.length, 1) / 2}
                    y={0}
                    width={Math.max(10, chartW / Math.max(coords.length, 1))}
                    height={H}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveDayIdx(idx)}
                    onClick={() => setActiveDayIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Channel Clicks + Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlossyBarChart
          title="نقرات الروابط والقنوات"
          subtitle="أكتر أزرار اتضغطت في الفترة المحددة"
          items={summary.channelTaps}
          wow={summary.linkClicksDeltaPct}
        />
        <GlossyDonutChart
          title="مصادر الزيارات"
          subtitle="توزيع NFC و QR والروابط المباشرة"
          items={summary.sources}
          wow={summary.viewsDeltaPct}
          centerLabel="زيارة"
        />
      </div>

      {/* Top Cities + iOS/Android Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-[#9A9AB0] block mb-0.5">التوزيع الجغرافي</span>
              <h3 className="text-base sm:text-lg font-black text-white">أكثر المدن تفاعلاً</h3>
            </div>
            <MapPinIcon size={18} className="text-[#C8FF2E]" />
          </div>

          {summary.topCities.length === 0 ? (
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-dashed border-white/15 text-xs text-[#9A9AB0] text-center">
              لسه مفيش بيانات مدن كفاية في الفترة دي — هتظهر تلقائياً مع الزيارات الجديدة.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {summary.topCities.map((c) => (
                <div key={c.city} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white truncate">{c.city}</span>
                    <span className="font-mono text-[#C8FF2E]" dir="ltr">
                      {c.count} ({c.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#C8FF2E] to-[#7C3AED]"
                      style={{ width: `${Math.max(8, c.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <span className="text-xs font-medium text-[#9A9AB0] block mb-0.5">أنظمة التشغيل</span>
            <h3 className="text-base sm:text-lg font-black text-white">توزيع الأجهزة (iOS / Android)</h3>
          </div>

          <div className="flex flex-col gap-3">
            {summary.devices.map((dev) => (
              <div key={dev.key} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#C8C8D6]">{dev.label}</span>
                  <span className="font-mono font-bold text-white" dir="ltr">
                    {dev.count} ({dev.pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${dev.count === 0 ? 0 : Math.max(6, dev.pct)}%`,
                      backgroundColor: dev.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-[11px] text-[#9A9AB0]">
            <ShieldIcon size={14} className="text-[#C8FF2E] shrink-0" />
            <span>إحصائيات بخصوصية كاملة: لا يتم تخزين أي عنوان IP خام للزوار.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
