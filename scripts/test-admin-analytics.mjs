import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();

function loadTsModule(relPath) {
  const full = path.join(root, relPath);
  const src = fs.readFileSync(full, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('exports', 'module', 'require', transpiled);
  fn(mod.exports, mod, (id) => {
    throw new Error(`Unexpected import ${id} in pure module ${relPath}`);
  });
  return mod.exports;
}

const analytics = loadTsModule('lib/admin-analytics.ts');
const query = loadTsModule('lib/admin-cards-query.ts');

// 1. Period delta edge cases (zero division guards, clamping, positive/negative)
const flat = analytics.computePeriodDelta(0, 0);
assert.equal(flat.direction, 'flat');
assert.equal(flat.percent, 0);

const brandNew = analytics.computePeriodDelta(5, 0);
assert.equal(brandNew.direction, 'new');
assert.equal(brandNew.percent, null);
assert.equal(brandNew.tone, 'positive');

const up = analytics.computePeriodDelta(150, 100);
assert.equal(up.direction, 'up');
assert.equal(up.percent, 50);
assert.equal(up.tone, 'positive');

const down = analytics.computePeriodDelta(75, 100);
assert.equal(down.direction, 'down');
assert.equal(down.percent, -25);
assert.equal(down.tone, 'negative');

const extreme = analytics.computePeriodDelta(50000, 1);
assert.equal(extreme.percent, 999);
assert.ok(Number.isFinite(extreme.percent));

// 2. Egypt governorate normalization & merging
assert.equal(analytics.normalizeEgyptGovernorate('New%20Cairo', 'EG'), 'القاهرة');
assert.equal(analytics.normalizeEgyptGovernorate('6th of October', 'EG'), 'الجيزة');
assert.equal(analytics.normalizeEgyptGovernorate('Alexandria', 'EG'), 'الإسكندرية');
assert.equal(analytics.normalizeEgyptGovernorate('Mansoura', 'EG'), 'الدقهلية');
assert.equal(analytics.normalizeEgyptGovernorate('Tanta', 'EG'), 'الغربية');
assert.equal(analytics.normalizeEgyptGovernorate('Riyadh', 'SA'), 'خارج مصر');
assert.equal(analytics.normalizeEgyptGovernorate(null, 'EG'), 'غير محدد');

const mergedCities = analytics.mergeCityRanks([
  { city: 'Cairo', country: 'EG', count: 12 },
  { city: 'New%20Cairo', country: 'EG', count: 8 },
  { city: 'Giza', country: 'EG', count: 10 },
  { city: 'London', country: 'GB', count: 5 },
  { city: '', country: 'EG', count: 0 },
]);
assert.equal(mergedCities[0].governorate, 'القاهرة');
assert.equal(mergedCities[0].count, 20);
assert.equal(mergedCities[1].governorate, 'الجيزة');
assert.equal(mergedCities[2].governorate, 'خارج مصر');

// 3. Zero-data empty analytics states across 7, 30, 90 days
for (const d of [7, 30, 90]) {
  const empty = analytics.buildEmptyAnalytics(d);
  assert.equal(empty.rangeDays, d);
  assert.equal(empty.timeseries.length, d);
  assert.equal(empty.kpis.totalCards.current, 0);
  assert.equal(empty.kpis.scans.current, 0);
  assert.equal(empty.statusBreakdown.totalAll, 0);
  assert.equal(empty.topCards.length, 0);
  assert.equal(empty.topCities.length, 0);
  assert.equal(empty.activityFeed.length, 0);
}

// 4. Normalize strips raw IPs / PII hashes even if injected
const maliciousPayload = {
  range_days: 30,
  ip: '192.168.1.1',
  ip_address: '10.0.0.1',
  kpis: {
    total_cards: { current: 20, previous: 15, sparkline: [10, 15, 20] },
    active_cards: { current: 14, previous: 10, sparkline: [8, 12, 14] },
    scans: { current: 80, previous: 40, all_time: 120, sparkline: [5, 10, 15] },
    new_cards_week: { current: 5, previous: 2, sparkline: [1, 1, 3] },
    free_profiles: { current: 6, previous: 4, sparkline: [4, 5, 6] },
    orders: { current: 9, previous: 7, period_current: 3, period_previous: 2, sparkline: [0, 1, 2] },
  },
  activity_feed: [
    {
      id: 'scan-1',
      kind: 'scan',
      card_code: 'ZQ7C24',
      label: 'Dose Cafe',
      source: 'nfc',
      city: 'Cairo',
      ip_hash: 'deadbeef',
      ip: '1.2.3.4',
      actor_key: '1.2.3.4',
      occurred_at: '2026-12-01T12:00:00Z',
    },
  ],
};
const normalized = analytics.normalizeAnalyticsPayload(maliciousPayload, 30, 'rpc');
const serializedNormalized = JSON.stringify(normalized);
assert.ok(!serializedNormalized.includes('192.168.1.1'));
assert.ok(!serializedNormalized.includes('deadbeef'));
assert.ok(!serializedNormalized.includes('ip_hash'));
assert.ok(!serializedNormalized.includes('actor_key'));
assert.equal(normalized.kpis.scans.delta.percent, 100);
assert.equal(normalized.activityFeed[0].city, 'القاهرة');

// 5. URL query round-trips for days=7|90 and freeOnly
const chartFilterState = query.parseAdminCardsSearchParams({
  tab: 'overview',
  days: '7',
  free: '1',
  product: 'loyalty',
  batch: 'CORP-TEST',
});
assert.equal(chartFilterState.days, 7);
assert.equal(chartFilterState.freeOnly, true);
assert.equal(chartFilterState.product, 'loyalty');
const qs = query.serializeAdminCardsSearchParams(chartFilterState);
assert.ok(qs.includes('days=7'));
assert.ok(qs.includes('free=1'));
const roundtrip = query.parseAdminCardsSearchParams(new URLSearchParams(qs));
assert.deepEqual(roundtrip, chartFilterState);

// 6. SQL RPC Security, Server Caching, & Brand Policy checks
const sqlSrc = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261203_admin_command_center_analytics.sql'),
  'utf8'
);
assert.ok(
  sqlSrc.includes('REVOKE ALL ON FUNCTION public.get_admin_command_center_analytics(integer) FROM PUBLIC, anon, authenticated;'),
  'Analytics RPC must revoke access from PUBLIC, anon, and authenticated'
);
assert.ok(
  sqlSrc.includes('REVOKE ALL ON FUNCTION public.get_admin_cards_page(text, text, text, text, text, boolean, text, text, integer, integer) FROM PUBLIC, anon, authenticated;'),
  'Cards page RPC must revoke access from PUBLIC, anon, and authenticated'
);
const sqlNoComments = sqlSrc
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n');
assert.ok(!/\bip_address\b|\bip_hash\b|\bactor_key\b/i.test(sqlNoComments), 'SQL analytics must never select IP/hash columns');

// Guard against PostgreSQL ROW_NUMBER() OVER () bug where window rank runs before ORDER BY
for (const sqlFile of [
  'supabase/migrations/20261203_admin_command_center_analytics.sql',
  'supabase/migrations/20261204_fix_admin_cards_page_sorting.sql',
]) {
  const migrationSrc = fs.readFileSync(path.join(root, sqlFile), 'utf8');
  assert.ok(!/ROW_NUMBER\(\)\s+OVER\s*\(\s*\)/i.test(migrationSrc), `${sqlFile} must not use empty OVER () before ORDER BY`);
  assert.ok(/ROW_NUMBER\(\)\s+OVER\s*\(\s*ORDER BY/i.test(migrationSrc), `${sqlFile} must order inside ROW_NUMBER() OVER (ORDER BY ...)`);
  assert.ok(migrationSrc.includes('CASE f.status'), `${sqlFile} must map status sort rank deterministically`);
  assert.ok(
    migrationSrc.includes('REVOKE ALL ON FUNCTION public.get_admin_cards_page(text, text, text, text, text, boolean, text, text, integer, integer) FROM PUBLIC, anon, authenticated;'),
    `${sqlFile} must lock down get_admin_cards_page permissions`
  );
}

const actionsSrc = fs.readFileSync(path.join(root, 'app/actions/admin.ts'), 'utf8');
assert.ok(actionsSrc.includes('revalidate: 60'), 'Analytics cache must revalidate every 60 seconds');
assert.ok(actionsSrc.includes('revalidateTag(ANALYTICS_CACHE_TAG, { expire: 0 })'), 'Mutations must invalidate analytics tag');
const analyticsActionStart = actionsSrc.indexOf('export async function getAdminCommandCenterAnalyticsAction');
const analyticsActionBody = actionsSrc.slice(analyticsActionStart, analyticsActionStart + 900);
const adminIdx = analyticsActionBody.indexOf('getAdminUser()');
const cacheIdx = analyticsActionBody.indexOf('readAdminAnalyticsCached(');
assert.ok(
  adminIdx !== -1 && cacheIdx !== -1 && adminIdx < cacheIdx,
  'getAdminUser() must execute before cache read'
);
assert.ok(!actionsSrc.includes('fetchAllCardsChunked'), 'Must never load full cards table into browser');

for (const file of [
  'lib/admin-analytics.ts',
  'lib/chart-setup.ts',
  'components/admin/charts/KuwiSparkline.tsx',
  'components/admin/charts/KuwiScansAreaChart.tsx',
  'components/admin/charts/KuwiDonutChart.tsx',
  'components/admin/charts/KuwiHorizontalBarChart.tsx',
  'components/admin/charts/AdminCommandCenterOverview.tsx',
]) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  for (const forbidden of ['5 نجوم', '٥ نجوم', 'kuwi-google-review-card', 'خصم', 'ip_hash']) {
    assert.ok(!src.includes(forbidden), `Forbidden token ${forbidden} in ${file}`);
  }
}

console.log('ADMIN_ANALYTICS_TEST_SUITE_PASS');
