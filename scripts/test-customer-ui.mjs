import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const ROOT = path.resolve(import.meta.dirname, '..');

function loadTsModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  const compiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', compiled);
  fn(mod.exports, (spec) => {
    if (spec === '@/types/smart-cards') return {};
    return require(spec);
  }, mod);
  return mod.exports;
}

function readRel(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

// 1. Unit tests on lib/card-type.ts
const cardType = loadTsModule('lib/card-type.ts');

assert.equal(cardType.isGoogleReviewCard('review'), true);
assert.equal(cardType.isGoogleReviewCard('business'), false);
assert.equal(cardType.isGoogleReviewCard('loyalty'), false);
assert.equal(cardType.isGoogleReviewCard(null), false);
assert.equal(cardType.isGoogleReviewCard(undefined), false);

assert.equal(cardType.isPersonalCard('business'), true);
assert.equal(cardType.isPersonalCard(null), true);
assert.equal(cardType.isPersonalCard(undefined), true);
assert.equal(cardType.isPersonalCard('review'), false);
assert.equal(cardType.isPersonalCard('loyalty'), false);

const businessMeta = cardType.getCardTypeMeta('business');
assert.equal(businessMeta.product, 'business');
assert.equal(businessMeta.supportsGoogleReview, false);
assert.equal(businessMeta.supportsPersonalProfile, true);

const reviewMeta = cardType.getCardTypeMeta('review');
assert.equal(reviewMeta.product, 'review');
assert.equal(reviewMeta.supportsGoogleReview, true);
assert.equal(reviewMeta.supportsPersonalProfile, true);

const loyaltyMeta = cardType.getCardTypeMeta('loyalty');
assert.equal(loyaltyMeta.product, 'loyalty');
assert.equal(loyaltyMeta.supportsGoogleReview, false);

const sanitizedPersonal = cardType.sanitizeVisibleFieldsForCardType(
  { phone: true, email: false, google_review_url: true },
  'business'
);
assert.equal(sanitizedPersonal.phone, true);
assert.equal(sanitizedPersonal.email, false);
assert.equal('google_review_url' in sanitizedPersonal, false);

const sanitizedReview = cardType.sanitizeVisibleFieldsForCardType(
  { phone: true, google_review_url: true },
  'review'
);
assert.equal(sanitizedReview.google_review_url, true);

// 2. Backend & public route enforcement checks
const dashboardActions = readRel('app/actions/dashboard.ts');
assert.match(dashboardActions, /checkCardFeaturePermission/);
assert.match(dashboardActions, /canActorEditCardTarget/);

const adminActions = readRel('app/actions/admin.ts');
assert.match(adminActions, /provisionIndividualClientCardAction[\s\S]*product/);

const qrRoute = readRel('app/q/[code]/page.tsx');
assert.match(qrRoute, /if \(card\.product === 'review'\)/);
assert.match(qrRoute, /if \(card\.product === 'business'\)/);
assert.match(qrRoute, /if \(card\.product === 'loyalty'\)/);

const publicCardClient = readRel('components/cards/SmartBusinessCardClient.tsx');
assert.match(publicCardClient, /import \{ Toggle \} from '@\/components\/ui\/Toggle'/);
assert.match(publicCardClient, /role="radiogroup"/);

// 3. Shared Toggle accessibility, animation, brand colors & tap-area checks
assert.equal(fs.existsSync(path.join(ROOT, 'components/ui/KuwiSwitch.tsx')), false, 'Duplicate KuwiSwitch.tsx must be removed');
const toggleSrc = readRel('components/ui/Toggle.tsx');
assert.match(toggleSrc, /role="switch"/);
assert.match(toggleSrc, /aria-checked=\{checked\}/);
assert.match(toggleSrc, /duration-150/);
assert.match(toggleSrc, /#A3E635/);
assert.match(toggleSrc, /#4B4B57/);
assert.match(toggleSrc, /insetInlineStart/);
assert.match(toggleSrc, /min-w-\[44px\]/);
assert.match(toggleSrc, /min-h-\[44px\]/);
assert.match(toggleSrc, /focus-visible:ring-2/);

// 4. UnifiedClientDashboard UI hygiene & shared Toggle checks
const dashboardSrc = readRel('components/dashboard/UnifiedClientDashboard.tsx');
assert.match(dashboardSrc, /import \{ Toggle \} from '@\/components\/ui\/Toggle'/);
assert.match(dashboardSrc, /role="radiogroup"/);
assert.match(dashboardSrc, /#A3E635/);
assert.doesNotMatch(dashboardSrc, /'ظاهر'\s*:\s*'مخفي'/);
assert.doesNotMatch(dashboardSrc, /line-through/);
assert.doesNotMatch(dashboardSrc, /5\s*-?\s*star|٥\s*نجوم|خمس نجوم/i);

const dashboardSwitchCount = (dashboardSrc.match(/<Toggle\b/g) || []).length;
const cardSwitchCount = (publicCardClient.match(/<Toggle\b/g) || []).length;
assert.ok(dashboardSwitchCount >= 4, `Expected >= 4 Toggle usages in UnifiedClientDashboard, found ${dashboardSwitchCount}`);
assert.ok(cardSwitchCount >= 2, `Expected >= 2 Toggle usages in SmartBusinessCardClient, found ${cardSwitchCount}`);

// Keep vm reference used cleanly
assert.equal(typeof vm.runInNewContext, 'function');

console.log(`CUSTOMER_UI_TEST_SUITE_PASS (Toggle usages: dashboard=${dashboardSwitchCount}, card=${cardSwitchCount})`);
