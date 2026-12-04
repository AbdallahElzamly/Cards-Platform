'use client';

import React, { useEffect, useRef } from 'react';
import { Chart } from 'chart.js';
import { AdminChartFilterPatch } from '@/lib/admin-analytics';
import {
  buildKuwiTooltipConfig,
  ensureKuwiChartsRegistered,
  KUWI_CHART_COLORS,
} from '@/lib/chart-setup';

export interface KuwiDonutSliceItem {
  key: string;
  label: string;
  value: number;
  color: string;
  filter: AdminChartFilterPatch;
  filterLabel: string;
}

interface KuwiDonutChartProps {
  title: string;
  subtitle: string;
  centerLabel: string;
  slices: KuwiDonutSliceItem[];
  activeFilterKey?: string | null;
  isLoading?: boolean;
  onSelectSlice: (key: string, filter: AdminChartFilterPatch, filterLabel: string) => void;
}

export default function KuwiDonutChart({
  title,
  subtitle,
  centerLabel,
  slices,
  activeFilterKey = null,
  isLoading = false,
  onSelectSlice,
}: KuwiDonutChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const hasData = total > 0;

  useEffect(() => {
    if (isLoading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    ensureKuwiChartsRegistered();
    chartRef.current?.destroy();

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const displaySlices = hasData
      ? slices.filter((s) => s.value > 0)
      : [
          {
            key: '__empty',
            label: 'لا توجد بيانات',
            value: 1,
            color: 'rgba(255, 255, 255, 0.12)',
            filter: {},
            filterLabel: '',
          },
        ];

    chartRef.current = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: displaySlices.map((s) => s.label),
        datasets: [
          {
            data: displaySlices.map((s) => s.value),
            backgroundColor: displaySlices.map((s) => s.color),
            borderColor: KUWI_CHART_COLORS.surface,
            borderWidth: 2,
            hoverOffset: hasData ? 6 : 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        onHover: (event, elements) => {
          const target = event?.native?.target as HTMLElement | undefined;
          if (target) {
            target.style.cursor = hasData && elements.length > 0 ? 'pointer' : 'default';
          }
        },
        onClick: (_event, elements) => {
          if (!hasData || elements.length === 0) return;
          const hit = displaySlices[elements[0].index];
          if (hit && hit.key !== '__empty') {
            onSelectSlice(hit.key, hit.filter, hit.filterLabel);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...buildKuwiTooltipConfig(),
            enabled: hasData,
            callbacks: {
              label: (ctxItem) => {
                const v = Number(ctxItem.raw || 0);
                const pct = total > 0 ? Math.round((v / total) * 100) : 0;
                return `${ctxItem.label}: ${v.toLocaleString('en-US')} (${pct}%) — اضغط للفلترة`;
              },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [slices, hasData, total, isLoading, onSelectSlice]);

  return (
    <section
      aria-label={`${title}: إجمالي ${total}`}
      className="kuwi-admin-surface rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4"
    >
      <div>
        <h3 className="text-base font-black text-white">{title}</h3>
        <p className="text-xs text-[#9A9AB0] mt-0.5">{subtitle}</p>
      </div>

      {isLoading ? (
        <div
          className="h-[200px] rounded-2xl bg-[#1B1B26]/70 animate-pulse border border-white/10"
          aria-busy="true"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] items-center gap-5">
          <div className="relative h-[170px] w-[170px] mx-auto">
            <canvas ref={canvasRef} />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              <span className="text-2xl font-black font-mono text-white">
                {total.toLocaleString('en-US')}
              </span>
              <span className="text-[11px] font-bold text-[#9A9AB0] mt-0.5">
                {centerLabel}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {slices.map((s) => {
              const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
              const isSelected = activeFilterKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => onSelectSlice(s.key, s.filter, s.filterLabel)}
                  className={`min-h-[44px] w-full px-3.5 py-2 rounded-2xl border text-right flex items-center justify-between gap-3 transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#C8FF2E]/12 border-[#C8FF2E] text-white'
                      : 'bg-[#1B1B26] hover:bg-[#232332] border-white/10 text-[#C8C8D6]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="text-xs font-bold truncate">{s.label}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 font-mono text-xs">
                    <strong className="text-white">{s.value.toLocaleString('en-US')}</strong>
                    <span className="text-[#9A9AB0]">({pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
