/**
 * Automated Verification & Compliance Suite for Phase 3 (Competitor Parity)
 * Runs natively on Node 22/24: `node scripts/verify-phase3-parity.ts`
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
    if (id.startsWith('@/types/')) {
      const targetRel = id.replace(/^@\//, '') + '.ts';
      if (fs.existsSync(path.resolve(process.cwd(), targetRel))) {
        return loadTsModule(targetRel);
      }
      return {};
    }
    if (id === '@/lib/supabase-admin') return {};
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
  console.log('🚀 Starting Phase 3 Competitor Parity Verification...\n');

  // 1. Teams RBAC & Analytics Aggregation
  const teamsLib = loadTsModule<{
    canPerformTeamAction: (role: string, action: string) => boolean;
    aggregateTeamAnalytics: (cards: Array<Record<string, unknown>>) => {
      totalMembersCards: number;
      totalScans: number;
      totalNfcTaps: number;
      totalQrScans: number;
      totalLeads: number;
      conversionRate: number;
      leaderboard: Array<{ cardId: string; scans: number }>;
    };
  }>('lib/teams.ts');

  assert(teamsLib.canPerformTeamAction('owner', 'manage_members'), 'Team owner can manage members');
  assert(teamsLib.canPerformTeamAction('admin', 'edit_templates'), 'Team admin can edit templates');
  assert(!teamsLib.canPerformTeamAction('member', 'manage_members'), 'Team member cannot manage members');
  assert(!teamsLib.canPerformTeamAction('viewer', 'edit_own_card'), 'Team viewer cannot edit cards');

  const teamAgg = teamsLib.aggregateTeamAnalytics([
    {
      id: 'c1',
      code: 'AAA111',
      scan_count: 20,
      business_card: { full_name: 'Nadia', slug: 'nadia', social_links: {} },
      leads: [{ id: 'l1' }, { id: 'l2' }],
      rawAnalytics: { scans: [{ source: 'nfc' }, { source: 'qr' }], events: [], leads: [] },
    },
    {
      id: 'c2',
      code: 'BBB222',
      scan_count: 5,
      business_card: { full_name: 'Karim', slug: 'karim', social_links: {} },
      leads: [],
      rawAnalytics: { scans: [{ source: 'qr' }], events: [], leads: [] },
    },
  ]);
  assert(
    teamAgg.totalScans === 25 &&
      teamAgg.totalNfcTaps === 1 &&
      teamAgg.totalQrScans === 2 &&
      teamAgg.totalLeads === 2 &&
      teamAgg.leaderboard[0]?.cardId === 'c1',
    'Aggregates team scans, NFC vs QR split, leads, and sorts leaderboard'
  );

  // 2. Light CRM Lead Scoring (0-100) & Formula-Safe CSV
  const crmLib = loadTsModule<{
    computeLeadScore: (input: Record<string, unknown>) => number;
    escapeCsvCell: (raw: unknown) => string;
    buildLeadsCsv: (leads: Array<Record<string, unknown>>) => string;
  }>('lib/lead-scoring.ts');

  const highScore = crmLib.computeLeadScore({
    visitor_phone: '01012345678',
    visitor_email: 'ceo@company.eg',
    visitor_note: 'Interested in 20 company team cards',
    source: 'nfc',
    tags: ['VIP', 'Cairo'],
    stage: 'qualified',
  });
  const lowScore = crmLib.computeLeadScore({
    visitor_phone: '123',
    stage: 'archived',
  });
  assert(highScore >= 85 && highScore <= 100, `High-intent lead score in bounds (got ${highScore})`);
  assert(lowScore >= 0 && lowScore <= 25, `Archived sparse lead score bounded >= 0 (got ${lowScore})`);

  const escapedFormula = crmLib.escapeCsvCell('=CMD("calc")');
  assert(escapedFormula === "\"'=CMD(\"\"calc\"\")\"", 'Neutralizes CSV formula injection starting with =');
  const csv = crmLib.buildLeadsCsv([
    {
      cardCode: 'ABC123',
      ownerName: 'Omar',
      visitor_name: '+evil',
      visitor_phone: '01012345678',
      visitor_note: 'ok',
      created_at: '2026-11-29T00:00:00Z',
    },
  ]);
  assert(csv.startsWith('\uFEFFcard_code,') && csv.includes("\"' +evil".replace(' ', '')), 'Builds UTF-8 BOM CSV with escaped formula prefix');

  // 3. API Keys SHA-256 Hashing & SSRF-Safe Webhooks
  const apiKeyLib = loadTsModule<{
    generateApiKey: () => { plaintext: string; prefix: string; hash: string };
    hashApiKey: (raw: string) => string;
    isValidApiKeyFormat: (raw: string) => boolean;
  }>('lib/api-keys.ts');

  const generated = apiKeyLib.generateApiKey();
  assert(
    apiKeyLib.isValidApiKeyFormat(generated.plaintext) &&
      generated.hash !== generated.plaintext &&
      generated.hash === apiKeyLib.hashApiKey(generated.plaintext),
    'Generates kuwi_live_ API key with deterministic SHA-256 hash only'
  );

  const webhookLib = loadTsModule<{
    validateWebhookTargetUrl: (raw: string) => { ok: boolean };
    signWebhookPayload: (secret: string, ts: string, body: string) => string;
  }>('lib/webhooks.ts');

  assert(!webhookLib.validateWebhookTargetUrl('http://127.0.0.1:8080/hook').ok, 'Blocks loopback IPv4 webhook (SSRF)');
  assert(!webhookLib.validateWebhookTargetUrl('http://169.254.169.254/latest/meta-data').ok, 'Blocks cloud metadata IP webhook (SSRF)');
  assert(!webhookLib.validateWebhookTargetUrl('https://localhost/hook').ok, 'Blocks localhost webhook (SSRF)');
  assert(!webhookLib.validateWebhookTargetUrl('https://10.0.0.5/hook').ok, 'Blocks RFC1918 10.x webhook (SSRF)');
  assert(webhookLib.validateWebhookTargetUrl('https://hooks.zapier.com/hooks/catch/123/abc').ok, 'Allows valid HTTPS Zapier webhook');

  const sig1 = webhookLib.signWebhookPayload('whsec_test', '2026-11-29T00:00:00Z', '{"ok":true}');
  const sig2 = webhookLib.signWebhookPayload('whsec_test', '2026-11-29T00:00:00Z', '{"ok":true}');
  assert(sig1.startsWith('sha256=') && sig1 === sig2, 'Webhook HMAC-SHA256 signature is deterministic');

  // 4. Business-Card OCR Parser
  const ocrLib = loadTsModule<{
    parseBusinessCardText: (raw: string) => {
      fullName: string;
      phone: string;
      email: string;
      company: string;
      jobTitle: string;
    };
  }>('lib/ocr-contact-parser.ts');

  const parsedAr = ocrLib.parseBusinessCardText(
    'كريم حسام\nمدير التسويق\nشركة النيل للتقنية\n01012345678\nkarim@niletech.eg'
  );
  assert(
    parsedAr.fullName === 'كريم حسام' &&
      parsedAr.phone === '01012345678' &&
      parsedAr.email === 'karim@niletech.eg' &&
      parsedAr.jobTitle.includes('مدير التسويق'),
    'Extracts Arabic name, Egyptian phone, email, and title from OCR text'
  );

  // 5. Achievements & Blog Content
  const achLib = loadTsModule<{
    evaluateAchievements: (input: { cards: Array<Record<string, unknown>>; totalScans: number; totalLeads: number }) => Array<{
      key: string;
      unlocked: boolean;
    }>;
  }>('lib/achievements.ts');
  const badges = achLib.evaluateAchievements({
    cards: [{ business_card: { is_active: true, social_links: {} } }],
    totalScans: 12,
    totalLeads: 1,
  });
  assert(
    badges.some((b) => b.key === 'first_10_scans' && b.unlocked) &&
      badges.some((b) => b.key === 'first_lead' && b.unlocked),
    'Evaluates subtle achievement milestones accurately'
  );

  // 6. Phase 3 Compliance & NFC Compatibility Audit
  const phase3Files = [
    'lib/teams.ts',
    'lib/lead-scoring.ts',
    'lib/api-keys.ts',
    'lib/webhooks.ts',
    'lib/api-auth.ts',
    'lib/ocr-contact-parser.ts',
    'lib/achievements.ts',
    'lib/blog-content.ts',
    'app/actions/teams.ts',
    'app/actions/crm-api.ts',
    'app/actions/ocr-lead.ts',
    'app/api/v1/cards/route.ts',
    'app/api/v1/leads/route.ts',
    'app/api/v1/analytics/route.ts',
    'app/nfc-compatibility/page.tsx',
    'app/help/page.tsx',
    'app/blog/page.tsx',
    'app/blog/[slug]/page.tsx',
    'components/help/HelpCenterClient.tsx',
    'components/dashboard/TeamWorkspacePanel.tsx',
    'components/dashboard/LeadsCrmPanel.tsx',
    'components/dashboard/IntegrationsApiPanel.tsx',
    'components/dashboard/BusinessCardOcrScanner.tsx',
    'components/dashboard/AchievementsStrip.tsx',
    'components/dashboard/PwaInstallBanner.tsx',
  ];

  const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'Works on any phone', regex: /works on any phone|يشتغل على أي موبايل|يعمل على جميع الهواتف|يعمل على كل الهواتف/i },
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

  for (const rel of phase3Files) {
    const abs = path.resolve(process.cwd(), rel);
    const content = fs.readFileSync(abs, 'utf8');
    for (const rule of forbiddenPatterns) {
      assert(!rule.regex.test(content), `${rel} contains zero "${rule.label}"`);
    }
  }

  // Extra check: ensure /nfc-compatibility explicitly mentions XS / Android / QR accuracy
  const nfcPage = fs.readFileSync(path.resolve(process.cwd(), 'app/nfc-compatibility/page.tsx'), 'utf8');
  assert(
    nfcPage.includes('iPhone XS') && nfcPage.includes('Android') && nfcPage.includes('QR'),
    'app/nfc-compatibility/page.tsx provides accurate iOS, Android, and QR breakdown'
  );

  console.log(`\n🎉 ALL PHASE 3 UNIT & COMPLIANCE TESTS PASSED! (${phase3Files.length} files scanned)`);
}

main().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
