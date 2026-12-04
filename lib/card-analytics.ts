import type {
  AnalyticsDateRangeKey,
  AnalyticsEventRecord,
  AnalyticsLeadRecord,
  AnalyticsScanRecord,
  CardAnalyticsSummary,
  ChannelTapPoint,
  CityBreakdownPoint,
  DailySeriesPoint,
  DeviceBreakdownPoint,
  LeadSourcePoint,
} from '@/types/smart-cards';

const DAY_MS = 86_400_000;

function toStartOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

function toEndOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
}

function computeDeltaPercent(current: number, previous: number): number | null {
  if (current === 0 && previous === 0) return null;
  if (previous === 0) return 100;
  return Math.round(((current - previous) / previous) * 100);
}

function normalizeSource(raw?: string | null): 'nfc' | 'qr' | 'direct' | 'share' {
  if (raw === 'nfc' || raw === 'qr' || raw === 'share') return raw;
  return 'direct';
}

function normalizeDevice(raw?: string | null): 'ios' | 'android' | 'desktop' | 'other' {
  const lower = (raw || '').trim().toLowerCase();
  if (lower === 'ios') return 'ios';
  if (lower === 'android') return 'android';
  if (lower === 'desktop') return 'desktop';
  return 'other';
}

function resolveWindow(params: {
  rangeKey: AnalyticsDateRangeKey;
  customFrom?: string;
  customTo?: string;
  now?: Date;
}): {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  days: number;
  periodLabel: string;
} {
  const now = params.now || new Date();
  const presetDays: Record<Exclude<AnalyticsDateRangeKey, 'custom'>, number> = {
    '7d': 7,
    '14d': 14,
    '30d': 30,
    '90d': 90,
  };

  if (params.rangeKey === 'custom' && params.customFrom && params.customTo) {
    const parsedFrom = new Date(`${params.customFrom}T00:00:00.000Z`);
    const parsedTo = new Date(`${params.customTo}T23:59:59.999Z`);
    if (!Number.isNaN(parsedFrom.getTime()) && !Number.isNaN(parsedTo.getTime())) {
      const start = parsedFrom.getTime() <= parsedTo.getTime() ? parsedFrom : parsedTo;
      const end = parsedFrom.getTime() <= parsedTo.getTime() ? parsedTo : parsedFrom;
      const startDay = toStartOfUtcDay(start);
      const endDay = toEndOfUtcDay(end);
      const days = Math.min(
        180,
        Math.max(1, Math.round((toStartOfUtcDay(endDay).getTime() - startDay.getTime()) / DAY_MS) + 1)
      );
      const durationMs = days * DAY_MS;
      const prevEndMs = startDay.getTime() - 1;
      const prevStartMs = prevEndMs - durationMs + 1;
      return {
        startMs: startDay.getTime(),
        endMs: endDay.getTime(),
        prevStartMs,
        prevEndMs,
        days,
        periodLabel: `من ${params.customFrom} إلى ${params.customTo}`,
      };
    }
  }

  const days = params.rangeKey === 'custom' ? 30 : presetDays[params.rangeKey];
  const todayEnd = toEndOfUtcDay(now);
  const startDay = toStartOfUtcDay(new Date(todayEnd.getTime() - (days - 1) * DAY_MS));
  const durationMs = days * DAY_MS;
  const prevEndMs = startDay.getTime() - 1;
  const prevStartMs = prevEndMs - durationMs + 1;

  return {
    startMs: startDay.getTime(),
    endMs: todayEnd.getTime(),
    prevStartMs,
    prevEndMs,
    days,
    periodLabel: `آخر ${days} يوم`,
  };
}

export function computePerCardAnalytics(params: {
  scans: AnalyticsScanRecord[];
  events: AnalyticsEventRecord[];
  leads: AnalyticsLeadRecord[];
  rangeKey: AnalyticsDateRangeKey;
  customFrom?: string;
  customTo?: string;
  now?: Date;
}): CardAnalyticsSummary {
  const win = resolveWindow(params);

  // Build daily buckets
  const bucketMap = new Map<string, number>();
  const dayKeys: Array<{ date: string; label: string }> = [];
  for (let i = 0; i < win.days; i++) {
    const d = new Date(win.startMs + i * DAY_MS);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    dayKeys.push({ date: iso, label });
    bucketMap.set(iso, 0);
  }

  let views = 0;
  let previousPeriodViews = 0;
  let nfcTaps = 0;
  let qrScans = 0;
  let directVisits = 0;
  let shareVisits = 0;

  const cityCounts = new Map<string, number>();
  const deviceCounts: Record<'ios' | 'android' | 'desktop' | 'other', number> = {
    ios: 0,
    android: 0,
    desktop: 0,
    other: 0,
  };

  for (const s of params.scans) {
    const ts = new Date(s.scanned_at).getTime();
    if (Number.isNaN(ts)) continue;

    if (ts >= win.startMs && ts <= win.endMs) {
      views++;
      const dayIso = new Date(ts).toISOString().slice(0, 10);
      if (bucketMap.has(dayIso)) {
        bucketMap.set(dayIso, (bucketMap.get(dayIso) || 0) + 1);
      }

      const src = normalizeSource(s.source);
      if (src === 'nfc') nfcTaps++;
      else if (src === 'qr') qrScans++;
      else if (src === 'share') shareVisits++;
      else directVisits++;

      const dev = normalizeDevice(s.device_type);
      deviceCounts[dev]++;

      const rawCity = (s.city || '').trim();
      const rawRegion = (s.region || '').trim();
      const rawCountry = (s.country || '').trim();
      if (rawCity || rawRegion || rawCountry) {
        const area = [rawCity, rawRegion && rawRegion !== rawCity ? rawRegion : '']
          .filter(Boolean)
          .join('، ');
        const cleanCity = area
          ? rawCountry
            ? `${area} (${rawCountry})`
            : area
          : rawCountry;
        if (cleanCity) {
          cityCounts.set(cleanCity, (cityCounts.get(cleanCity) || 0) + 1);
        }
      }
    } else if (ts >= win.prevStartMs && ts <= win.prevEndMs) {
      previousPeriodViews++;
    }
  }

  let linkClicks = 0;
  let prevLinkClicks = 0;
  let saveContactCount = 0;
  let prevSaveContactCount = 0;

  const channelMap = {
    save_contact: 0,
    whatsapp: 0,
    call: 0,
    linkedin: 0,
    instagram: 0,
    google_review: 0,
    other: 0,
  };

  for (const ev of params.events) {
    const ts = new Date(ev.created_at).getTime();
    if (Number.isNaN(ts)) continue;

    if (ts >= win.startMs && ts <= win.endMs) {
      linkClicks++;
      if (ev.event_type === 'save_contact') saveContactCount++;
      if (ev.event_type in channelMap) {
        channelMap[ev.event_type as keyof typeof channelMap]++;
      } else {
        channelMap.other++;
      }
    } else if (ts >= win.prevStartMs && ts <= win.prevEndMs) {
      prevLinkClicks++;
      if (ev.event_type === 'save_contact') prevSaveContactCount++;
    }
  }

  let leadsCount = 0;
  let prevLeadsCount = 0;
  for (const lead of params.leads) {
    const ts = new Date(lead.created_at).getTime();
    if (Number.isNaN(ts)) continue;
    if (ts >= win.startMs && ts <= win.endMs) leadsCount++;
    else if (ts >= win.prevStartMs && ts <= win.prevEndMs) prevLeadsCount++;
  }

  const conversions = leadsCount + saveContactCount;
  const conversionRate =
    views === 0 ? 0 : Math.min(100, Math.round((conversions / views) * 1000) / 10);

  const prevConversions = prevLeadsCount + prevSaveContactCount;
  const prevConversionRate =
    previousPeriodViews === 0
      ? 0
      : Math.min(100, Math.round((prevConversions / previousPeriodViews) * 1000) / 10);

  const conversionDeltaPct =
    conversionRate === 0 && prevConversionRate === 0
      ? null
      : prevConversionRate === 0
      ? 100
      : Math.round(((conversionRate - prevConversionRate) / prevConversionRate) * 100);

  const series: DailySeriesPoint[] = dayKeys.map((k) => ({
    date: k.date,
    label: k.label,
    count: bucketMap.get(k.date) || 0,
  }));

  const channelTaps: ChannelTapPoint[] = [
    { key: 'save_contact', label: 'حفظ جهة الاتصال', count: channelMap.save_contact, color: '#C8FF2E' },
    { key: 'whatsapp', label: 'واتساب', count: channelMap.whatsapp, color: '#34D399' },
    { key: 'call', label: 'اتصال مباشر', count: channelMap.call, color: '#7C3AED' },
    { key: 'linkedin', label: 'LinkedIn', count: channelMap.linkedin, color: '#A78BFA' },
    { key: 'instagram', label: 'Instagram', count: channelMap.instagram, color: '#F472B6' },
    { key: 'google_review', label: 'رابط تقييم جوجل', count: channelMap.google_review, color: '#FBBF24' },
  ];

  const sources: LeadSourcePoint[] = [
    { key: 'nfc', label: 'لمسة NFC', count: nfcTaps, color: '#C8FF2E' },
    { key: 'qr', label: 'مسح QR', count: qrScans, color: '#7C3AED' },
    { key: 'direct', label: 'رابط مباشر', count: directVisits, color: '#38BDF8' },
    { key: 'share', label: 'مشاركة', count: shareVisits, color: '#A78BFA' },
  ];

  const topCities: CityBreakdownPoint[] = Array.from(cityCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([city, count]) => ({
      city,
      count,
      pct: views > 0 ? Math.round((count / views) * 100) : 0,
    }));

  const devices: DeviceBreakdownPoint[] = [
    {
      key: 'ios',
      label: 'آيفون (iOS)',
      count: deviceCounts.ios,
      pct: views > 0 ? Math.round((deviceCounts.ios / views) * 100) : 0,
      color: '#C8FF2E',
    },
    {
      key: 'android',
      label: 'أندرويد (Android)',
      count: deviceCounts.android,
      pct: views > 0 ? Math.round((deviceCounts.android / views) * 100) : 0,
      color: '#34D399',
    },
    {
      key: 'desktop',
      label: 'كمبيوتر (Desktop)',
      count: deviceCounts.desktop,
      pct: views > 0 ? Math.round((deviceCounts.desktop / views) * 100) : 0,
      color: '#7C3AED',
    },
    {
      key: 'other',
      label: 'أخرى',
      count: deviceCounts.other,
      pct: views > 0 ? Math.round((deviceCounts.other / views) * 100) : 0,
      color: '#9A9AB0',
    },
  ];

  return {
    views,
    previousPeriodViews,
    viewsDeltaPct: computeDeltaPercent(views, previousPeriodViews),
    nfcTaps,
    qrScans,
    directVisits,
    shareVisits,
    linkClicks,
    linkClicksDeltaPct: computeDeltaPercent(linkClicks, prevLinkClicks),
    leadsCount,
    saveContactCount,
    conversionRate,
    conversionDeltaPct,
    series,
    channelTaps,
    sources,
    topCities,
    devices,
    periodLabel: win.periodLabel,
  };
}
