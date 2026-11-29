/**
 * Automated Verification & Compliance Suite for Phase 4 (Competitor Parity)
 * Runs natively on Node 22/24: `node scripts/verify-phase4-parity.ts`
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
  console.log('🚀 Starting Phase 4 Competitor Parity Verification...\n');

  // 1. Multi-Platform Review Links (Google default, equal prominence, zero gating)
  const multiReviews = loadTsModule<{
    REVIEW_POLICY_NOTE_AR: string;
    normalizeReviewLinks: (
      links: Array<Record<string, unknown>> | undefined,
      fallbackGoogleUrl?: string
    ) => Array<{ platform: string; url: string; enabled: boolean }>;
    getActivePublicReviewLinks: (
      links: Array<Record<string, unknown>> | undefined,
      fallbackGoogleUrl?: string
    ) => Array<{ platform: string; url: string; enabled: boolean }>;
  }>('lib/multi-reviews.ts');

  assert(
    multiReviews.REVIEW_POLICY_NOTE_AR.includes('نفس الحجم والأولوية') &&
      multiReviews.REVIEW_POLICY_NOTE_AR.includes('تصفية التقييمات'),
    'Dashboard compliance note explicitly explains anti-gating and equal prominence'
  );

  const migratedDefault = multiReviews.normalizeReviewLinks(undefined, 'https://g.page/r/kuwi-cafe');
  assert(
    migratedDefault[0]?.platform === 'google' &&
      migratedDefault[0]?.enabled === true &&
      migratedDefault[0]?.url.includes('g.page'),
    'Google is default enabled platform when legacy review URL exists'
  );

  const multiEnabled = multiReviews.getActivePublicReviewLinks([
    { id: 'google', platform: 'google', url: 'https://g.page/r/kuwi', enabled: true },
    { id: 'facebook', platform: 'facebook', url: 'https://facebook.com/kuwi/reviews', enabled: true },
    { id: 'tripadvisor', platform: 'tripadvisor', url: 'https://tripadvisor.com/kuwi', enabled: true },
    { id: 'other', platform: 'other', url: 'javascript:alert(1)', enabled: true },
  ]);
  assert(
    multiEnabled.length === 3 &&
      !multiEnabled.some((l) => l.url.startsWith('javascript:')),
    'Allows safe multi-platform review links and strips dangerous javascript: URLs'
  );

  // 2. AI Article Generator (Egyptian Arabic, draft by default, zero forbidden claims)
  const articleLib = loadTsModule<{
    buildDeterministicEgyptianArabicArticle: (params: {
      topic: string;
      shopName: string;
      audience?: string;
    }) => {
      title: string;
      contentMarkdown: string;
      status: string;
      requiresOwnerApproval: boolean;
    };
  }>('lib/ai-article-generator.ts');

  const draftArticle = articleLib.buildDeterministicEgyptianArabicArticle({
    topic: 'إزاي تختار القهوة المناسبة لذوقك خصم 50% ترتيب جوجل',
    shopName: 'كافيه الزمالك',
  });
  assert(
    draftArticle.status === 'draft' && draftArticle.requiresOwnerApproval === true,
    'AI article defaults strictly to draft awaiting owner approval'
  );
  assert(
    !draftArticle.title.includes('خصم') && !draftArticle.contentMarkdown.includes('ترتيب جوجل'),
    'Strips forbidden discount and Maps ranking claims from AI article text'
  );

  // 3. AI Call/Meeting Notes (Feature flag strictly OFF by default, zero audio stored)
  const meetingLib = loadTsModule<{
    isMeetingNotesFeatureEnabled: () => boolean;
    buildDeterministicMeetingSummary: (text: string) => {
      summaryText: string;
      actionItems: string[];
    };
  }>('lib/meeting-notes.ts');

  const prevServerFlag = process.env.FEATURE_AI_MEETING_NOTES;
  const prevPublicFlag = process.env.NEXT_PUBLIC_FEATURE_AI_MEETING_NOTES;
  delete process.env.FEATURE_AI_MEETING_NOTES;
  delete process.env.NEXT_PUBLIC_FEATURE_AI_MEETING_NOTES;

  assert(
    meetingLib.isMeetingNotesFeatureEnabled() === false,
    'AI Meeting Notes feature flag is strictly OFF (false) by default'
  );

  if (prevServerFlag !== undefined) process.env.FEATURE_AI_MEETING_NOTES = prevServerFlag;
  if (prevPublicFlag !== undefined) process.env.NEXT_PUBLIC_FEATURE_AI_MEETING_NOTES = prevPublicFlag;

  const summary = meetingLib.buildDeterministicMeetingSummary(
    'راجعنا خطة الربع الجديد. لازم نرسل العرض الفني يوم الحد الجاي. اتفقنا على المتابعة عبر البريد.'
  );
  assert(
    summary.summaryText.length > 10 && summary.actionItems.length >= 1,
    'Extracts text-only meeting summary and action items without audio'
  );

  // Check SQL migration enforces consent and stores ZERO audio columns
  const phase4Sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261205_phase4_multi_reviews_ai_blog_notes.sql'),
    'utf8'
  );
  assert(
    phase4Sql.includes('consent_confirmed boolean NOT NULL CHECK (consent_confirmed = true)') &&
      !/audio_url|audio_blob|voice_recording/i.test(phase4Sql) &&
      phase4Sql.includes('ENABLE ROW LEVEL SECURITY'),
    'Phase 4 migration enforces explicit consent CHECK constraint, RLS, and zero audio storage columns'
  );

  // 4. Compliance & Anti-Gating Guardrail Scan across all Phase 4 files
  const phase4Files = [
    'lib/multi-reviews.ts',
    'lib/ai-article-generator.ts',
    'lib/meeting-notes.ts',
    'app/actions/ai-articles.ts',
    'app/actions/meeting-notes.ts',
    'components/dashboard/MultiPlatformReviewsPanel.tsx',
    'components/dashboard/AiArticleStudioPanel.tsx',
    'components/dashboard/MeetingNotesPanel.tsx',
  ];

  const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'Works on any phone', regex: /works on any phone|يشتغل على أي موبايل|يعمل على جميع الهواتف/i },
    { label: 'Physical stands', regex: /أكريليك|ستاند/i },
    { label: 'Physical stickers', regex: /استيكر/i },
    { label: 'Metal card', regex: /metal card|كارت معدن/i },
    { label: 'Five-star imagery', regex: /خمس نجوم|5 نجوم|★★★★★/i },
    { label: 'Discounts', regex: /خصم|تخفيض/i },
    { label: 'GoogleIcon', regex: /\bGoogleIcon\b/ },
    { label: 'Maps ranking promises', regex: /ترتيب جوجل|صدارة خرائط جوجل|تتصدر نتائج البحث/i },
    { label: 'dangerouslySetInnerHTML', regex: /dangerouslySetInnerHTML/ },
  ];

  for (const rel of phase4Files) {
    const abs = path.resolve(process.cwd(), rel);
    const content = fs.readFileSync(abs, 'utf8');
    for (const rule of forbiddenPatterns) {
      if (rel === 'lib/ai-article-generator.ts') {
        // Skip checking the sanitizer regex line itself while verifying generated UI/logic files strictly
        const withoutSanitizerConst = content.replace(/const FORBIDDEN_MARKETING_CLAIMS[\s\S]*?;/, '');
        assert(!rule.regex.test(withoutSanitizerConst), `${rel} contains zero "${rule.label}"`);
      } else {
        assert(!rule.regex.test(content), `${rel} contains zero "${rule.label}"`);
      }
    }
  }

  // Verify SmartBusinessCardClient uses equal-prominence multi-review grid and zero GoogleIcon
  const publicCardCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/cards/SmartBusinessCardClient.tsx'),
    'utf8'
  );
  assert(!/\bGoogleIcon\b/.test(publicCardCode), 'SmartBusinessCardClient has zero GoogleIcon usage');
  assert(
    publicCardCode.includes('getActivePublicReviewLinks') &&
      publicCardCode.includes('Equal-Prominence Multi-Platform Review Links'),
    'SmartBusinessCardClient renders equal-prominence multi-platform review links'
  );

  console.log(`\n🎉 ALL PHASE 4 UNIT & COMPLIANCE TESTS PASSED! (${phase4Files.length} files scanned)`);
}

main().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
