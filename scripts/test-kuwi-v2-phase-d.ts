import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FEATURE_CATALOG,
  SYSTEM_PACKAGE_TEMPLATES,
  formatPermissionLockNoticeAr,
  getDefaultTemplateCodeForScope,
  inferProductScopeFromCard,
  isFeatureEnabled,
  isValidFeatureKey,
  resolveEffectivePermissions,
} from '../lib/feature-matrix';

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS  ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL  ${name}`);
    throw err;
  }
}

console.log('--- KUWI v2 Phase D Tests (Mega Permission Matrix & Roles) ---');

test('1. Product scope inference covers personal, business, company_fleet, review, loyalty', () => {
  assert.equal(inferProductScopeFromCard({ product: 'review' }), 'review');
  assert.equal(inferProductScopeFromCard({ card_type: 'google_review' }), 'review');
  assert.equal(inferProductScopeFromCard({ product: 'loyalty' }), 'loyalty');
  assert.equal(
    inferProductScopeFromCard({ product: 'business', batch_name: 'ACME-2026' }),
    'company_fleet'
  );
  assert.equal(
    inferProductScopeFromCard({ product: 'business', company_id: 'comp-1' }),
    'company_fleet'
  );
  assert.equal(
    inferProductScopeFromCard({ product: 'business', batch_name: 'SELF_INDIVIDUAL', is_free_profile: true }),
    'personal'
  );
  assert.equal(
    inferProductScopeFromCard({ product: 'business', batch_name: 'SELF_INDIVIDUAL', is_free_profile: false }),
    'business'
  );
});

test('2. Default template codes match roles and product tiers', () => {
  assert.equal(getDefaultTemplateCodeForScope('business', 'trader_reseller'), 'trader_reseller');
  assert.equal(
    getDefaultTemplateCodeForScope('company_fleet', 'sales_rep'),
    'sales_rep_under_company'
  );
  assert.equal(getDefaultTemplateCodeForScope('company_fleet', 'company_admin'), 'company_fleet_core');
  assert.equal(getDefaultTemplateCodeForScope('review', 'merchant', null), 'review_plan_a');
  assert.equal(
    getDefaultTemplateCodeForScope('review', 'merchant', 'premium'),
    'review_plan_premium'
  );
  assert.equal(getDefaultTemplateCodeForScope('personal', 'merchant'), 'personal_starter');
});

test('3. Strict precedence: super_admin > card > account > company > product > template > default', () => {
  const templatesMap = Object.fromEntries(SYSTEM_PACKAGE_TEMPLATES.map((t) => [t.code, t]));

  // Template gives false -> product override enables -> company disables -> account enables -> card disables
  const resolvedCardWins = resolveEffectivePermissions({
    isSuperAdmin: false,
    productScope: 'review',
    templateCode: 'review_plan_a', // integrations_api = false
    templatesMap,
    productOverrides: {
      integrations_api: {
        scope_type: 'product',
        scope_id: 'review',
        feature_key: 'integrations_api',
        enabled: true,
      },
    },
    companyOverrides: {
      integrations_api: {
        scope_type: 'company',
        scope_id: 'co-1',
        feature_key: 'integrations_api',
        enabled: false,
      },
    },
    accountOverrides: {
      integrations_api: {
        scope_type: 'account',
        scope_id: 'usr-1',
        feature_key: 'integrations_api',
        enabled: true,
      },
    },
    cardOverrides: {
      integrations_api: {
        scope_type: 'card',
        scope_id: 'card-1',
        feature_key: 'integrations_api',
        enabled: false,
        paywall_label_ar: 'مقفول على هذا الكارت',
      },
    },
  });

  assert.equal(resolvedCardWins.features.integrations_api.enabled, false);
  assert.equal(resolvedCardWins.features.integrations_api.source, 'card_override');
  assert.equal(
    resolvedCardWins.features.integrations_api.paywallLabelAr,
    'مقفول على هذا الكارت'
  );

  // Without card override, account override beats company & product
  const resolvedAccountWins = resolveEffectivePermissions({
    isSuperAdmin: false,
    productScope: 'review',
    templateCode: 'review_plan_a',
    templatesMap,
    productOverrides: {
      integrations_api: {
        scope_type: 'product',
        scope_id: 'review',
        feature_key: 'integrations_api',
        enabled: false,
      },
    },
    companyOverrides: {
      integrations_api: {
        scope_type: 'company',
        scope_id: 'co-1',
        feature_key: 'integrations_api',
        enabled: false,
      },
    },
    accountOverrides: {
      integrations_api: {
        scope_type: 'account',
        scope_id: 'usr-1',
        feature_key: 'integrations_api',
        enabled: true,
      },
    },
  });

  assert.equal(resolvedAccountWins.features.integrations_api.enabled, true);
  assert.equal(resolvedAccountWins.features.integrations_api.source, 'account_override');
});

test('4. Product-level paywall locks a feature for regular users, then account unlock grants paid access', () => {
  const lockedOnProduct = resolveEffectivePermissions({
    isSuperAdmin: false,
    productScope: 'review',
    templateCode: 'review_plan_a',
    productOverrides: {
      review_analytics_overview: {
        scope_type: 'product',
        scope_id: 'review',
        feature_key: 'review_analytics_overview',
        enabled: false,
        paywall_label_ar: 'إضافة مدفوعة',
      },
    },
  });

  assert.equal(isFeatureEnabled(lockedOnProduct, 'review_analytics_overview'), false);
  const lockMsg = formatPermissionLockNoticeAr(lockedOnProduct, 'review_analytics_overview');
  assert.ok(lockMsg.includes('إضافة مدفوعة'));

  const unlockedForVipClient = resolveEffectivePermissions({
    isSuperAdmin: false,
    productScope: 'review',
    templateCode: 'review_plan_a',
    productOverrides: {
      review_analytics_overview: {
        scope_type: 'product',
        scope_id: 'review',
        feature_key: 'review_analytics_overview',
        enabled: false,
        paywall_label_ar: 'إضافة مدفوعة',
      },
    },
    accountOverrides: {
      review_analytics_overview: {
        scope_type: 'account',
        scope_id: 'vip-user',
        feature_key: 'review_analytics_overview',
        enabled: true,
      },
    },
  });

  assert.equal(isFeatureEnabled(unlockedForVipClient, 'review_analytics_overview'), true);
});

test('5. Super-Admin retains unconditional access regardless of any OFF overrides', () => {
  const superMap = resolveEffectivePermissions({
    isSuperAdmin: true,
    productScope: 'personal',
    templateCode: 'personal_starter',
    productOverrides: {
      course_21_day: {
        scope_type: 'product',
        scope_id: 'personal',
        feature_key: 'course_21_day',
        enabled: false,
      },
    },
    cardOverrides: {
      integrations_api: {
        scope_type: 'card',
        scope_id: 'card-x',
        feature_key: 'integrations_api',
        enabled: false,
      },
    },
  });

  for (const def of FEATURE_CATALOG) {
    assert.equal(
      superMap.features[def.key].enabled,
      true,
      `Expected super admin feature ${def.key} enabled`
    );
    assert.equal(superMap.features[def.key].source, 'super_admin');
  }
});

test('6. Trader Reseller and Sales Rep under Company templates enforce exact boundaries', () => {
  const traderMap = resolveEffectivePermissions({
    isSuperAdmin: false,
    productScope: 'review',
    accountRole: 'trader_reseller',
  });
  assert.equal(traderMap.templateCode, 'trader_reseller');
  assert.equal(isFeatureEnabled(traderMap, 'review_target_manage'), true);
  assert.equal(isFeatureEnabled(traderMap, 'scan_geo_cities'), true);
  assert.equal(isFeatureEnabled(traderMap, 'report_broken_card'), true);
  assert.equal(isFeatureEnabled(traderMap, 'trader_bulk_inventory'), true);
  assert.equal(isFeatureEnabled(traderMap, 'company_fleet_manage'), false);
  assert.equal(isFeatureEnabled(traderMap, 'integrations_api'), false);

  const repMap = resolveEffectivePermissions({
    isSuperAdmin: false,
    productScope: 'company_fleet',
    accountRole: 'sales_rep',
    parentCompanyId: 'company-abc',
  });
  assert.equal(repMap.templateCode, 'sales_rep_under_company');
  assert.equal(repMap.parentCompanyId, 'company-abc');
  assert.equal(isFeatureEnabled(repMap, 'profile_edit'), true);
  assert.equal(isFeatureEnabled(repMap, 'leads_crm'), true);
  assert.equal(isFeatureEnabled(repMap, 'ocr_card_scanner'), true);
  assert.equal(isFeatureEnabled(repMap, 'report_broken_card'), true);
  assert.equal(isFeatureEnabled(repMap, 'custody_reassign'), false);
  assert.equal(isFeatureEnabled(repMap, 'company_fleet_manage'), false);
  assert.equal(isFeatureEnabled(repMap, 'team_workspace'), false);
});

test('7. Catalog integrity and pure client/test bundleability (no server-only)', () => {
  assert.equal(FEATURE_CATALOG.length, 24);
  assert.equal(isValidFeatureKey('course_21_day'), true);
  assert.equal(isValidFeatureKey('non_existent_key'), false);

  const src = fs.readFileSync(path.resolve('lib/feature-matrix.ts'), 'utf8');
  assert.equal(src.includes('server-only'), false);
});

test('8. Phase D SQL migration & security audit (RLS + REVOKE ALL + 8 templates)', () => {
  const sql = fs.readFileSync(
    path.resolve('supabase/migrations/20261209_kuwi_v2_phase_d_mega_matrix.sql'),
    'utf8'
  );
  for (const tbl of [
    'permission_templates',
    'permission_template_assignments',
    'permission_overrides',
  ]) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS public.${tbl}`));
    assert.ok(sql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY`));
    assert.ok(sql.includes(`REVOKE ALL ON public.${tbl} FROM anon, authenticated`));
    assert.ok(sql.includes(`GRANT ALL PRIVILEGES ON public.${tbl} TO postgres, service_role`));
  }
  assert.ok(sql.includes("'trader_reseller'"));
  assert.ok(sql.includes("'sales_rep_under_company'"));
  assert.ok(sql.includes("'review_plan_premium'"));
});

test('9. Permanent rule + Architecture Flowchart + Database Guide + inline FIX_SUPABASE_PERMISSIONS', () => {
  const rule = fs.readFileSync(path.resolve('.agents/rules/architecture-sync.md'), 'utf8');
  assert.ok(rule.includes('docs/ARCHITECTURE_AND_FLOWCHART.md'));
  assert.ok(rule.includes('docs/DATABASE_SETUP_GUIDE.md'));
  assert.ok(rule.includes('graphify update .'));

  const arch = fs.readFileSync(path.resolve('docs/ARCHITECTURE_AND_FLOWCHART.md'), 'utf8');
  assert.ok(arch.includes('Flow 5: Phase D Permission Mega Matrix'));
  assert.ok(arch.includes('adminSetFeatureOverrideAction'));

  const dbGuide = fs.readFileSync(path.resolve('docs/DATABASE_SETUP_GUIDE.md'), 'utf8');
  assert.ok(dbGuide.includes('20261209_kuwi_v2_phase_d_mega_matrix.sql'));
  assert.ok(dbGuide.includes('FIX_SUPABASE_PERMISSIONS.sql'));
  assert.ok(dbGuide.includes('GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;'));
});

console.log(`\nALL PHASE D TESTS PASSED (${passed}/${passed})`);
