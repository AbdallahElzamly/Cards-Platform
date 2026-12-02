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
    throw new Error(`Unexpected import ${id} in pure query module`);
  });
  return mod.exports;
}

const query = loadTsModule('lib/admin-cards-query.ts');

// 1. URL SearchParams parse + serialize roundtrip
const parsed = query.parseAdminCardsSearchParams({
  tab: 'inventory',
  view: 'trash',
  q: 'ZQ7C24',
  status: 'active',
  product: 'business',
  batch: 'CORP-TEST',
  sort: 'scans',
  dir: 'asc',
  page: '3',
  pageSize: '50',
});
assert.equal(parsed.tab, 'inventory');
assert.equal(parsed.view, 'trash');
assert.equal(parsed.q, 'ZQ7C24');
assert.equal(parsed.status, 'active');
assert.equal(parsed.product, 'business');
assert.equal(parsed.batch, 'CORP-TEST');
assert.equal(parsed.sort, 'scans');
assert.equal(parsed.dir, 'asc');
assert.equal(parsed.page, 3);
assert.equal(parsed.pageSize, 50);

const serialized = query.serializeAdminCardsSearchParams(parsed);
const reparsed = query.parseAdminCardsSearchParams(new URLSearchParams(serialized));
assert.deepEqual(reparsed, parsed);

// Fallback resilience on invalid URL values
const fallback = query.parseAdminCardsSearchParams({
  tab: 'hack',
  status: 'invalid',
  product: 'weird',
  sort: 'drop_table',
  dir: 'sideways',
  page: '-5',
  pageSize: '999',
});
assert.equal(fallback.tab, 'overview');
assert.equal(fallback.status, 'ALL');
assert.equal(fallback.product, 'ALL');
assert.equal(fallback.sort, 'created_at');
assert.equal(fallback.dir, 'desc');
assert.equal(fallback.page, 1);
assert.equal(fallback.pageSize, 25);

// 2. Sorting & filtering across all 8 columns
const sample = [
  {
    id: '1',
    code: 'BBB222',
    owner_id: 'u1',
    owner_email: 'zain@example.com',
    product: 'review',
    status: 'active',
    target_url: 'https://maps.google.com/?cid=1',
    batch_name: 'BATCH-B',
    scan_count: 15,
    created_at: '2026-11-02T10:00:00Z',
    deleted_at: null,
    business_card: { full_name: 'كريم' },
  },
  {
    id: '2',
    code: 'AAA111',
    owner_id: null,
    owner_email: null,
    product: 'business',
    status: 'unclaimed',
    target_url: null,
    batch_name: 'BATCH-A',
    scan_count: 0,
    created_at: '2026-11-01T10:00:00Z',
    deleted_at: '2026-11-05T10:00:00Z',
    business_card: null,
  },
  {
    id: '3',
    code: 'CCC333',
    owner_id: 'u2',
    owner_email: 'ali@example.com',
    product: 'loyalty',
    status: 'lost',
    target_url: '/l/dose-cafe',
    batch_name: 'LOYALTY-DOSE',
    scan_count: 42,
    created_at: '2026-11-03T10:00:00Z',
    deleted_at: '2026-11-06T10:00:00Z',
    business_card: { full_name: 'أمير' },
  },
];

for (const field of ['code', 'product', 'owner', 'scans', 'batch_name', 'status', 'created_at', 'deleted_at']) {
  const asc = query.filterAndSortAdminCards(sample, {
    q: '',
    status: 'ALL',
    product: 'ALL',
    batch: 'ALL',
    sort: field,
    dir: 'asc',
  });
  const desc = query.filterAndSortAdminCards(sample, {
    q: '',
    status: 'ALL',
    product: 'ALL',
    batch: 'ALL',
    sort: field,
    dir: 'desc',
  });
  assert.equal(asc.length, 3);
  assert.equal(desc.length, 3);
  assert.equal(asc[0].id, desc[desc.length - 1].id);
}

const searchHit = query.filterAndSortAdminCards(sample, {
  q: 'dose',
  status: 'ALL',
  product: 'ALL',
  batch: 'ALL',
  sort: 'code',
  dir: 'asc',
});
assert.deepEqual(searchHit.map((c) => c.code), ['CCC333']);

// 3. Scale & Pagination test on 3,000 synthetic cards
const synthetic = Array.from({ length: 3000 }, (_, idx) => ({
  id: `00000000-0000-4000-8000-${String(idx).padStart(12, '0')}`,
  code: `K${String(idx).padStart(5, '0')}`,
  owner_id: idx % 2 === 0 ? `u-${idx}` : null,
  owner_email: idx % 2 === 0 ? `user${idx}@kuwi.eg` : null,
  product: idx % 3 === 0 ? 'business' : idx % 3 === 1 ? 'review' : 'loyalty',
  status: idx % 4 === 0 ? 'active' : idx % 4 === 1 ? 'unclaimed' : idx % 4 === 2 ? 'lost' : 'suspended',
  target_url: null,
  batch_name: `BATCH-${idx % 20}`,
  scan_count: (idx * 7) % 250,
  created_at: new Date(1700000000000 + idx * 60000).toISOString(),
  deleted_at: null,
  business_card: null,
}));

const t0 = performance.now();
const filteredLarge = query.filterAndSortAdminCards(synthetic, {
  q: 'BATCH-1',
  status: 'ALL',
  product: 'ALL',
  batch: 'ALL',
  sort: 'scans',
  dir: 'desc',
});
const page2 = query.paginateItems(filteredLarge, 2, 50);
const elapsedMs = performance.now() - t0;
assert.ok(elapsedMs < 250, `Expected 3000-card sort/filter < 250ms, got ${elapsedMs}ms`);
assert.equal(page2.items.length, 50);
assert.equal(page2.startIndex, 51);
assert.equal(page2.endIndex, 100);
assert.ok(page2.items[0].scan_count >= page2.items[49].scan_count);

// 4. Customer-assigned & tapped card deletion risk assessment
const safeOnly = query.assessCardDeletionRisk([sample[1]]);
assert.equal(safeOnly.hasRisk, false);
assert.equal(safeOnly.assignedCount, 0);
assert.equal(safeOnly.tappedCount, 0);

const risky = query.assessCardDeletionRisk(sample);
assert.equal(risky.hasRisk, true);
assert.equal(risky.assignedCount, 2);
assert.equal(risky.tappedCount, 2);
assert.equal(risky.totalScans, 57);

// 5. Static security, branding, & policy checks
const actionsSrc = fs.readFileSync(path.join(root, 'app/actions/admin.ts'), 'utf8');
for (const fnName of ['softDeleteCardsAction', 'restoreCardsAction', 'permanentlyDeleteCardsAction']) {
  const idx = actionsSrc.indexOf(`export async function ${fnName}`);
  assert.notEqual(idx, -1, `Missing ${fnName}`);
  const slice = actionsSrc.slice(idx, idx + 400);
  assert.ok(slice.includes('getAdminUser()'), `${fnName} must enforce getAdminUser()`);
}
assert.ok(
  actionsSrc.includes(".not('deleted_at', 'is', null)"),
  'Permanent delete must restrict deletion strictly to already soft-deleted cards'
);

for (const adminFile of [
  'components/admin/AdminBatchDashboard.tsx',
  'components/admin/AdminLoyaltyPanel.tsx',
  'components/admin/AdminCardsInventorySection.tsx',
  'components/admin/AdminDeleteModal.tsx',
]) {
  const txt = fs.readFileSync(path.join(root, adminFile), 'utf8');
  for (const bannedClass of ['bg-[#FAFAFA]', 'bg-neutral-50', 'bg-[#181818]', 'text-neutral-950']) {
    assert.ok(!txt.includes(bannedClass), `Banned light/generic class ${bannedClass} found in ${adminFile}`);
  }
  for (const forbiddenCopy of ['5 نجوم', '٥ نجوم', 'kuwi-google-review-card', 'خصم']) {
    assert.ok(!txt.includes(forbiddenCopy), `Forbidden copy ${forbiddenCopy} found in ${adminFile}`);
  }
}

console.log(
  `ADMIN_TEST_SUITE_PASS (3000-card filter+sort+paginate in ${elapsedMs.toFixed(1)}ms)`
);
