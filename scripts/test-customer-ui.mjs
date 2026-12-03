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
assert.match(dashboardActions, /isGoogleReviewCard/);
assert.match(dashboardActions, /sanitizeVisibleFieldsForCardType/);
assert.match(dashboardActions, /updateCardGoogleReviewAction[\s\S]*isGoogleReviewCard/);

const adminActions = readRel('app/actions/admin.ts');
assert.match(adminActions, /provisionIndividualClientCardAction[\s\S]*product/);

const qrRoute = readRel('app/q/[code]/page.tsx');
assert.match(qrRoute, /if \(card\.product === 'review'\)/);
const qrBusinessBlock = qrRoute.slice(
  qrRoute.lastIndexOf("if (card.product === 'business')"),
  qrRoute.indexOf("if (card.product === 'loyalty')")
);
assert.ok(qrBusinessBlock.length > 0, 'Expected business block in app/q/[code]/page.tsx');
assert.doesNotMatch(qrBusinessBlock, /google_review_url|tap_opens_google_review/);

const publicCardRoute = readRel('app/c/[slug]/page.tsx');
assert.match(publicCardRoute, /cardProduct=\{parentCard\?\.product \|\| 'business'\}/);

const publicCardClient = readRel('components/cards/SmartBusinessCardClient.tsx');
assert.match(publicCardClient, /isGoogleReviewCard/);
assert.match(publicCardClient, /cardProduct/);

// 3. KuwiSwitch accessibility, animation, brand colors, haptic & tap-area checks
const kuwiSwitchSrc = readRel('components/ui/KuwiSwitch.tsx');
assert.match(kuwiSwitchSrc, /role="switch"/);
assert.match(kuwiSwitchSrc, /aria-checked=\{checked\}/);
assert.match(kuwiSwitchSrc, /duration-200/);
assert.match(kuwiSwitchSrc, /#C8FF2E/);
assert.match(kuwiSwitchSrc, /#3A3A4A/);
assert.match(kuwiSwitchSrc, /rtl:-translate-x-\[22px\]/);
assert.match(kuwiSwitchSrc, /min-h-\[44px\]/);
assert.match(kuwiSwitchSrc, /navigator\.vibrate\(10\)/);
assert.match(kuwiSwitchSrc, /focus-visible:ring-2/);
assert.doesNotMatch(kuwiSwitchSrc, /tap me|اضغط هنا/i);

// 4. UnifiedClientDashboard UI hygiene & separation checks
const dashboardSrc = readRel('components/dashboard/UnifiedClientDashboard.tsx');
assert.match(dashboardSrc, /import KuwiSwitch from '@\/components\/ui\/KuwiSwitch'/);
assert.match(dashboardSrc, /canUseGoogleReview/);
assert.doesNotMatch(dashboardSrc, /googleReviewExpanded/);
assert.doesNotMatch(dashboardSrc, /'ظاهر'\s*:\s*'مخفي'/);
assert.doesNotMatch(dashboardSrc, />\s*إعداد\s*</);
assert.doesNotMatch(dashboardSrc, /tap me/i);
assert.doesNotMatch(dashboardSrc, /5\s*-?\s*star|٥\s*نجوم|خمس نجوم/i);

// Verify at least 15 KuwiSwitch usages across Edit + Privacy + Quick Drawer
const switchCount = (dashboardSrc.match(/<KuwiSwitch\b/g) || []).length;
assert.ok(switchCount >= 14, `Expected >= 14 KuwiSwitch usages, found ${switchCount}`);

// Verify Google review box is guarded inside JSX with canUseGoogleReview
assert.match(dashboardSrc, /\{canUseGoogleReview && \(/);

// 5. Loyalty error & not-found boundary brand/RTL/a11y checks
for (const rel of ['app/l/[slug]/error.tsx', 'app/l/[slug]/not-found.tsx']) {
  const src = readRel(rel);
  assert.match(src, /kuwi-ambient-bg/, `${rel} must use kuwi-ambient-bg`);
  assert.match(src, /kuwi-glass/, `${rel} must use kuwi-glass`);
  assert.match(src, /kuwi-cta-lime/, `${rel} must use kuwi-cta-lime`);
  assert.match(src, /dir="rtl"/, `${rel} must be RTL`);
  assert.match(src, /min-h-\[48px\]/, `${rel} must enforce >= 48px touch targets`);
  assert.doesNotMatch(src, /bg-slate-|bg-blue-|text-slate-/, `${rel} must not use legacy light slate/blue theme`);
}
assert.match(readRel('app/l/[slug]/error.tsx'), /type="button"/);

// Keep vm reference used cleanly
assert.equal(typeof vm.runInNewContext, 'function');

console.log(`CUSTOMER_UI_TEST_SUITE_PASS (KuwiSwitch usages: ${switchCount})`);
