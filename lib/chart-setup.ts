'use client';

import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';

let isRegistered = false;

export function ensureKuwiChartsRegistered(): void {
  if (isRegistered) return;
  Chart.register(
    LineController,
    LineElement,
    PointElement,
    Filler,
    DoughnutController,
    ArcElement,
    BarController,
    BarElement,
    CategoryScale,
    LinearScale,
    Tooltip
  );
  isRegistered = true;
}

export const KUWI_CHART_COLORS = {
  bgCanvas: '#0B0B0F',
  surface: '#13131A',
  surfaceElevated: '#1B1B26',
  lime: '#C8FF2E',
  limeSoft: 'rgba(200, 255, 46, 0.16)',
  violet: '#7C3AED',
  violetSoft: 'rgba(124, 58, 237, 0.22)',
  violetLight: '#A78BFA',
  sky: '#38BDF8',
  amber: '#F59E0B',
  rose: '#FB7185',
  slate: '#64748B',
  textPrimary: '#FFFFFF',
  textSecondary: '#C8C8D6',
  textMuted: '#9A9AB0',
  gridLine: 'rgba(255, 255, 255, 0.07)',
  tooltipBg: '#181824',
  tooltipBorder: 'rgba(255, 255, 255, 0.16)',
  fontFamily: "'Thamanyah Sans', system-ui, -apple-system, sans-serif",
} as const;

export function buildKuwiTooltipConfig() {
  return {
    enabled: true,
    backgroundColor: KUWI_CHART_COLORS.tooltipBg,
    borderColor: KUWI_CHART_COLORS.tooltipBorder,
    borderWidth: 1,
    titleColor: KUWI_CHART_COLORS.textPrimary,
    bodyColor: KUWI_CHART_COLORS.textSecondary,
    padding: 12,
    cornerRadius: 12,
    displayColors: true,
    boxWidth: 10,
    boxHeight: 10,
    boxPadding: 6,
    rtl: true,
    textDirection: 'rtl' as const,
    titleFont: {
      family: KUWI_CHART_COLORS.fontFamily,
      size: 12,
      weight: 700,
    },
    bodyFont: {
      family: KUWI_CHART_COLORS.fontFamily,
      size: 12,
      weight: 500,
    },
  };
}
