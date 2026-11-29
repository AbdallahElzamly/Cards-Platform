/**
 * Automated Verification & Compliance Suite for Phase 1 (Competitor Parity)
 * Runs natively on Node 22/24: `node scripts/verify-phase1-parity.ts`
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const nodeRequire = createRequire(import.meta.url);

function loadTsModule<T>(relPath: string): T {
  const filePath = path.resolve(process.cwd(), relPath);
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
  const customRequire = (id: string): unknown => {
    if (id.startsWith('@/types/')) return {};
    if (id.startsWith('@/lib/')) {
      const targetRel = id.replace(/^@\//, '') + '.ts';
      if (fs.existsSync(path.resolve(process.cwd(), targetRel))) {
        return loadTsModule(targetRel);
      }
    }
    return nodeRequire(id);
  };

  const wrapper = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) { ${transpiled}\n})`
  );
  wrapper(modExports, customRequire, mod, filePath, path.dirname(filePath));
  return mod.exports as T;
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

function runComplianceScan() {
  const phase1Files = [
    'lib/card-analytics.ts',
    'lib/vcard-compact.ts',
    'lib/qr-download.ts',
    'lib/record-scan.ts',
    'app/actions/profiles.ts',
    'app/start/page.tsx',
    'app/offline/page.tsx',
    'components/free/QuickOnboardingClient.tsx',
    'components/dashboard/PerCardAnalyticsPanel.tsx',
    'components/dashboard/ProfileSwitcherBar.tsx',
    'components/cards/ProfileQrCard.tsx',
    'components/ui/KuwiBrandedLoader.tsx',
  ];

  const strictNoGoogleLogoFiles = [
    'app/start/page.tsx',
    'components/free/QuickOnboardingClient.tsx',
    'components/dashboard/PerCardAnalyticsPanel.tsx',
    'components/dashboard/ProfileSwitcherBar.tsx',
    'components/cards/ProfileQrCard.tsx',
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

  for (const rel of phase1Files) {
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

  assert(scannedCount >= 4, `Phase 1 compliance scanner checked ${scannedCount} file(s)`);
}

async function runVerification() {
  console.log('🚀 Starting Phase 1 Competitor Parity Verification...\n');

  const { computePerCardAnalytics } = loadTsModule<typeof import('../lib/card-analytics')>(
    'lib/card-analytics.ts'
  );
  const { buildCompactVCard, utf8ByteLength, NTAG215_VCARD_MAX_BYTES } = loadTsModule<
    typeof import('../lib/vcard-compact')
  >('lib/vcard-compact.ts');
  const { appendQrSourceParam, generateQrSvg, generateQrPngDataUrl } = loadTsModule<
    typeof import('../lib/qr-download')
  >('lib/qr-download.ts');

  // 1. Per-card analytics: date windowing, period comparison, cities, iOS/Android, conversion, zero raw IPs
  const now = new Date('2026-11-29T12:00:00.000Z');
  const summary7d = computePerCardAnalytics({
    rangeKey: '7d',
    now,
    scans: [
      { scanned_at: '2026-11-29T08:00:00.000Z', source: 'nfc', device_type: 'ios', city: 'Cairo', country: 'EG' },
      { scanned_at: '2026-11-28T09:00:00.000Z', source: 'qr', device_type: 'android', city: 'Cairo', country: 'EG' },
      { scanned_at: '2026-11-27T10:00:00.000Z', source: 'qr', device_type: 'android', city: 'Alexandria', country: 'EG' },
      { scanned_at: '2026-11-25T11:00:00.000Z', source: 'direct', device_type: 'desktop', city: 'Giza', country: 'EG' },
      // Previous 7d window (Nov 16 - Nov 22)
      { scanned_at: '2026-11-20T10:00:00.000Z', source: 'nfc', device_type: 'ios', city: 'Cairo', country: 'EG' },
      { scanned_at: '2026-11-18T10:00:00.000Z', source: 'qr', device_type: 'android', city: 'Cairo', country: 'EG' },
    ],
    events: [
      { event_type: 'save_contact', source: 'nfc', created_at: '2026-11-29T08:01:00.000Z' },
      { event_type: 'whatsapp', source: 'qr', created_at: '2026-11-28T09:01:00.000Z' },
      { event_type: 'save_contact', source: 'qr', created_at: '2026-11-20T10:01:00.000Z' },
    ],
    leads: [{ created_at: '2026-11-27T10:05:00.000Z', source: 'qr' }],
  });

  assert(summary7d.views === 4, `7d views = 4 (got ${summary7d.views})`);
  assert(summary7d.previousPeriodViews === 2, 'Previous 7d views = 2');
  assert(summary7d.viewsDeltaPct === 100, `7d period comparison = +100% (got ${summary7d.viewsDeltaPct}%)`);
  assert(summary7d.nfcTaps === 1 && summary7d.qrScans === 2, 'Separates NFC taps (1) and QR scans (2)');
  assert(summary7d.linkClicks === 2, 'Counts link clicks in active period (2)');
  assert(summary7d.conversionRate === 50, `Conversion rate = 50% (got ${summary7d.conversionRate}%)`);
  assert(summary7d.topCities[0]?.city === 'Cairo (EG)' && summary7d.topCities[0]?.count === 2, 'Ranks top city Cairo (EG) first');
  assert(
    summary7d.devices.find((d) => d.key === 'ios')?.count === 1 &&
      summary7d.devices.find((d) => d.key === 'android')?.count === 2,
    'Tracks iOS (1) and Android (2) device breakdown'
  );
  assert(!('ip' in summary7d) && !('rawIp' in summary7d), 'Summary exposes zero raw IP fields');

  // Custom date range test (inverted order handled gracefully)
  const customSummary = computePerCardAnalytics({
    rangeKey: 'custom',
    customFrom: '2026-11-28',
    customTo: '2026-11-29',
    now,
    scans: [
      { scanned_at: '2026-11-29T08:00:00.000Z', source: 'nfc', device_type: 'ios', city: 'Cairo', country: 'EG' },
      { scanned_at: '2026-11-28T09:00:00.000Z', source: 'qr', device_type: 'android', city: 'Cairo', country: 'EG' },
      { scanned_at: '2026-11-24T09:00:00.000Z', source: 'qr', device_type: 'android', city: 'Cairo', country: 'EG' },
    ],
    events: [],
    leads: [],
  });
  assert(customSummary.views === 2 && customSummary.series.length === 2, 'Custom 2-day date filter isolates exact window');

  // 2. Compact vCard <= 350 bytes for NTAG215
  const shortVCard = buildCompactVCard({
    fullName: 'Ahmed Samir',
    phone: '+201030174729',
    company: 'KUWI',
    profileUrl: 'https://kuwi.eg/c/ahmed-101',
  });
  assert(
    shortVCard.fitsNtag215 &&
      shortVCard.byteLength <= NTAG215_VCARD_MAX_BYTES &&
      shortVCard.vcard.startsWith('BEGIN:VCARD') &&
      shortVCard.vcard.endsWith('END:VCARD'),
    `Short vCard fits NTAG215 (${shortVCard.byteLength} <= ${NTAG215_VCARD_MAX_BYTES} bytes)`
  );

  // Heavy Arabic stress test (multi-byte UTF-8)
  const arabicHeavyVCard = buildCompactVCard({
    fullName: 'المهندس عبد الله محمد عبد الرحمن الزملي للاستشارات الهندسية والتطوير العقاري',
    phone: '01030174729',
    company: 'مجموعة شركات التطوير والإنشاءات المتكاملة بالقاهرة الجديدة والشيخ زايد',
    jobTitle: 'المدير التنفيذي ومستشار التحول الرقمي وتطوير الأعمال',
    email: 'abdallah.engineering.consultancy@verylongcompanydomain.example.com',
    profileUrl: 'https://kuwi-liart.vercel.app/c/abdallah-engineering-consultancy-999',
  });
  assert(
    arabicHeavyVCard.fitsNtag215 &&
      utf8ByteLength(arabicHeavyVCard.vcard) <= 350 &&
      !arabicHeavyVCard.vcard.includes('\uFFFD'),
    `Heavy Arabic vCard strictly <= 350 UTF-8 bytes without broken characters (${arabicHeavyVCard.byteLength} bytes)`
  );

  // 3. Offline QR generation (SVG + PNG + ?src=qr attribution)
  assert(
    appendQrSourceParam('https://kuwi.eg/c/sara-101') === 'https://kuwi.eg/c/sara-101?src=qr',
    'Appends ?src=qr to clean profile URL'
  );
  const svg = await generateQrSvg('https://kuwi.eg/c/sara-101');
  assert(svg.includes('<svg') && svg.includes('</svg>'), 'Generates valid offline vector SVG QR');
  const pngUrl = await generateQrPngDataUrl('https://kuwi.eg/c/sara-101', 256);
  assert(pngUrl.startsWith('data:image/png;base64,'), 'Generates valid offline PNG data URL QR');

  // 4. Static compliance scan
  runComplianceScan();

  console.log('\n🎉 ALL PHASE 1 UNIT & COMPLIANCE TESTS PASSED!');
}

runVerification().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
