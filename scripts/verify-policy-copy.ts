/**
 * Policy & Marketing Copy Verification Script
 * Ensures marketing pages and components comply with Google policy and KUWI brand guardrails.
 * Runs natively on Node 22/24: `node scripts/verify-policy-copy.ts`
 */

import fs from 'node:fs';
import path from 'node:path';

const MARKETING_FILES = [
  'app/page.tsx',
  'app/google-reviews/page.tsx',
  'app/individuals/page.tsx',
  'app/business/page.tsx',
  'app/restaurants/page.tsx',
  'app/tap-guide/page.tsx',
  'components/marketing/KuwiCardMockup.tsx',
  'components/marketing/NfcTapGuide.tsx',
] as const;

interface ForbiddenPattern {
  label: string;
  pattern: RegExp;
}

const FORBIDDEN_PATTERNS: readonly ForbiddenPattern[] = [
  {
    label: 'No "works on any phone" claim (English)',
    pattern: /works\s+on\s+any\s+phone/i,
  },
  {
    label: 'No "works on any phone" claim (Arabic)',
    pattern: /شغّ?ال\s+على\s+أي\s+موبايل|على\s+أي\s+موبايل|أي\s+موبايل\s+قديم|بكاميرا\s+أي\s+موبايل/,
  },
  {
    label: 'No Google logo component in marketing UI',
    pattern: /\bGoogleIcon\b/,
  },
  {
    label: 'No 5-star imagery or claims',
    pattern: /5-star|خمس\s+نجوم|⭐⭐⭐⭐⭐|★★★★★/i,
  },
  {
    label: 'No Google Maps ranking promises',
    pattern: /ترتيبك\s+في\s+جوجل|يتصدر\s+خرائط\s+جوجل|Maps\s+ranking/i,
  },
];

let failed = false;

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    failed = true;
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

function run() {
  console.log('🔍 Running KUWI Marketing Policy Copy Verification...\n');

  for (const relPath of MARKETING_FILES) {
    const absPath = path.resolve(process.cwd(), relPath);
    assert(fs.existsSync(absPath), `File exists: ${relPath}`);
    if (!fs.existsSync(absPath)) continue;

    const content = fs.readFileSync(absPath, 'utf8');
    for (const rule of FORBIDDEN_PATTERNS) {
      const matched = rule.pattern.test(content);
      assert(!matched, `${relPath} — ${rule.label}`);
    }
  }

  if (failed) {
    console.error('\n❌ Policy copy verification failed.');
    process.exit(1);
  }

  console.log('\n🎉 All marketing policy copy checks passed.');
}

run();
