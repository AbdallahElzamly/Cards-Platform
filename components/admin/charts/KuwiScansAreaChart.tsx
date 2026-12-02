'use client';

import React, { useEffect, useRef } from 'react';
import { Chart, type ChartDataset } from 'chart.js';
import { AdminTimeseriesPoint, AnalyticsRangeDays } from '@/lib/admin-analytics';
import {
  buildKuwiTooltipConfig,
  ensureKuwiChartsRegistered,
  KUWI_CHART_COLORS,
} from '@/lib/chart-setup';

interface KuwiScansAreaChartProps {
  points: AdminTimeseriesPoint[];
  rangeDays: AnalyticsRangeDays;
  isLoading?: boolean;
}

export default function KuwiScansAreaChart({
  points,
  rangeDays,
  isLoading = false,
}: KuwiScansAreaChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const totalNfc = points.reduce((sum, p) => sum + p.nfc, 0);
  const totalQr = points.reduce((sum, p) => sum + p.qr, 0);
  const totalAll = points.reduce((sum, p) => sum + p.total, 0);
  const hasData = totalAll > 0;

  useEffect(() => {
    if (isLoading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    ensureKuwiChartsRegistered();
    chartRef.current?.destroy();

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const limeGradient = ctx.createLinearGradient(0, 0, 0, 240);
    limeGradient.addColorStop(0, 'rgba(200, 255, 46, 0.24)');
    limeGradient.addColorStop(1, 'rgba(200, 255, 46, 0.0)');

    const violetGradient = ctx.createLinearGradient(0, 0, 0, 240);
    violetGradient.addColorStop(0, 'rgba(124, 58, 237, 0.28)');
    violetGradient.addColorStop(1, 'rgba(124, 58, 237, 0.0)');

    const hasOther = points.some((p) => p.other > 0);
    const datasets: ChartDataset<'line', number[]>[] = [
      {
        label: 'لمسات NFC',
        data: points.map((p) => p.nfc),
        borderColor: KUWI_CHART_COLORS.lime,
        backgroundColor: limeGradient,
        borderWidth: 2,
        tension: 0.35,
        fill: true,
        pointRadius: rangeDays <= 7 ? 3 : 0,
        pointHoverRadius: 5,
        pointBackgroundColor: KUWI_CHART_COLORS.lime,
      },
      {
        label: 'مسحات QR',
        data: points.map((p) => p.qr),
        borderColor: KUWI_CHART_COLORS.violetLight,
        backgroundColor: violetGradient,
        borderWidth: 2,
        tension: 0.35,
        fill: true,
        pointRadius: rangeDays <= 7 ? 3 : 0,
        pointHoverRadius: 5,
        pointBackgroundColor: KUWI_CHART_COLORS.violetLight,
      },
    ];

    if (hasOther) {
      datasets.push({
        label: 'روابط مباشرة',
        data: points.map((p) => p.other),
        borderColor: KUWI_CHART_COLORS.sky,
        backgroundColor: violetGradient,
        borderWidth: 1.5,
        tension: 0.35,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointBackgroundColor: KUWI_CHART_COLORS.sky,
      });
    }

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: points.map((p) => p.shortLabel),
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...buildKuwiTooltipConfig(),
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                return points[idx]?.shortLabel || '';
              },
              label: (ctxItem) =>
                `${ctxItem.dataset.label}: ${Number(ctxItem.raw || 0).toLocaleString('en-US')}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: KUWI_CHART_COLORS.gridLine },
            ticks: {
              color: KUWI_CHART_COLORS.textMuted,
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: rangeDays <= 7 ? 7 : 6,
              font: { family: KUWI_CHART_COLORS.fontFamily, size: 11 },
            },
          },
          y: {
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
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [points, rangeDays, isLoading]);

  return (
    <section
      aria-label={`منحنى اللمسات ومسحات QR خلال آخر ${rangeDays} يوم بإجمالي ${totalAll} زيارة`}
      className="kuwi-admin-surface rounded-3xl p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base sm:text-lg font-black text-white">
            اللمسات ومسحات QR مع الوقت
          </h2>
          <p className="text-xs text-[#9A9AB0] mt-0.5">
            توزيع التفاعل اليومي آخر {rangeDays} يوم بين لمس NFC ومسح الكود
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1B1B26] border border-white/10 text-xs font-bold text-white">
            <span className="w-2 h-2 rounded-full bg-[#C8FF2E]" />
            <span>NFC: {totalNfc.toLocaleString('en-US')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1B1B26] border border-white/10 text-xs font-bold text-[#C8C8D6]">
            <span className="w-2 h-2 rounded-full bg-[#A78BFA]" />
            <span>QR: {totalQr.toLocaleString('en-US')}</span>
          </span>
          <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#7C3AED]/15 border border-[#7C3AED]/35 text-xs font-bold font-mono text-[#C8FF2E]">
            الإجمالي: {totalAll.toLocaleString('en-US')}
          </span>
        </div>
      </div>

      {isLoading ? (
        <div
          className="h-[230px] sm:h-[260px] rounded-2xl bg-[#1B1B26]/70 animate-pulse border border-white/10"
          aria-busy="true"
        />
      ) : (
        <div className="relative h-[230px] sm:h-[260px]">
          <canvas ref={canvasRef} />
          {!hasData && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-[#0B0B0F]/65 backdrop-blur-[2px] border border-dashed border-white/15 px-4 text-center">
              <p className="text-sm font-bold text-white">
                لسه مفيش لمسات متسجلة في الفترة دي
              </p>
              <p className="text-xs text-[#9A9AB0] mt-1">
                أول ما كارت يتلمس أو يتسحب QR، المنحنى هيشتغل تلقائي هنا
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
