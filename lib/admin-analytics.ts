import { CardProduct, CardStatus } from '@/types/smart-cards';

export type AnalyticsRangeDays = 7 | 30 | 90;

export interface KpiDelta {
  direction: 'up' | 'down' | 'flat' | 'new';
  percent: number | null;
  label: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export interface AdminKpiMetric {
  key: 'total_cards' | 'active_cards' | 'scans' | 'new_cards_week' | 'free_profiles' | 'orders';
  label: string;
  subtitle: string;
  current: number;
  previous: number;
  allTime?: number;
  sparkline: number[];
  delta: KpiDelta;
}

export interface AdminTimeseriesPoint {
  date: string;
  shortLabel: string;
  total: number;
  nfc: number;
  qr: number;
  other: number;
}

export interface AdminStatusBreakdown {
  assigned: number;
  unassigned: number;
  lost: number;
  suspended: number;
  deleted: number;
  totalAll: number;
}

export interface AdminProductSlice {
  product: CardProduct;
  label: string;
  count: number;
}

export interface AdminTopCardItem {
  cardId: string;
  code: string;
  label: string;
  product: CardProduct;
  batchName: string | null;
  status: CardStatus;
  scans: number;
  allTimeScans: number;
}

export interface AdminBatchBarItem {
  batchName: string;
  count: number;
  activeCount: number;
}

export interface AdminCityRankItem {
  governorate: string;
  count: number;
  sharePercent: number;
}

export interface AdminActivityEvent {
  id: string;
  kind: 'scan' | 'card_created' | 'soft_delete' | 'restore' | 'permanent_delete' | string;
  cardCode: string;
  label: string;
  source: string;
  city: string | null;
  batchName: string | null;
  reason: string | null;
  count: number;
  occurredAt: string;
}

export interface AdminCommandCenterAnalytics {
  rangeDays: AnalyticsRangeDays;
  generatedAt: string;
  source: 'rpc' | 'fallback';
  kpis: {
    totalCards: AdminKpiMetric;
    activeCards: AdminKpiMetric;
    scans: AdminKpiMetric;
    newCardsWeek: AdminKpiMetric;
    freeProfiles: AdminKpiMetric;
    orders: AdminKpiMetric;
  };
  timeseries: AdminTimeseriesPoint[];
  statusBreakdown: AdminStatusBreakdown;
  productBreakdown: AdminProductSlice[];
  topCards: AdminTopCardItem[];
  byBatch: AdminBatchBarItem[];
  topCities: AdminCityRankItem[];
  activityFeed: AdminActivityEvent[];
}

export interface AdminChartFilterPatch {
  view?: 'active' | 'trash';
  q?: string;
  status?: 'ALL' | CardStatus;
  product?: 'ALL' | CardProduct;
  batch?: string;
  freeOnly?: boolean;
}

export function parseAnalyticsRangeDays(raw: unknown): AnalyticsRangeDays {
  const n = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10);
  if (n === 7 || n === 30 || n === 90) return n;
  return 30;
}

export function computePeriodDelta(currentRaw: number, previousRaw: number): KpiDelta {
  const current = Number.isFinite(currentRaw) ? Math.max(0, currentRaw) : 0;
  const previous = Number.isFinite(previousRaw) ? Math.max(0, previousRaw) : 0;

  if (previous === 0 && current === 0) {
    return {
      direction: 'flat',
      percent: 0,
      label: 'نفس المعدل (٠%)',
      tone: 'neutral',
    };
  }

  if (previous === 0 && current > 0) {
    return {
      direction: 'new',
      percent: null,
      label: 'جديد الفترة دي',
      tone: 'positive',
    };
  }

  const rawPct = Math.round(((current - previous) / previous) * 100);
  if (rawPct === 0) {
    return {
      direction: 'flat',
      percent: 0,
      label: 'نفس المعدل عن الفترة اللي فاتت',
      tone: 'neutral',
    };
  }

  if (rawPct > 0) {
    const clamped = Math.min(rawPct, 999);
    return {
      direction: 'up',
      percent: clamped,
      label: `+${clamped}% عن الفترة اللي فاتت`,
      tone: 'positive',
    };
  }

  return {
    direction: 'down',
    percent: rawPct,
    label: `${rawPct}% عن الفترة اللي فاتت`,
    tone: 'negative',
  };
}

const GOV_RULES: Array<[RegExp, string]> = [
  [/\b(cairo|new cairo|nasr city|maadi|heliopolis|zamalek|shobra|shoubra|helwan|madinaty|rehab)\b|القاهرة|القاهره|مدينة نصر|المعادي|مصر الجديدة|التجمع/i, 'القاهرة'],
  [/\b(giza|dokki|mohandessin|6th of october|october|sheikh zayed|zayed|haram|faisal|imbaba)\b|الجيزة|الجيزه|أكتوبر|اكتوبر|الشيخ زايد|المهندسين|الدقي|الهرم/i, 'الجيزة'],
  [/\b(alexandria|alex|borg el arab|smouha|sidi gaber)\b|الإسكندرية|الاسكندرية|اسكندرية|اسكندريه/i, 'الإسكندرية'],
  [/\b(mansoura|dakahlia|mit ghamr|talkha)\b|المنصورة|المنصوره|الدقهلية|الدقهليه/i, 'الدقهلية'],
  [/\b(tanta|mahalla|el-mahalla|gharbia|kafr el-zayat)\b|طنطا|المحلة|الغربية|الغربيه/i, 'الغربية'],
  [/\b(zagazig|sharkia|sharqia|10th of ramadan|tenth of ramadan|belbeis)\b|الزقازيق|الشرقية|الشرقيه|العاشر من رمضان/i, 'الشرقية'],
  [/\b(banha|benha|qalyubia|shubra el kheima|obour)\b|بنها|القليوبية|القليوبيه|العبور|شبرا الخيمة/i, 'القليوبية'],
  [/\b(shibin|shebin|menoufia|sadat city)\b|شبين الكوم|المنوفية|المنوفيه|السادات/i, 'المنوفية'],
  [/\b(damanhur|beheira|kafr el-dawar)\b|دمنهور|البحيرة|البحيره|كفر الدوار/i, 'البحيرة'],
  [/\b(port said|portsaid|bur said)\b|بورسعيد/i, 'بورسعيد'],
  [/\b(ismailia|ismailiya)\b|الإسماعيلية|الاسماعيلية|اسماعيليه/i, 'الإسماعيلية'],
  [/\b(suez|ain sokhna)\b|السويس|العين السخنة/i, 'السويس'],
  [/\b(damietta|new damietta)\b|دمياط/i, 'دمياط'],
  [/\b(kafr el sheikh|kafr el-sheikh|kafr elsheikh)\b|كفر الشيخ/i, 'كفر الشيخ'],
  [/\b(fayoum|faiyum)\b|الفيوم/i, 'الفيوم'],
  [/\b(beni suef|bani suef)\b|بني سويف/i, 'بني سويف'],
  [/\b(minya|al minya)\b|المنيا/i, 'المنيا'],
  [/\b(asyut|assiut)\b|أسيوط|اسيوط/i, 'أسيوط'],
  [/\b(sohag)\b|سوهاج/i, 'سوهاج'],
  [/\b(qena)\b|قنا/i, 'قنا'],
  [/\b(luxor)\b|الأقصر|الاقصر/i, 'الأقصر'],
  [/\b(aswan)\b|أسوان|اسوان/i, 'أسوان'],
  [/\b(hurghada|el gouna|red sea|marsa alam|safaga)\b|الغردقة|الغردقه|البحر الأحمر|الجونة/i, 'البحر الأحمر'],
  [/\b(sharm el sheikh|sharm|dahab|south sinai)\b|شرم الشيخ|دهب|جنوب سيناء/i, 'جنوب سيناء'],
  [/\b(arish|north sinai)\b|العريش|شمال سيناء/i, 'شمال سيناء'],
  [/\b(matruh|marsa matruh|el alamein|alamein|north coast)\b|مطروح|مرسى مطروح|العلمين/i, 'مطروح'],
  [/\b(kharga|new valley)\b|الوادي الجديد/i, 'الوادي الجديد'],
];

export function normalizeEgyptGovernorate(
  rawCity?: string | null,
  rawCountry?: string | null
): string {
  const country = (rawCountry || '').trim().toUpperCase();
  let city = (rawCity || '').trim();
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {
      // keep raw city string
    }
  }

  if (!city || city === 'غير محدد' || city.toLowerCase() === 'unknown') {
    if (country && country !== 'EG' && country !== 'EGYPT') {
      return 'خارج مصر';
    }
    return 'غير محدد';
  }

  for (const [pattern, gov] of GOV_RULES) {
    if (pattern.test(city)) {
      return gov;
    }
  }

  if (country && country !== 'EG' && country !== 'EGYPT') {
    return 'خارج مصر';
  }

  return city;
}

export function mergeCityRanks(
  rawCities: Array<{ city?: string | null; country?: string | null; count?: number | null }>
): AdminCityRankItem[] {
  const counts = new Map<string, number>();
  let total = 0;

  for (const row of rawCities) {
    const cnt = Math.max(0, Number(row?.count) || 0);
    if (cnt === 0) continue;
    const gov = normalizeEgyptGovernorate(row?.city, row?.country);
    counts.set(gov, (counts.get(gov) || 0) + cnt);
    total += cnt;
  }

  if (total === 0) return [];

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'))
    .slice(0, 8)
    .map(([governorate, count]) => ({
      governorate,
      count,
      sharePercent: Math.max(1, Math.round((count / total) * 100)),
    }));
}

export function formatShortArabicDate(isoDate: string): string {
  try {
    const dt = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
    if (Number.isNaN(dt.getTime())) return isoDate;
    return dt.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
  } catch {
    return isoDate;
  }
}

export function formatRelativeArabicTime(iso: string, nowMs: number = Date.now()): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'دلوقتي';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `من ${diffMin} د`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `من ${diffHours} س`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'امبارح';
  if (diffDays < 30) return `من ${diffDays} يوم`;
  return formatShortArabicDate(iso);
}

function normalizeSparkline(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [0, 0, 0, 0, 0, 0, 0];
  }
  const nums = raw.map((v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  });
  return nums.length === 1 ? [nums[0], nums[0]] : nums.slice(-14);
}

export function buildEmptyAnalytics(
  days: AnalyticsRangeDays = 30,
  source: 'rpc' | 'fallback' = 'fallback'
): AdminCommandCenterAnalytics {
  const safeDays = parseAnalyticsRangeDays(days);
  const now = new Date();
  const timeseries: AdminTimeseriesPoint[] = [];

  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const dateStr = d.toISOString().slice(0, 10);
    timeseries.push({
      date: dateStr,
      shortLabel: formatShortArabicDate(dateStr),
      total: 0,
      nfc: 0,
      qr: 0,
      other: 0,
    });
  }

  const zeroDelta = computePeriodDelta(0, 0);
  const flatSpark = [0, 0, 0, 0, 0, 0, 0];

  return {
    rangeDays: safeDays,
    generatedAt: now.toISOString(),
    source,
    kpis: {
      totalCards: {
        key: 'total_cards',
        label: 'إجمالي الكروت',
        subtitle: 'كل الكروت النشطة في المنصة',
        current: 0,
        previous: 0,
        sparkline: flatSpark,
        delta: zeroDelta,
      },
      activeCards: {
        key: 'active_cards',
        label: 'الكروت الشغالة',
        subtitle: 'مع عملاء وبتتلمس دلوقتي',
        current: 0,
        previous: 0,
        sparkline: flatSpark,
        delta: zeroDelta,
      },
      scans: {
        key: 'scans',
        label: 'اللمسات والمسحات',
        subtitle: `خلال آخر ${safeDays} يوم`,
        current: 0,
        previous: 0,
        allTime: 0,
        sparkline: flatSpark,
        delta: zeroDelta,
      },
      newCardsWeek: {
        key: 'new_cards_week',
        label: 'كروت جديدة الأسبوع ده',
        subtitle: 'مقارنة بالأسبوع اللي قبله',
        current: 0,
        previous: 0,
        sparkline: flatSpark,
        delta: zeroDelta,
      },
      freeProfiles: {
        key: 'free_profiles',
        label: 'البروفايلات المجانية',
        subtitle: 'حسابات مجانية من التسجيل',
        current: 0,
        previous: 0,
        sparkline: flatSpark,
        delta: zeroDelta,
      },
      orders: {
        key: 'orders',
        label: 'الطلبات',
        subtitle: 'طلبات كروت جديدة أو إعادة طبع',
        current: 0,
        previous: 0,
        sparkline: flatSpark,
        delta: zeroDelta,
      },
    },
    timeseries,
    statusBreakdown: {
      assigned: 0,
      unassigned: 0,
      lost: 0,
      suspended: 0,
      deleted: 0,
      totalAll: 0,
    },
    productBreakdown: [
      { product: 'business', label: 'كارت أعمال', count: 0 },
      { product: 'review', label: 'تقييم جوجل', count: 0 },
      { product: 'loyalty', label: 'ولاء مطاعم', count: 0 },
    ],
    topCards: [],
    byBatch: [],
    topCities: [],
    activityFeed: [],
  };
}

const PRODUCT_LABEL_MAP: Record<CardProduct, string> = {
  business: 'كارت أعمال',
  review: 'تقييم جوجل',
  loyalty: 'ولاء مطاعم',
};

function safeNonNeg(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function normalizeAnalyticsPayload(
  raw: unknown,
  requestedDays: AnalyticsRangeDays,
  source: 'rpc' | 'fallback' = 'rpc'
): AdminCommandCenterAnalytics {
  const empty = buildEmptyAnalytics(requestedDays, source);
  if (!raw || typeof raw !== 'object') return empty;
  const obj = raw as Record<string, unknown>;
  const rangeDays = parseAnalyticsRangeDays(obj.range_days ?? requestedDays);

  const rawKpis = (obj.kpis && typeof obj.kpis === 'object' ? obj.kpis : {}) as Record<string, Record<string, unknown>>;

  const parseMetric = (
    key: AdminKpiMetric['key'],
    base: AdminKpiMetric,
    rawField: string,
    usePeriodDeltaForTotal = false
  ): AdminKpiMetric => {
    const m = rawKpis[rawField] || {};
    const current = safeNonNeg(m.current);
    const previous = safeNonNeg(m.previous);
    const delta = usePeriodDeltaForTotal
      ? computePeriodDelta(safeNonNeg(m.period_current), safeNonNeg(m.period_previous))
      : computePeriodDelta(current, previous);

    return {
      key,
      label: base.label,
      subtitle:
        key === 'scans'
          ? `خلال آخر ${rangeDays} يوم`
          : base.subtitle,
      current,
      previous,
      allTime: m.all_time !== undefined ? safeNonNeg(m.all_time) : undefined,
      sparkline: normalizeSparkline(m.sparkline),
      delta,
    };
  };

  const rawTs = Array.isArray(obj.timeseries) ? obj.timeseries : [];
  const timeseries: AdminTimeseriesPoint[] =
    rawTs.length > 0
      ? rawTs.map((pt) => {
          const item = (pt || {}) as Record<string, unknown>;
          const date = typeof item.date === 'string' ? item.date.slice(0, 10) : '';
          return {
            date,
            shortLabel: formatShortArabicDate(date),
            total: safeNonNeg(item.total),
            nfc: safeNonNeg(item.nfc),
            qr: safeNonNeg(item.qr),
            other: safeNonNeg(item.other),
          };
        })
      : empty.timeseries;

  const rawSb = (obj.status_breakdown && typeof obj.status_breakdown === 'object'
    ? obj.status_breakdown
    : {}) as Record<string, unknown>;
  const statusBreakdown: AdminStatusBreakdown = {
    assigned: safeNonNeg(rawSb.assigned),
    unassigned: safeNonNeg(rawSb.unassigned),
    lost: safeNonNeg(rawSb.lost),
    suspended: safeNonNeg(rawSb.suspended),
    deleted: safeNonNeg(rawSb.deleted),
    totalAll: safeNonNeg(rawSb.total_all),
  };

  const productCounts = new Map<CardProduct, number>();
  if (Array.isArray(obj.product_breakdown)) {
    for (const row of obj.product_breakdown) {
      const r = (row || {}) as Record<string, unknown>;
      if (r.product === 'business' || r.product === 'review' || r.product === 'loyalty') {
        productCounts.set(r.product, safeNonNeg(r.count));
      }
    }
  }
  const productBreakdown: AdminProductSlice[] = (['business', 'review', 'loyalty'] as CardProduct[]).map(
    (product) => ({
      product,
      label: PRODUCT_LABEL_MAP[product],
      count: productCounts.get(product) || 0,
    })
  );

  const topCards: AdminTopCardItem[] = Array.isArray(obj.top_cards)
    ? obj.top_cards
        .map((row) => {
          const r = (row || {}) as Record<string, unknown>;
          const product: CardProduct =
            r.product === 'review' || r.product === 'loyalty' ? r.product : 'business';
          const status: CardStatus =
            r.status === 'active' || r.status === 'lost' || r.status === 'suspended'
              ? r.status
              : 'unclaimed';
          const code = typeof r.code === 'string' ? r.code : '';
          return {
            cardId: typeof r.card_id === 'string' ? r.card_id : code,
            code,
            label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : code,
            product,
            batchName: typeof r.batch_name === 'string' && r.batch_name.trim() ? r.batch_name.trim() : null,
            status,
            scans: safeNonNeg(r.scans),
            allTimeScans: safeNonNeg(r.all_time_scans ?? r.scans),
          };
        })
        .filter((x) => Boolean(x.code))
        .slice(0, 10)
    : [];

  const byBatch: AdminBatchBarItem[] = Array.isArray(obj.by_batch)
    ? obj.by_batch
        .map((row) => {
          const r = (row || {}) as Record<string, unknown>;
          return {
            batchName:
              typeof r.batch_name === 'string' && r.batch_name.trim()
                ? r.batch_name.trim()
                : 'بدون دفعة',
            count: safeNonNeg(r.count),
            activeCount: safeNonNeg(r.active_count),
          };
        })
        .filter((b) => b.count > 0)
        .slice(0, 10)
    : [];

  const topCities = Array.isArray(obj.top_cities)
    ? mergeCityRanks(
        obj.top_cities as Array<{ city?: string | null; country?: string | null; count?: number | null }>
      )
    : [];

  // Strictly whitelist activity fields — zero raw IPs or emails ever passed through
  const activityFeed: AdminActivityEvent[] = Array.isArray(obj.activity_feed)
    ? obj.activity_feed
        .map((row, idx) => {
          const r = (row || {}) as Record<string, unknown>;
          return {
            id: typeof r.id === 'string' ? r.id : `act-${idx}`,
            kind: typeof r.kind === 'string' ? r.kind : 'scan',
            cardCode: typeof r.card_code === 'string' ? r.card_code : '',
            label: typeof r.label === 'string' ? r.label : '',
            source: typeof r.source === 'string' ? r.source : 'direct',
            city:
              typeof r.city === 'string' && r.city.trim()
                ? normalizeEgyptGovernorate(r.city, null)
                : null,
            batchName:
              typeof r.batch_name === 'string' && r.batch_name.trim() ? r.batch_name.trim() : null,
            reason: typeof r.reason === 'string' && r.reason.trim() ? r.reason.trim() : null,
            count: Math.max(1, safeNonNeg(r.count) || 1),
            occurredAt:
              typeof r.occurred_at === 'string' ? r.occurred_at : empty.generatedAt,
          };
        })
        .slice(0, 15)
    : [];

  return {
    rangeDays,
    generatedAt:
      typeof obj.generated_at === 'string' ? obj.generated_at : empty.generatedAt,
    source,
    kpis: {
      totalCards: parseMetric('total_cards', empty.kpis.totalCards, 'total_cards'),
      activeCards: parseMetric('active_cards', empty.kpis.activeCards, 'active_cards'),
      scans: parseMetric('scans', empty.kpis.scans, 'scans'),
      newCardsWeek: parseMetric('new_cards_week', empty.kpis.newCardsWeek, 'new_cards_week'),
      freeProfiles: parseMetric('free_profiles', empty.kpis.freeProfiles, 'free_profiles'),
      orders: parseMetric(
        'orders',
        empty.kpis.orders,
        'orders',
        rawKpis.orders?.period_current !== undefined
      ),
    },
    timeseries,
    statusBreakdown,
    productBreakdown,
    topCards,
    byBatch,
    topCities,
    activityFeed,
  };
}
