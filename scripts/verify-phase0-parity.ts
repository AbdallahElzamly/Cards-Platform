/**
 * Automated Verification & Compliance Suite for Phase 0 (Competitor Parity)
 * Runs natively on Node 22/24: `node scripts/verify-phase0-parity.ts`
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadFreeProfileModule() {
  const filePath = path.resolve(process.cwd(), 'lib/free-profile.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const modExports: Record<string, unknown> = {};
  const mod = { exports: modExports };
  const customRequire = (id: string) => {
    if (id === '@/types/smart-cards') return {};
    throw new Error(`Unexpected module import in lib/free-profile.ts: ${id}`);
  };

  const wrapper = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) { ${transpiled}\n})`
  );
  wrapper(modExports, customRequire, mod, filePath, path.dirname(filePath));
  return mod.exports as typeof import('../lib/free-profile');
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

function runComplianceScan() {
  const phase0Files = [
    'lib/free-profile.ts',
    'app/actions/free-profile.ts',
    'app/free/page.tsx',
    'components/free/FreeProfileSignupClient.tsx',
    'components/cards/OrderCardModal.tsx',
    'components/cards/SmartBusinessCardClient.tsx',
    'components/dashboard/UnifiedClientDashboard.tsx',
    'components/admin/AdminBatchDashboard.tsx',
  ];

  const strictNoGoogleLogoFiles = [
    'app/free/page.tsx',
    'components/free/FreeProfileSignupClient.tsx',
    'components/cards/OrderCardModal.tsx',
  ];

  const forbiddenTerms: Array<{ label: string; pattern: RegExp }> = [
    { label: 'English "works on any phone"', pattern: /works\s+on\s+any\s+phone/i },
    { label: 'Arabic "يشتغل على أي موبايل"', pattern: /يشتغل\s+على\s+أي\s+(?:موبايل|تليفون|جهاز)/i },
    { label: 'Physical stands ("أكريليك" / "ستاند")', pattern: /أكريليك|ستاند/i },
    { label: 'Physical stickers ("استيكر")', pattern: /استيكر/i },
    { label: 'Metal card ("metal card" / "كارت معدن")', pattern: /metal\s+card|كارت\s+معدن/i },
    { label: 'Five-star imagery ("خمس نجوم" / "5 نجوم" / "★★★★★")', pattern: /خمس\s+نجوم|5\s+نجوم|★★★★★/i },
    { label: 'Discounts ("خصم" / "تخفيض")', pattern: /\bdiscount\b|خصم|تخفيض/i },
    { label: 'Review gating', pattern: /review\s*gating/i },
    { label: 'Better Maps ranking promises', pattern: /ترتيب\s+خرائط|تصدر\s+خرائط|better\s+maps\s+ranking/i },
  ];

  let scannedCount = 0;

  for (const rel of phase0Files) {
    const abs = path.resolve(process.cwd(), rel);
    if (!fs.existsSync(abs)) continue;
    scannedCount++;
    const content = fs.readFileSync(abs, 'utf8');

    for (const rule of forbiddenTerms) {
      assert(!rule.pattern.test(content), `${rel} contains zero "${rule.label}"`);
    }
  }

  for (const rel of strictNoGoogleLogoFiles) {
    const abs = path.resolve(process.cwd(), rel);
    if (!fs.existsSync(abs)) continue;
    const content = fs.readFileSync(abs, 'utf8');
    assert(!/GoogleIcon/i.test(content), `${rel} has zero GoogleIcon usage`);
  }

  assert(scannedCount >= 1, `Compliance scanner checked ${scannedCount} Phase 0 file(s)`);
}

async function runVerification() {
  console.log('🚀 Starting Phase 0 Competitor Parity Verification...\n');

  const {
    FREE_DIGITAL_BATCH_NAME,
    isFreeDigitalProfile,
    normalizeEgyptianPhoneSimple,
    buildFreeProfileSlug,
    computeFreeProfileConversionMetrics,
    buildOrderCardWhatsAppMessage,
  } = loadFreeProfileModule();

  // 1. Free Digital Profile detection
  assert(
    isFreeDigitalProfile({ batch_name: FREE_DIGITAL_BATCH_NAME, is_free_profile: false }) === true,
    'Detects FREE_DIGITAL batch_name as free digital profile'
  );
  assert(
    isFreeDigitalProfile({ batch_name: 'SELF_INDIVIDUAL', is_free_profile: false }) === true,
    'Detects legacy SELF_INDIVIDUAL batch_name as free digital profile'
  );
  assert(
    isFreeDigitalProfile({ batch_name: 'Batch-2026', is_free_profile: true }) === true,
    'Detects explicit is_free_profile=true flag'
  );
  assert(
    isFreeDigitalProfile(
      { batch_name: 'Batch-2026', is_free_profile: false },
      { is_free_profile: true }
    ) === true,
    'Detects social_links.is_free_profile fallback'
  );
  assert(
    isFreeDigitalProfile({ batch_name: 'CORP-ACME-1234', is_free_profile: false }, {}) === false,
    'Excludes paid/corporate fleet cards from free profile classification'
  );

  // 2. Egyptian & Arabic-Indic phone normalization
  assert(
    normalizeEgyptianPhoneSimple('01030174729') === '01030174729',
    'Preserves canonical Egyptian 010 number'
  );
  assert(
    normalizeEgyptianPhoneSimple('٠١٠٣٠١٧٤٧٢٩') === '01030174729',
    'Normalizes Arabic-Indic numerals (٠-٩) to 01030174729'
  );
  assert(
    normalizeEgyptianPhoneSimple('۰۱۲۳۴۵۶۷۸۹۰') === '01234567890',
    'Normalizes Persian numerals (۰-۹) to 01234567890'
  );
  assert(
    normalizeEgyptianPhoneSimple('+20 11 2345 6789') === '01123456789',
    'Normalizes +20 international Egyptian mobile to 01XXXXXXXXX'
  );
  assert(
    normalizeEgyptianPhoneSimple('00201512345678') === '01512345678',
    'Normalizes 0020 Egyptian mobile to 01XXXXXXXXX'
  );
  assert(
    normalizeEgyptianPhoneSimple('01099') === null,
    'Rejects short/incomplete Egyptian mobile numbers'
  );
  assert(
    normalizeEgyptianPhoneSimple('01912345678') === null,
    'Rejects invalid Egyptian carrier prefix 019'
  );

  // 3. Clean slug builder
  assert(
    buildFreeProfileSlug('Ahmed Samir', 'AB12CD', 421) === 'ahmed-samir-421',
    'Builds clean ASCII kebab slug with suffix'
  );
  assert(
    buildFreeProfileSlug('أحمد سمير', 'AB12CD', 421) === 'profile-ab12cd-421',
    'Falls back to profile-<code>-<suffix> for Arabic-only names'
  );

  // 4. Conversion metrics & anti-inflation checks
  const zeroMetrics = computeFreeProfileConversionMetrics({ cards: [], orderRequests: [] });
  assert(
    zeroMetrics.freeProfilesCreated === 0 &&
      zeroMetrics.cardOrderRequests === 0 &&
      zeroMetrics.conversionRate === 0,
    'Zero-division safe: returns 0% when no free profiles exist'
  );

  const populatedMetrics = computeFreeProfileConversionMetrics({
    cards: [
      { id: 'c1', batch_name: 'FREE_DIGITAL', is_free_profile: true },
      { id: 'c2', batch_name: 'SELF_INDIVIDUAL', is_free_profile: false },
      { id: 'c3', batch_name: 'FREE_DIGITAL', is_free_profile: true },
      { id: 'paid1', batch_name: 'VIP-Individuals', is_free_profile: false },
    ],
    orderRequests: [
      { source_card_id: 'c1', is_from_free_profile: true, status: 'requested' },
      // Duplicate request for same card c1 should not inflate conversion rate > 1/3
      { source_card_id: 'c1', is_from_free_profile: true, status: 'contacted' },
      // Cancelled request should be excluded
      { source_card_id: 'c2', is_from_free_profile: true, status: 'cancelled' },
      // Paid card order should not count toward free conversion
      { source_card_id: 'paid1', is_from_free_profile: false, status: 'requested' },
    ],
  });

  assert(populatedMetrics.freeProfilesCreated === 3, 'Counts 3 free profiles (excludes paid card)');
  assert(
    populatedMetrics.cardOrderRequests === 2,
    'Counts 2 active free-profile order requests (excludes cancelled & paid)'
  );
  assert(
    populatedMetrics.convertedFreeProfiles === 1,
    'Deduplicates multiple requests from same free profile to 1 converted profile'
  );
  assert(
    populatedMetrics.conversionRate === 33.3,
    `Computes accurate conversion rate 33.3% (got ${populatedMetrics.conversionRate}%)`
  );

  // Cap check: even if 100% convert with multiple requests, rate never exceeds 100%
  const cappedMetrics = computeFreeProfileConversionMetrics({
    cards: [{ id: 'c1', is_free_profile: true }],
    orderRequests: [
      { source_card_id: 'c1', is_from_free_profile: true, status: 'requested' },
      { source_card_id: 'c1', is_from_free_profile: true, status: 'completed' },
    ],
  });
  assert(cappedMetrics.conversionRate === 100, 'Caps conversion rate at 100%');

  // 5. WhatsApp order message formatting
  const msg = buildOrderCardWhatsAppMessage({
    requesterName: 'محمد طارق',
    requesterPhone: '01030174729',
    sourceSlug: 'mohamed-tarek-101',
    requestCode: 'A1B2C3D4',
  });
  assert(
    msg.includes('محمد طارق') &&
      msg.includes('01030174729') &&
      msg.includes('/c/mohamed-tarek-101') &&
      msg.includes('#A1B2C3D4'),
    'Formats Egyptian Arabic WhatsApp order message cleanly'
  );

  // 6. Static compliance & scope scan
  runComplianceScan();

  console.log('\n🎉 ALL PHASE 0 PARITY UNIT & COMPLIANCE TESTS PASSED!');
}

runVerification().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
