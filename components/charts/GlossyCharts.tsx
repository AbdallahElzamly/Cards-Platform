'use client';

import React, { useState } from 'react';
import { ChannelTapPoint, DailySeriesPoint, LeadSourcePoint } from '@/types/smart-cards';

function WowBadge({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) {
    return (
      <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-[#C8C8D6]">
        بداية القياس
      </span>
    );
  }
  if (value > 0) {
    return (
      <span className="px-2.5 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/35 text-[11px] font-bold text-[#C8FF2E]" dir="ltr">
        +{value}% عن الأسبوع اللي فات
      </span>
    );
  }
  if (value < 0) {
    return (
      <span className="px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-[11px] font-bold text-rose-300" dir="ltr">
        {value}% عن الأسبوع اللي فات
      </span>
    );
  }
  return (
    <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-[#C8C8D6]">
      نفس معدل الأسبوع اللي فات
    </span>
  );
}

interface GlossyLineChartProps {
  title: string;
  subtitle?: string;
  series7d: DailySeriesPoint[];
  series30d: DailySeriesPoint[];
  wow: number | null;
}

export function GlossyLineChart({
  title,
  subtitle = 'الزيارات اليومية',
  series7d,
  series30d,
  wow,
}: GlossyLineChartProps) {
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const data = range === '7d' ? series7d : series30d;
  const total = data.reduce((sum, p) => sum + p.count, 0);
  const maxVal = Math.max(4, ...data.map((d) => d.count));

  const W = 520;
  const H = 180;
  const padX = 16;
  const padTop = 18;
  const padBottom = 26;
  const chartW = W - padX * 2;
  const chartH = H - padTop - padBottom;

  const coords = data.map((point, idx) => {
    const x =
      data.length <= 1 ? padX + chartW / 2 : padX + (idx / (data.length - 1)) * chartW;
    const y = padTop + chartH - (point.count / maxVal) * chartH;
    return { x, y, ...point };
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

  const hovered = activeIdx !== null ? coords[activeIdx] : coords[coords.length - 1];

  return (
    <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-medium text-[#9A9AB0] block mb-1">{subtitle}</span>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h3 className="text-lg font-black text-white">{title}</h3>
            <span className="text-2xl font-black font-mono text-[#C8FF2E]">{total}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WowBadge value={wow} />
          <div className="inline-flex p-1 rounded-xl bg-white/5 border border-white/10 text-xs">
            <button
              type="button"
              onClick={() => {
                setRange('7d');
                setActiveIdx(null);
              }}
              className={`min-h-[36px] px-3 rounded-lg font-bold transition cursor-pointer ${
                range === '7d' ? 'bg-[#7C3AED] text-white' : 'text-[#C8C8D6] hover:text-white'
              }`}
            >
              7 أيام
            </button>
            <button
              type="button"
              onClick={() => {
                setRange('30d');
                setActiveIdx(null);
              }}
              className={`min-h-[36px] px-3 rounded-lg font-bold transition cursor-pointer ${
                range === '30d' ? 'bg-[#7C3AED] text-white' : 'text-[#C8C8D6] hover:text-white'
              }`}
            >
              30 يوم
            </button>
          </div>
        </div>
      </div>

      {/* Selected point readout */}
      {hovered && (
        <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10">
          <span className="text-[#C8C8D6]">{hovered.label}</span>
          <span className="font-mono font-bold text-[#C8FF2E]">{hovered.count} زيارة</span>
        </div>
      )}

      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-44 select-none" role="img" aria-label={title}>
          <defs>
            <linearGradient id="kuwiLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#C8FF2E" />
            </linearGradient>
            <linearGradient id="kuwiAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#0B0B0F" stopOpacity="0.0" />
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

          {areaPath && <path d={areaPath} fill="url(#kuwiAreaGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="url(#kuwiLineGrad)"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}

          {coords.map((pt, idx) => {
            const isSelected = activeIdx === idx || (activeIdx === null && idx === coords.length - 1);
            const showTick =
              range === '7d' || idx === 0 || idx === coords.length - 1 || idx % 7 === 0;
            return (
              <g key={pt.date}>
                {showTick && (
                  <text
                    x={pt.x}
                    y={H - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#9A9AB0"
                  >
                    {pt.label}
                  </text>
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 5 : 3}
                  fill={isSelected ? '#C8FF2E' : '#7C3AED'}
                  stroke="#0B0B0F"
                  strokeWidth="2"
                />
                <rect
                  x={pt.x - chartW / Math.max(data.length, 1) / 2}
                  y={0}
                  width={Math.max(12, chartW / Math.max(data.length, 1))}
                  height={H}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

interface GlossyBarChartProps {
  title: string;
  subtitle?: string;
  items: ChannelTapPoint[];
  wow: number | null;
}

export function GlossyBarChart({
  title,
  subtitle = 'أكتر القنوات تفاعلاً',
  items,
  wow,
}: GlossyBarChartProps) {
  const maxVal = Math.max(1, ...items.map((i) => i.count));
  const total = items.reduce((sum, i) => sum + i.count, 0);

  return (
    <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-[#9A9AB0] block mb-1">{subtitle}</span>
          <div className="flex items-baseline gap-2.5">
            <h3 className="text-lg font-black text-white">{title}</h3>
            <span className="text-xl font-black font-mono text-[#C8FF2E]">{total}</span>
          </div>
        </div>
        <WowBadge value={wow} />
      </div>

      <div className="flex flex-col gap-3">
        {items.map((item) => {
          const pct = total === 0 ? 0 : Math.max(6, Math.round((item.count / maxVal) * 100));
          return (
            <div key={item.key} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#C8C8D6]">{item.label}</span>
                <span className="font-mono font-bold text-white">{item.count}</span>
              </div>
              <div className="w-full h-3 rounded-full bg-white/[0.06] overflow-hidden border border-white/[0.06]">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${item.count === 0 ? 0 : pct}%`,
                    background: `linear-gradient(90deg, ${item.color} 0%, #C8FF2E 140%)`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface GlossyDonutChartProps {
  title: string;
  subtitle?: string;
  items: LeadSourcePoint[];
  wow: number | null;
  centerLabel?: string;
}

export function GlossyDonutChart({
  title,
  subtitle = 'التوزيع حسب المصدر',
  items,
  wow,
  centerLabel = 'الإجمالي',
}: GlossyDonutChartProps) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const radius = 48;
  const circumference = 2 * Math.PI * radius;

  const segments = items.reduce<
    Array<LeadSourcePoint & { dash: number; offset: number }>
  >((acc, item) => {
    const prevSum = acc.reduce((s, x) => s + x.dash, 0);
    const dash = total > 0 ? (item.count / total) * circumference : 0;
    acc.push({
      ...item,
      dash,
      offset: -prevSum,
    });
    return acc;
  }, []);

  return (
    <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-[#9A9AB0] block mb-1">{subtitle}</span>
          <h3 className="text-lg font-black text-white">{title}</h3>
        </div>
        <WowBadge value={wow} />
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90" role="img" aria-label={title}>
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="14"
            />
            {total > 0 &&
              segments.map((seg) =>
                seg.dash > 0 ? (
                  <circle
                    key={seg.key}
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={`${seg.dash} ${circumference}`}
                    strokeDashoffset={seg.offset}
                  />
                ) : null
              )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-black font-mono text-white leading-none">{total}</span>
            <span className="text-[11px] text-[#9A9AB0] mt-1">{centerLabel}</span>
          </div>
        </div>

        <div className="flex-1 w-full flex flex-col gap-2.5">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07] text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-[#C8C8D6]">{item.label}</span>
                </div>
                <span className="font-mono font-bold text-white" dir="ltr">
                  {item.count} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
