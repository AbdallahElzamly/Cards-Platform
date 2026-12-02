/**
 * Automated Verification & Compliance Suite for Phase 2 (Competitor Parity)
 * Runs natively on Node 22/24: `node scripts/verify-phase2-parity.ts`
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

async function main() {
  console.log('🚀 Starting Phase 2 Competitor Parity Verification...\n');

  // 1. QR Contrast Checker & Design Layouts
  const qrContrast = loadTsModule<{
    validateQrColors: (fg: string, bg: string) => { valid: boolean; contrastRatio: number; isInverted: boolean };
    sanitizeQrCustomConfig: (raw: Record<string, unknown>) => { fgColor: string; bgColor: string };
    CARD_DESIGN_LAYOUTS: Array<{ id: string }>;
  }>('lib/qr-contrast.ts');

  const highContrast = qrContrast.validateQrColors('#0B0B0F', '#FFFFFF');
  assert(highContrast.valid && highContrast.contrastRatio >= 15, `Obsidian on white contrast valid (${highContrast.contrastRatio}:1)`);

  const violetContrast = qrContrast.validateQrColors('#4C1D95', '#FFFFFF');
  assert(violetContrast.valid && violetContrast.contrastRatio >= 7, `Violet on white contrast valid (${violetContrast.contrastRatio}:1)`);

  const lowContrast = qrContrast.validateQrColors('#7C3AED', '#6D28D9');
  assert(!lowContrast.valid, 'Rejects low-contrast violet-on-violet QR');

  const invertedQr = qrContrast.validateQrColors('#FFFFFF', '#0B0B0F');
  assert(!invertedQr.valid && invertedQr.isInverted, 'Rejects inverted white-on-black QR for scanner compatibility');

  const sanitizedBad = qrContrast.sanitizeQrCustomConfig({ fgColor: '#FFFFFF', bgColor: '#0B0B0F' });
  assert(sanitizedBad.fgColor === '#0B0B0F' && sanitizedBad.bgColor === '#FFFFFF', 'Sanitizer resets unsafe inverted QR back to default #0B0B0F/#FFFFFF');
  assert(qrContrast.CARD_DESIGN_LAYOUTS.length === 5, 'Defines 5 card design layouts');

  // 2. Review Count Delta & Allowed Source Stub
  const reviewMonitor = loadTsModule<{
    computeReviewDelta: (prev: number | null, curr: number) => { delta: number; direction: string; notificationAr: string };
    fetchAllowedReviewCount: (params: { placeId?: string }) => Promise<{ mode: string; available: boolean }>;
  }>('lib/review-monitor.ts');

  const deltaUp = reviewMonitor.computeReviewDelta(40, 43);
  assert(deltaUp.delta === 3 && deltaUp.direction === 'up', 'Computes +3 review delta');
  const deltaInit = reviewMonitor.computeReviewDelta(null, 12);
  assert(deltaInit.direction === 'initial', 'Handles initial baseline review snapshot');
  const stubResult = await reviewMonitor.fetchAllowedReviewCount({ placeId: '' });
  assert(stubResult.mode === 'manual_stub' && !stubResult.available, 'Falls back cleanly to manual_stub when no API key is set');

  // 3. AI Review Reply Drafts (Owner Approves — Never Auto-Post)
  const reviewAi = loadTsModule<{
    buildDeterministicReplyDraft: (params: {
      businessName: string;
      reviewerName?: string;
      reviewText: string;
      language: 'ar-EG' | 'en';
      tone: 'warm' | 'professional' | 'apologetic';
    }) => { draftText: string; requiresOwnerApproval: boolean; autoPostSupported: boolean };
  }>('lib/review-reply-ai.ts');

  const egDraft = reviewAi.buildDeterministicReplyDraft({
    businessName: 'كافيه النيل',
    reviewerName: 'أحمد',
    reviewText: 'القهوة ممتازة والمكان راقي جداً',
    language: 'ar-EG',
    tone: 'warm',
  });
  assert(egDraft.draftText.includes('أحمد') && egDraft.requiresOwnerApproval && egDraft.autoPostSupported === false, 'Generates Egyptian Arabic draft requiring owner approval with zero auto-post');

  const enDraft = reviewAi.buildDeterministicReplyDraft({
    businessName: 'Nile Clinic',
    reviewerName: 'Sara',
    reviewText: 'Had a wait delay today',
    language: 'en',
    tone: 'apologetic',
  });
  assert(enDraft.draftText.includes('Sara') && enDraft.autoPostSupported === false, 'Generates English draft requiring owner approval with zero auto-post');

  // 4. Apple & Google Wallet Pass JSON Structure
  const walletLib = loadTsModule<{
    buildAppleWalletPassJson: (card: Record<string, string>, origin: string) => {
      formatVersion: number;
      barcodes: Array<{ format: string; message: string }>;
      kuwiMeta: { signingRequired: boolean };
    };
    buildGoogleWalletPassObject: (card: Record<string, string>, origin: string) => {
      genericClass: { id: string };
      genericObject: { barcode: { type: string; value: string } };
      kuwiMeta: { signingRequired: boolean };
    };
  }>('lib/wallet-pass.ts');

  const sampleCard = {
    slug: 'ahmed-ali',
    full_name: 'أحمد علي',
    job_title: 'Founder',
    company: 'KUWI',
    phone: '01012345678',
    email: 'ahmed@kuwi.eg',
    website: 'https://kuwi.eg',
  };
  const applePass = walletLib.buildAppleWalletPassJson(sampleCard, 'https://kuwi.eg');
  assert(
    applePass.formatVersion === 1 &&
      applePass.barcodes[0]?.format === 'PKBarcodeFormatQR' &&
      applePass.barcodes[0]?.message.includes('src=qr') &&
      applePass.kuwiMeta.signingRequired === true,
    'Builds valid Apple Wallet pass.json structure with signingRequired flag'
  );

  const googlePass = walletLib.buildGoogleWalletPassObject(sampleCard, 'https://kuwi.eg');
  assert(
    Boolean(googlePass.genericClass.id) &&
      googlePass.genericObject.barcode.type === 'QR_CODE' &&
      googlePass.kuwiMeta.signingRequired === true,
    'Builds valid Google Wallet GenericClass/GenericObject structure'
  );

  // 5. Follow-up Email Automation & HTML-Escaped Email Signature
  const followupLib = loadTsModule<{
    renderFollowupTemplate: (tpl: string, vars: Record<string, string>) => string;
    sanitizeHeaderLine: (raw: string) => string;
    buildMailtoHref: (p: { recipientEmail: string; subject: string; body: string }) => string;
  }>('lib/lead-followup.ts');

  const renderedEmail = followupLib.renderFollowupTemplate('أهلاً {{visitor_name}} من {{owner_name}}', {
    visitor_name: 'مريم',
    owner_name: 'عمر',
  });
  assert(renderedEmail === 'أهلاً مريم من عمر', 'Interpolates follow-up template variables');
  assert(
    !followupLib.sanitizeHeaderLine('Hello\r\nBcc:evil@x.com').includes('\n'),
    'Strips CRLF header injection characters'
  );

  const sigLib = loadTsModule<{
    buildEmailSignatureHtml: (input: Record<string, string>) => string;
  }>('lib/email-signature.ts');

  const sigHtml = sigLib.buildEmailSignatureHtml({
    fullName: 'Ahmed <script>alert(1)</script>',
    jobTitle: 'CEO',
    company: 'KUWI',
    phone: '01012345678',
    email: 'a@kuwi.eg',
    cardUrl: 'https://kuwi.eg/c/ahmed',
    qrImageUrl: 'https://kuwi.eg/api/qr/ahmed?format=png',
    styleVariant: 'light',
  });
  assert(
    sigHtml.includes('<table') &&
      !sigHtml.includes('<script>') &&
      sigHtml.includes('&lt;script&gt;') &&
      sigHtml.includes('api/qr/ahmed?format=png'),
    'Generates table-based Gmail/Outlook HTML signature with strict XSS escaping and embedded QR'
  );

  // 6. Compliance & Policy Guardrail Scan across Phase 2 files
  const phase2Files = [
    'lib/qr-contrast.ts',
    'lib/review-monitor.ts',
    'lib/review-reply-ai.ts',
    'lib/wallet-pass.ts',
    'lib/lead-followup.ts',
    'lib/email-signature.ts',
    'app/actions/reviews.ts',
    'app/actions/lead-followup.ts',
    'app/api/wallet/[slug]/route.ts',
    'components/dashboard/QrCustomizerPanel.tsx',
    'components/dashboard/ReviewsAssistantPanel.tsx',
    'components/dashboard/LeadFollowupPanel.tsx',
    'components/dashboard/EmailSignatureGenerator.tsx',
  ];

  const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'Works on any phone', regex: /works on any phone|يشتغل على أي موبايل|يعمل على جميع الهواتف/i },
    { label: 'Physical stands', regex: /أكريليك|ستاند/i },
    { label: 'Physical stickers', regex: /استيكر/i },
    { label: 'Metal card', regex: /metal card|كارت معدن/i },
    { label: 'Five-star imagery', regex: /خمس نجوم|5 نجوم|★★★★★/i },
    { label: 'Discounts', regex: /خصم|تخفيض/i },
    { label: 'GoogleIcon', regex: /\bGoogleIcon\b/ },
    { label: 'Review gating', regex: /review gating|توجيه التقييمات السلبية|تصفية التقييمات/i },
    { label: 'Maps ranking promises', regex: /ترتيب جوجل|صدارة خرائط جوجل|تتصدر نتائج البحث/i },
    { label: 'dangerouslySetInnerHTML', regex: /dangerouslySetInnerHTML/ },
  ];

  for (const rel of phase2Files) {
    const abs = path.resolve(process.cwd(), rel);
    const content = fs.readFileSync(abs, 'utf8');
    for (const rule of forbiddenPatterns) {
      assert(!rule.regex.test(content), `${rel} contains zero "${rule.label}"`);
    }
  }

  console.log(`\n🎉 ALL PHASE 2 UNIT & COMPLIANCE TESTS PASSED! (${phase2Files.length} files scanned)`);
}

main().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
