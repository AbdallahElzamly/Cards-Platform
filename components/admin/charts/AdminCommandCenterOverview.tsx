'use client';

import React from 'react';
import {
  AdminActivityEvent,
  AdminChartFilterPatch,
  AdminCommandCenterAnalytics,
  AdminKpiMetric,
  AnalyticsRangeDays,
  formatRelativeArabicTime,
} from '@/lib/admin-analytics';
import { KUWI_CHART_COLORS } from '@/lib/chart-setup';
import KuwiSparkline from '@/components/admin/charts/KuwiSparkline';
import KuwiScansAreaChart from '@/components/admin/charts/KuwiScansAreaChart';
import KuwiDonutChart, { KuwiDonutSliceItem } from '@/components/admin/charts/KuwiDonutChart';
import KuwiHorizontalBarChart, { KuwiBarItem } from '@/components/admin/charts/KuwiHorizontalBarChart';
import {
  ActivityIcon,
  FilterIcon,
  MapPinIcon,
  RefreshCwIcon,
} from '@/components/ui/Icons';

interface AdminCommandCenterOverviewProps {
  analytics: AdminCommandCenterAnalytics;
  rangeDays: AnalyticsRangeDays;
  isLoading: boolean;
  rpcReady: boolean;
  activeFilterKey: string | null;
  activeFilterLabel: string | null;
  onRangeChange: (days: AnalyticsRangeDays) => void;
  onRefresh: () => void;
  onApplyChartFilter: (
    key: string,
    patch: AdminChartFilterPatch,
    label: string,
    sortOverride?: { sort: 'scans' | 'created_at'; dir: 'desc' }
  ) => void;
  onClearFilter: () => void;
}

const RANGE_OPTIONS: Array<{ days: AnalyticsRangeDays; label: string }> = [
  { days: 7, label: '٧ أيام' },
  { days: 30, label: '٣٠ يوم' },
  { days: 90, label: '٩٠ يوم' },
];

function getDeltaPillStyle(delta: AdminKpiMetric['delta']): string {
  if (delta.tone === 'positive') {
    return 'bg-[#C8FF2E]/15 text-[#C8FF2E] border-[#C8FF2E]/35';
  }
  if (delta.tone === 'negative') {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  }
  return 'bg-white/10 text-[#C8C8D6] border-white/15';
}

function getSparkColor(key: AdminKpiMetric['key'], delta: AdminKpiMetric['delta']): string {
  if (delta.tone === 'negative') return KUWI_CHART_COLORS.rose;
  if (key === 'active_cards' || key === 'scans') return KUWI_CHART_COLORS.lime;
  if (key === 'free_profiles' || key === 'new_cards_week') return KUWI_CHART_COLORS.violetLight;
  if (key === 'orders') return KUWI_CHART_COLORS.sky;
  return KUWI_CHART_COLORS.lime;
}

function describeActivityEvent(ev: AdminActivityEvent): {
  title: string;
  badge: string;
  badgeCls: string;
} {
  if (ev.kind === 'scan') {
    const channel =
      ev.source === 'nfc'
        ? 'لمسة NFC'
        : ev.source === 'qr'
        ? 'مسحة QR'
        : ev.source === 'share'
        ? 'مشاركة رابط'
        : 'زيارة مباشرة';
    return {
      title: `${channel} على ${ev.label || ev.cardCode}${ev.city ? ` (${ev.city})` : ''}`,
      badge: ev.source === 'nfc' ? 'NFC' : ev.source === 'qr' ? 'QR' : 'رابط',
      badgeCls:
        ev.source === 'nfc'
          ? 'bg-[#C8FF2E]/15 text-[#C8FF2E] border-[#C8FF2E]/35'
          : 'bg-[#7C3AED]/20 text-[#C8B8FF] border-[#7C3AED]/45',
    };
  }

  if (ev.kind === 'card_created') {
    return {
      title: `كارت جديد: ${ev.label || ev.cardCode}${ev.batchName ? ` • ${ev.batchName}` : ''}`,
      badge: 'جديد',
      badgeCls: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
    };
  }

  if (ev.kind.includes('restore')) {
    return {
      title: `رجّع ${ev.count} كارت من سلة المحذوفات${ev.cardCode ? ` (${ev.cardCode})` : ''}`,
      badge: 'استعادة',
      badgeCls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    };
  }

  if (ev.kind.includes('permanent')) {
    return {
      title: `حذف نهائي لـ ${ev.count} كارت${ev.cardCode ? ` (${ev.cardCode})` : ''}`,
      badge: 'حذف نهائي',
      badgeCls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    };
  }

  return {
    title: `اتنقل ${ev.count} كارت لسلة المحذوفات${ev.cardCode ? ` (${ev.cardCode})` : ''}${
      ev.reason ? ` — ${ev.reason}` : ''
    }`,
    badge: 'محذوف',
    badgeCls: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  };
}

export default function AdminCommandCenterOverview({
  analytics,
  rangeDays,
  isLoading,
  rpcReady,
  activeFilterKey,
  activeFilterLabel,
  onRangeChange,
  onRefresh,
  onApplyChartFilter,
  onClearFilter,
}: AdminCommandCenterOverviewProps) {
  const kpiCards: Array<{
    metric: AdminKpiMetric;
    onClick: () => void;
    filterKey: string;
  }> = [
    {
      metric: analytics.kpis.totalCards,
      filterKey: 'kpi_total',
      onClick: () =>
        onApplyChartFilter('kpi_total', { view: 'active', status: 'ALL', product: 'ALL', batch: 'ALL', freeOnly: false, q: '' }, 'كل الكروت النشطة'),
    },
    {
      metric: analytics.kpis.activeCards,
      filterKey: 'kpi_active',
      onClick: () =>
        onApplyChartFilter('kpi_active', { view: 'active', status: 'active', product: 'ALL', batch: 'ALL', freeOnly: false, q: '' }, 'الكروت الشغالة مع العملاء'),
    },
    {
      metric: analytics.kpis.scans,
      filterKey: 'kpi_scans',
      onClick: () =>
        onApplyChartFilter(
          'kpi_scans',
          { view: 'active', status: 'ALL', product: 'ALL', batch: 'ALL', freeOnly: false, q: '' },
          'الأعلى تفاعلاً باللمسات والمسحات',
          { sort: 'scans', dir: 'desc' }
        ),
    },
    {
      metric: analytics.kpis.newCardsWeek,
      filterKey: 'kpi_new_week',
      onClick: () =>
        onApplyChartFilter(
          'kpi_new_week',
          { view: 'active', status: 'ALL', product: 'ALL', batch: 'ALL', freeOnly: false, q: '' },
          'الأحدث إضافة هذا الأسبوع',
          { sort: 'created_at', dir: 'desc' }
        ),
    },
    {
      metric: analytics.kpis.freeProfiles,
      filterKey: 'kpi_free',
      onClick: () =>
        onApplyChartFilter('kpi_free', { view: 'active', freeOnly: true, status: 'ALL', product: 'ALL', batch: 'ALL', q: '' }, 'البروفايلات المجانية'),
    },
    {
      metric: analytics.kpis.orders,
      filterKey: 'kpi_orders',
      onClick: () =>
        onApplyChartFilter(
          'kpi_orders',
          { view: 'active', status: 'ALL', product: 'ALL', batch: 'ALL', freeOnly: false, q: '' },
          'الكروت النشطة (مرتبط بالطلبات)',
          { sort: 'created_at', dir: 'desc' }
        ),
    },
  ];

  const statusSlices: KuwiDonutSliceItem[] = [
    {
      key: 'status_assigned',
      label: 'متفعل ومع عملاء',
      value: analytics.statusBreakdown.assigned,
      color: KUWI_CHART_COLORS.lime,
      filter: { view: 'active', status: 'active', product: 'ALL', batch: 'ALL', freeOnly: false },
      filterLabel: 'الحالة: متفعل ومع عملاء',
    },
    {
      key: 'status_unassigned',
      label: 'لسه متفعلش',
      value: analytics.statusBreakdown.unassigned,
      color: KUWI_CHART_COLORS.violetLight,
      filter: { view: 'active', status: 'unclaimed', product: 'ALL', batch: 'ALL', freeOnly: false },
      filterLabel: 'الحالة: لسه متفعلش',
    },
    {
      key: 'status_lost',
      label: 'مفقود أو موقوف',
      value: analytics.statusBreakdown.lost + analytics.statusBreakdown.suspended,
      color: KUWI_CHART_COLORS.amber,
      filter: { view: 'active', status: 'lost', product: 'ALL', batch: 'ALL', freeOnly: false },
      filterLabel: 'الحالة: مفقود',
    },
    {
      key: 'status_deleted',
      label: 'سلة المحذوفات',
      value: analytics.statusBreakdown.deleted,
      color: KUWI_CHART_COLORS.rose,
      filter: { view: 'trash', status: 'ALL', product: 'ALL', batch: 'ALL', freeOnly: false },
      filterLabel: 'سلة المحذوفات',
    },
  ];

  const productColors: Record<string, string> = {
    business: KUWI_CHART_COLORS.lime,
    review: KUWI_CHART_COLORS.sky,
    loyalty: KUWI_CHART_COLORS.violet,
  };

  const productSlices: KuwiDonutSliceItem[] = analytics.productBreakdown.map((item) => ({
    key: `product_${item.product}`,
    label: item.label,
    value: item.count,
    color: productColors[item.product] || KUWI_CHART_COLORS.violetLight,
    filter: { view: 'active', product: item.product, status: 'ALL', batch: 'ALL', freeOnly: false },
    filterLabel: `النوع: ${item.label}`,
  }));

  const topCardBars: KuwiBarItem[] = analytics.topCards.map((c) => ({
    key: `card_${c.code}`,
    label: c.label,
    secondaryLabel: c.code,
    value: c.scans,
    filter: { view: 'active', q: c.code, status: 'ALL', product: 'ALL', batch: 'ALL', freeOnly: false },
    filterLabel: `الكارت: ${c.label} (${c.code})`,
  }));

  const batchBars: KuwiBarItem[] = analytics.byBatch.map((b) => ({
    key: `batch_${b.batchName}`,
    label: b.batchName,
    secondaryLabel: `${b.activeCount} نشط`,
    value: b.count,
    filter: { view: 'active', batch: b.batchName, status: 'ALL', product: 'ALL', q: '', freeOnly: false },
    filterLabel: `الدفعة: ${b.batchName}`,
  }));

  const maxCityCount = analytics.topCities[0]?.count || 1;

  return (
    <div className="space-y-5">
      {/* Control Strip: Date Range + Cache Status + Refresh */}
      <div className="kuwi-admin-surface rounded-3xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-black text-white">
              نبض المنصة لحظة بلحظة
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B26] border border-white/10 text-[11px] font-bold text-[#C8C8D6]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C8FF2E]" />
              <span>{rpcReady ? 'SQL مجمّع • كاش ٦٠ ثانية' : 'كاش ٦٠ ثانية'}</span>
            </span>
          </div>
          <p className="text-xs text-[#9A9AB0] mt-1">
            اضغط على أي رسم بياني أو رقم عشان تفلتر جدول الكروت تحته على طول
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="الفترة الزمنية"
            className="inline-flex items-center p-1 rounded-2xl bg-[#0B0B0F] border border-white/15 gap-1"
          >
            {RANGE_OPTIONS.map((opt) => {
              const selected = rangeDays === opt.days;
              return (
                <button
                  key={opt.days}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onRangeChange(opt.days)}
                  aria-pressed={selected}
                  className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'bg-[#7C3AED] text-white border border-[#C8FF2E]/50'
                      : 'text-[#C8C8D6] hover:text-white hover:bg-[#1B1B26]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={onRefresh}
            className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-xs font-bold text-white inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCwIcon size={15} className={isLoading ? 'animate-spin text-[#C8FF2E]' : 'text-[#C8FF2E]'} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {/* Active Cross-Filter Banner */}
      {activeFilterLabel && (
        <div className="rounded-2xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
            <FilterIcon size={16} className="text-[#C8FF2E] shrink-0" />
            <span>الجدول تحت مفلتر حسب:</span>
            <span className="text-[#C8FF2E]">{activeFilterLabel}</span>
          </div>
          <button
            type="button"
            onClick={onClearFilter}
            className="min-h-[44px] px-4 py-1.5 rounded-xl bg-[#0B0B0F] border border-white/15 text-xs font-bold text-white hover:border-[#C8FF2E] transition cursor-pointer"
          >
            مسح الفلتر وعرض الكل
          </button>
        </div>
      )}

      {/* 1. 6 KPI Sparkline Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {kpiCards.map(({ metric, onClick, filterKey }) => {
          const isSelected = activeFilterKey === filterKey;
          const sparkColor = getSparkColor(metric.key, metric.delta);
          return (
            <button
              key={metric.key}
              type="button"
              onClick={onClick}
              className={`kuwi-admin-surface rounded-3xl p-4 text-right flex flex-col justify-between gap-2.5 transition cursor-pointer hover:border-[#C8FF2E]/45 ${
                isSelected ? 'border-[#C8FF2E] bg-[#1B1B26]' : ''
              }`}
            >
              {isLoading ? (
                <div className="space-y-2.5 w-full animate-pulse" aria-busy="true">
                  <div className="h-3.5 w-2/3 rounded bg-white/10" />
                  <div className="h-7 w-1/2 rounded bg-white/15" />
                  <div className="h-9 w-full rounded bg-white/10" />
                  <div className="h-5 w-4/5 rounded bg-white/10" />
                </div>
              ) : (
                <>
                  <div>
                    <div className="text-xs font-bold text-[#C8C8D6] truncate">
                      {metric.label}
                    </div>
                    <div className="text-2xl sm:text-3xl font-black font-mono text-white mt-1 tabular-nums">
                      {metric.current.toLocaleString('en-US')}
                    </div>
                  </div>

                  <KuwiSparkline values={metric.sparkline} strokeColor={sparkColor} height={36} />

                  <div className="flex flex-col gap-1">
                    <span
                      className={`inline-flex items-center w-fit px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getDeltaPillStyle(
                        metric.delta
                      )}`}
                    >
                      {metric.delta.label}
                    </span>
                    <span className="text-[11px] text-[#9A9AB0] truncate">{metric.subtitle}</span>
                  </div>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* 2. NFC vs QR Area Chart over time */}
      <KuwiScansAreaChart
        points={analytics.timeseries}
        rangeDays={rangeDays}
        isLoading={isLoading}
      />

      {/* 3. Status Donut & Product Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <KuwiDonutChart
          title="توزيع الكروت حسب الحالة"
          subtitle="اضغط على أي حالة عشان تفلتر الجدول تحت"
          centerLabel="كل الكروت"
          slices={statusSlices}
          activeFilterKey={activeFilterKey}
          isLoading={isLoading}
          onSelectSlice={(key, filter, label) => onApplyChartFilter(key, filter, label)}
        />

        <KuwiDonutChart
          title="الكروت حسب نوع المنتج"
          subtitle="توزيع المخزون النشط بين الأعمال والتقييم والولاء"
          centerLabel="كارت نشط"
          slices={productSlices}
          activeFilterKey={activeFilterKey}
          isLoading={isLoading}
          onSelectSlice={(key, filter, label) => onApplyChartFilter(key, filter, label)}
        />
      </div>

      {/* 4. Top 10 Shops/Cards & Cards by Batch */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <KuwiHorizontalBarChart
          title="أعلى ١٠ محلات وكروت باللمسات"
          subtitle={`الأكثر تفاعلاً خلال آخر ${rangeDays} يوم`}
          unitLabel="لمسة"
          barColor={KUWI_CHART_COLORS.lime}
          items={topCardBars}
          activeFilterKey={activeFilterKey}
          isLoading={isLoading}
          emptyText="لسه مفيش كروت اتلمست في الفترة دي"
          onSelectBar={(key, filter, label) => onApplyChartFilter(key, filter, label)}
        />

        <KuwiHorizontalBarChart
          title="توزيع الكروت حسب الدفعة (Batch)"
          subtitle="أكبر دفعات الطباعة والشركات — اضغط للفلترة"
          unitLabel="كارت"
          barColor={KUWI_CHART_COLORS.violet}
          items={batchBars}
          activeFilterKey={activeFilterKey}
          isLoading={isLoading}
          emptyText="لسه مفيش دفعات كروت متسجلة"
          onSelectBar={(key, filter, label) => onApplyChartFilter(key, filter, label)}
        />
      </div>

      {/* 5 & 6. Top Governorates Ranked List + Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top Egyptian Governorates */}
        <section
          aria-label="أكتر المحافظات تفاعلاً"
          className="kuwi-admin-surface rounded-3xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <MapPinIcon size={18} className="text-[#C8FF2E]" />
                <span>أكتر المحافظات تفاعلاً</span>
              </h3>
              <p className="text-xs text-[#9A9AB0] mt-0.5">
                ترتيب جغرافي مجمّع بدون أي عناوين IP شخصية
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#1B1B26] border border-white/10 text-[11px] font-bold text-[#C8C8D6]">
              آخر {rangeDays} يوم
            </span>
          </div>

          {isLoading ? (
            <div className="space-y-3 animate-pulse" aria-busy="true">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 rounded-2xl bg-[#1B1B26]/70 border border-white/10" />
              ))}
            </div>
          ) : analytics.topCities.length === 0 ? (
            <div className="h-[220px] rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 flex flex-col items-center justify-center px-4 text-center">
              <p className="text-sm font-bold text-white">لسه مفيش توزيع محافظات في الفترة دي</p>
              <p className="text-xs text-[#9A9AB0] mt-1">
                أول ما يجي زيارات من شبكة الجوال، ترتيب المحافظات هيظهر هنا
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {analytics.topCities.map((city, idx) => {
                const barWidth = Math.max(8, Math.round((city.count / maxCityCount) * 100));
                return (
                  <div
                    key={city.governorate}
                    className="p-3 rounded-2xl bg-[#0B0B0F] border border-white/10"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg text-xs font-black font-mono flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-[#C8FF2E] text-[#0B0B0F]'
                              : 'bg-[#1B1B26] text-[#C8C8D6] border border-white/10'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-sm font-bold text-white truncate">
                          {city.governorate}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
                        <span className="text-white font-bold">
                          {city.count.toLocaleString('en-US')}
                        </span>
                        <span className="text-[#9A9AB0]">({city.sharePercent}%)</span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#1B1B26] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor:
                            idx === 0 ? KUWI_CHART_COLORS.lime : KUWI_CHART_COLORS.violet,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Live Activity Feed */}
        <section
          aria-label="آخر اللي حصل على المنصة"
          className="kuwi-admin-surface rounded-3xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <ActivityIcon size={18} className="text-[#C8FF2E]" />
                <span>آخر اللي حصل على المنصة</span>
              </h3>
              <p className="text-xs text-[#9A9AB0] mt-0.5">
                أحدث اللمسات والكروت الجديدة وحركات سلة المحذوفات
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#1B1B26] border border-white/10 text-[11px] font-bold text-[#C8C8D6] font-mono">
              {analytics.activityFeed.length}
            </span>
          </div>

          {isLoading ? (
            <div className="space-y-2.5 animate-pulse" aria-busy="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-12 rounded-2xl bg-[#1B1B26]/70 border border-white/10" />
              ))}
            </div>
          ) : analytics.activityFeed.length === 0 ? (
            <div className="h-[220px] rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 flex flex-col items-center justify-center px-4 text-center">
              <p className="text-sm font-bold text-white">لسه مفيش حركات متسجلة دلوقتي</p>
              <p className="text-xs text-[#9A9AB0] mt-1">
                أي لمسة NFC أو كارت جديد أو نقل لسلة المحذوفات هيظهر هنا فوراً
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pl-1">
              {analytics.activityFeed.map((ev) => {
                const desc = describeActivityEvent(ev);
                const canFilter = Boolean(ev.cardCode);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    disabled={!canFilter}
                    onClick={() => {
                      if (!ev.cardCode) return;
                      onApplyChartFilter(
                        `activity_${ev.cardCode}`,
                        { view: ev.kind.includes('soft_delete') ? 'trash' : 'active', q: ev.cardCode },
                        `الكارت: ${ev.cardCode}`
                      );
                    }}
                    className={`min-h-[44px] w-full p-3 rounded-2xl bg-[#0B0B0F] border border-white/10 text-right flex items-center justify-between gap-3 transition ${
                      canFilter ? 'hover:border-[#7C3AED]/60 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${desc.badgeCls}`}
                      >
                        {desc.badge}
                      </span>
                      <span className="text-xs font-bold text-white truncate">{desc.title}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#9A9AB0] shrink-0">
                      {formatRelativeArabicTime(ev.occurredAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
