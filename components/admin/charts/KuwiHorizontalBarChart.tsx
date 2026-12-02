'use client';

import React, { useEffect, useRef } from 'react';
import { Chart } from 'chart.js';
import { AdminChartFilterPatch } from '@/lib/admin-analytics';
import {
  buildKuwiTooltipConfig,
  ensureKuwiChartsRegistered,
  KUWI_CHART_COLORS,
} from '@/lib/chart-setup';

export interface KuwiBarItem {
  key: string;
  label: string;
  secondaryLabel?: string;
  value: number;
  filter: AdminChartFilterPatch;
  filterLabel: string;
}

interface KuwiHorizontalBarChartProps {
  title: string;
  subtitle: string;
  unitLabel: string;
  barColor?: string;
  items: KuwiBarItem[];
  activeFilterKey?: string | null;
  isLoading?: boolean;
  emptyText: string;
  onSelectBar: (key: string, filter: AdminChartFilterPatch, filterLabel: string) => void;
}

function truncateLabel(raw: string, maxLen = 15): string {
  const clean = raw.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export default function KuwiHorizontalBarChart({
  title,
  subtitle,
  unitLabel,
  barColor = KUWI_CHART_COLORS.lime,
  items,
  activeFilterKey = null,
  isLoading = false,
  emptyText,
  onSelectBar,
}: KuwiHorizontalBarChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const hasData = items.length > 0 && items.some((i) => i.value > 0);

  useEffect(() => {
    if (isLoading || !hasData) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    ensureKuwiChartsRegistered();
    chartRef.current?.destroy();

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    chartRef.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: items.map((i) => truncateLabel(i.label)),
        datasets: [
          {
            label: unitLabel,
            data: items.map((i) => i.value),
            backgroundColor: items.map((i) =>
              activeFilterKey && activeFilterKey === i.key
                ? KUWI_CHART_COLORS.lime
                : barColor
            ),
            borderRadius: 6,
            borderSkipped: false,
            barThickness: 14,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        onHover: (event, elements) => {
          const target = event?.native?.target as HTMLElement | undefined;
          if (target) {
            target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
          }
        },
        onClick: (_event, elements) => {
          if (elements.length === 0) return;
          const item = items[elements[0].index];
          if (item) {
            onSelectBar(item.key, item.filter, item.filterLabel);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...buildKuwiTooltipConfig(),
            callbacks: {
              title: (tooltipItems) => {
                const idx = tooltipItems[0]?.dataIndex ?? 0;
                const item = items[idx];
                if (!item) return '';
                return item.secondaryLabel
                  ? `${item.label} (${item.secondaryLabel})`
                  : item.label;
              },
              label: (ctxItem) =>
                `${Number(ctxItem.raw || 0).toLocaleString('en-US')} ${unitLabel} — اضغط للفلترة`,
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: KUWI_CHART_COLORS.gridLine },
            ticks: {
              color: KUWI_CHART_COLORS.textMuted,
              precision: 0,
              maxTicksLimit: 5,
              font: { family: KUWI_CHART_COLORS.fontFamily, size: 11 },
            },
          },
          y: {
            grid: { display: false },
            border: { color: KUWI_CHART_COLORS.gridLine },
            ticks: {
              color: KUWI_CHART_COLORS.textSecondary,
              font: { family: KUWI_CHART_COLORS.fontFamily, size: 11, weight: 600 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [items, barColor, unitLabel, activeFilterKey, hasData, isLoading, onSelectBar]);

  const dynamicHeight = Math.max(190, items.length * 30 + 36);

  return (
    <section
      aria-label={title}
      className="kuwi-admin-surface rounded-3xl p-5 sm:p-6 flex flex-col gap-4"
    >
      <div>
        <h3 className="text-base font-black text-white">{title}</h3>
        <p className="text-xs text-[#9A9AB0] mt-0.5">{subtitle}</p>
      </div>

      {isLoading ? (
        <div
          className="h-[220px] rounded-2xl bg-[#1B1B26]/70 animate-pulse border border-white/10"
          aria-busy="true"
        />
      ) : !hasData ? (
        <div className="h-[200px] rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 flex flex-col items-center justify-center px-4 text-center">
          <p className="text-sm font-bold text-white">{emptyText}</p>
          <p className="text-xs text-[#9A9AB0] mt-1">
            هتظهر الترتيبات تلقائي أول ما البيانات تتجمع
          </p>
        </div>
      ) : (
        <>
          <div style={{ height: `${dynamicHeight}px` }}>
            <canvas ref={canvasRef} />
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
            {items.slice(0, 6).map((item) => {
              const selected = activeFilterKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectBar(item.key, item.filter, item.filterLabel)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    selected
                      ? 'bg-[#C8FF2E]/15 border-[#C8FF2E] text-white'
                      : 'bg-[#1B1B26] hover:bg-[#232332] border-white/10 text-[#C8C8D6]'
                  }`}
                >
                  <span className="truncate max-w-[140px]">{item.label}</span>
                  <span className="font-mono text-[#C8FF2E]">
                    {item.value.toLocaleString('en-US')}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
