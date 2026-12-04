'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ACCOUNT_ROLE_LABELS,
  AccountRoleKind,
  FEATURE_CATALOG,
  FeatureDefinition,
  FeatureKey,
  PermissionOverrideRecord,
  PermissionScopeType,
  PermissionTemplateRecord,
  PRODUCT_SCOPE_LABELS,
  ProductScopeKey,
} from '@/lib/feature-matrix';
import {
  adminAssignPermissionTemplateAction,
  adminSetFeatureOverrideAction,
  adminUpsertPermissionTemplateAction,
} from '@/app/actions/permissions';
import { AdminPermissionMatrixBundle } from '@/types/smart-cards';

interface AdminPermissionMatrixPanelProps {
  bundle?: AdminPermissionMatrixBundle;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

const EMPTY_MATRIX_BUNDLE: AdminPermissionMatrixBundle = {
  migrationPending: false,
  templates: [],
  assignments: [],
  overrides: [],
  accounts: [],
  companies: [],
  cards: [],
};

type MatrixTab = 'product' | 'templates' | 'account' | 'company' | 'card';

const CATEGORY_LABELS: Record<FeatureDefinition['category'], string> = {
  core: 'أساسيات الكارت والأمان',
  analytics: 'التحليلات وتتبع المدن',
  leads: 'الزوار وجمع الليدز والـ CRM',
  reviews: 'تقييمات جوجل والمنصات',
  challenge: 'كورس وتحدي الـ 21 يوم',
  company: 'إدارة الشركات وأسطول المناديب',
  monetization: 'أدوات متقدمة وميزات مدفوعة (Add-ons)',
};

export default function AdminPermissionMatrixPanel({
  bundle: rawBundle,
  onNotify,
}: AdminPermissionMatrixPanelProps) {
  const bundle = rawBundle || EMPTY_MATRIX_BUNDLE;
  const router = useRouter();
  const [subTab, setSubTab] = useState<MatrixTab>('product');
  const [isPending, startTransition] = useTransition();

  // Scope selectors
  const [selectedProduct, setSelectedProduct] = useState<ProductScopeKey>('review');
  const [accountSearch, setAccountSearch] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    bundle.accounts[0]?.userId || ''
  );
  const [manualAccountId, setManualAccountId] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(
    bundle.companies[0]?.id || ''
  );
  const [cardSearch, setCardSearch] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string>(
    bundle.cards[0]?.id || ''
  );

  // Assignment drafts
  const [roleDraft, setRoleDraft] = useState<AccountRoleKind>('merchant');
  const [parentCompanyDraft, setParentCompanyDraft] = useState<string>('');
  const [templateCodeDraft, setTemplateCodeDraft] = useState<string>('business_pro');
  const [paywallLabelDraft, setPaywallLabelDraft] = useState<string>('');

  // Template editor state
  const [selectedTemplateCode, setSelectedTemplateCode] = useState<string>(
    bundle.templates[0]?.code || 'review_plan_premium'
  );
  const [editingTplCode, setEditingTplCode] = useState<string>('');
  const [editingTplNameAr, setEditingTplNameAr] = useState<string>('');
  const [editingTplDescAr, setEditingTplDescAr] = useState<string>('');
  const [editingTplScope, setEditingTplScope] = useState<'all' | ProductScopeKey>('all');
  const [editingTplRole, setEditingTplRole] = useState<AccountRoleKind>('merchant');
  const [editingTplFeatures, setEditingTplFeatures] = useState<Partial<Record<FeatureKey, boolean>>>({});

  const overrideIndex = useMemo(() => {
    const map = new Map<string, PermissionOverrideRecord>();
    for (const o of bundle.overrides) {
      map.set(`${o.scope_type}:${o.scope_id}:${o.feature_key}`, o);
    }
    return map;
  }, [bundle.overrides]);

  const assignmentIndex = useMemo(() => {
    const map = new Map<string, (typeof bundle.assignments)[number]>();
    for (const a of bundle.assignments) {
      map.set(`${a.scope_type}:${a.scope_id}`, a);
    }
    return map;
  }, [bundle.assignments]);

  const groupedFeatures = useMemo(() => {
    const groups = new Map<FeatureDefinition['category'], FeatureDefinition[]>();
    for (const f of FEATURE_CATALOG) {
      const list = groups.get(f.category) || [];
      list.push(f);
      groups.set(f.category, list);
    }
    return Array.from(groups.entries());
  }, []);

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return bundle.accounts.slice(0, 60);
    return bundle.accounts
      .filter(
        (a) =>
          a.email.toLowerCase().includes(q) ||
          a.userId.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [accountSearch, bundle.accounts]);

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    if (!q) return bundle.cards.slice(0, 60);
    return bundle.cards
      .filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          c.displayName.toLowerCase().includes(q) ||
          (c.ownerEmail || '').toLowerCase().includes(q) ||
          (c.batchName || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [cardSearch, bundle.cards]);

  const activeAccountId = manualAccountId.trim() || selectedAccountId;
  const activeAccountSummary = bundle.accounts.find((a) => a.userId === activeAccountId);
  const activeAccountAssign = activeAccountId
    ? assignmentIndex.get(`account:${activeAccountId}`)
    : undefined;

  const activeCompanyAssign = selectedCompanyId
    ? assignmentIndex.get(`company:${selectedCompanyId}`)
    : undefined;

  const activeCardAssign = selectedCardId
    ? assignmentIndex.get(`card:${selectedCardId}`)
    : undefined;

  const loadTemplateIntoEditor = (tpl: PermissionTemplateRecord) => {
    setSelectedTemplateCode(tpl.code);
    setEditingTplCode(tpl.code);
    setEditingTplNameAr(tpl.name_ar);
    setEditingTplDescAr(tpl.description_ar || '');
    setEditingTplScope(tpl.product_scope);
    setEditingTplRole(tpl.account_role);
    setEditingTplFeatures({ ...(tpl.features_json || {}) });
  };

  const handleSelectAccount = (userId: string) => {
    setSelectedAccountId(userId);
    setManualAccountId('');
    const existing = assignmentIndex.get(`account:${userId}`);
    if (existing) {
      setRoleDraft(existing.account_role);
      setParentCompanyDraft(existing.parent_company_id || '');
      setTemplateCodeDraft(existing.template_code);
    } else {
      setRoleDraft('merchant');
      setParentCompanyDraft('');
      setTemplateCodeDraft('business_pro');
    }
  };

  const handleSetOverride = (
    scopeType: PermissionScopeType,
    scopeId: string,
    featureKey: FeatureKey,
    enabled: boolean | null
  ) => {
    if (!scopeId) {
      onNotify('error', 'اختر الهدف أولاً قبل تعديل الصلاحية.');
      return;
    }
    startTransition(async () => {
      const res = await adminSetFeatureOverrideAction({
        scopeType,
        scopeId,
        featureKey,
        enabled,
        paywallLabelAr: paywallLabelDraft.trim() || null,
      });
      if (!res.success) {
        onNotify('error', res.error || 'تعذر حفظ الصلاحية.');
      } else {
        onNotify(
          'success',
          enabled === null
            ? 'تمت إعادة الصلاحية للوضع الافتراضي / الوراثة.'
            : enabled
              ? 'تم فتح الميزة بنجاح.'
              : 'تم قفل الميزة بنجاح (مقفولة عن هذا النطاق).'
        );
        router.refresh();
      }
    });
  };

  const handleAssignTemplate = (
    scopeType: 'company' | 'account' | 'card',
    scopeId: string,
    templateCode: string,
    accountRole: AccountRoleKind,
    parentCompanyId?: string | null
  ) => {
    if (!scopeId || !templateCode) {
      onNotify('error', 'حدد الهدف والقالب المطلوب أولاً.');
      return;
    }
    startTransition(async () => {
      const res = await adminAssignPermissionTemplateAction({
        scopeType,
        scopeId,
        templateCode,
        accountRole,
        parentCompanyId: parentCompanyId || null,
      });
      if (!res.success) {
        onNotify('error', res.error || 'تعذر ربط القالب.');
      } else {
        onNotify('success', 'تم ربط الباقة والدور بنجاح وتحديث الصلاحيات.');
        router.refresh();
      }
    });
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await adminUpsertPermissionTemplateAction({
        code: editingTplCode,
        nameAr: editingTplNameAr,
        descriptionAr: editingTplDescAr,
        productScope: editingTplScope,
        accountRole: editingTplRole,
        features: editingTplFeatures,
      });
      if (!res.success) {
        onNotify('error', res.error || 'تعذر حفظ القالب.');
      } else {
        onNotify('success', `تم حفظ قالب (${editingTplCode}) في الميجا ماتريكس.`);
        router.refresh();
      }
    });
  };

  const renderOverrideMatrixGrid = (
    scopeType: PermissionScopeType,
    scopeId: string,
    hintTitle: string
  ) => (
    <div className="flex flex-col gap-5 text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B0B0F] border border-white/10 rounded-2xl p-4">
        <div>
          <h3 className="text-sm font-black text-white">{hintTitle}</h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            مفعّل = مفتوح إجبارياً · مقفول = مقفول (حتى لو مفتوح في الباقة) · وراثة = يتبع الطبقة الأعلى.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={paywallLabelDraft}
            onChange={(e) => setPaywallLabelDraft(e.target.value)}
            placeholder="نص شارة الترقية الاختياري (مثلاً: باقة Pro)"
            className="min-h-[42px] px-3 py-1.5 kuwi-input text-xs w-64"
          />
        </div>
      </div>

      {groupedFeatures.map(([category, defs]) => (
        <div key={category} className="kuwi-admin-surface rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-[#0B0B0F] border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-black text-white">
              {CATEGORY_LABELS[category]}
            </span>
            <span className="text-[11px] font-semibold text-[#C8FF2E]">
              {defs.length} أداة
            </span>
          </div>
          <div className="divide-y divide-white/10">
            {defs.map((def) => {
              const currentOverride = overrideIndex.get(`${scopeType}:${scopeId}:${def.key}`);
              const state: 'on' | 'off' | 'inherit' = currentOverride
                ? currentOverride.enabled
                  ? 'on'
                  : 'off'
                : 'inherit';

              return (
                <div
                  key={def.key}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{def.labelAr}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#0B0B0F] border border-white/10 text-[#9A9AB0]" dir="ltr">
                        {def.key}
                      </span>
                      {def.isPaidAddonReady && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#7C3AED]/20 text-[#C4B5FD] border border-[#7C3AED]/40">
                          {def.paidBadgeAr || 'ميزة مدفوعة مستقبلاً'}
                        </span>
                      )}
                      {state === 'off' && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/35">
                          مقفول هنا
                        </span>
                      )}
                      {state === 'on' && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                          مفتوح إجبارياً
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#C8C8D6] mt-1 leading-relaxed">{def.descriptionAr}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSetOverride(scopeType, scopeId, def.key, true)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        state === 'on'
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                          : 'bg-[#1B1B26] text-[#C8C8D6] border-white/10 hover:bg-emerald-500/20 hover:text-emerald-200'
                      }`}
                    >
                      مفعّل
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSetOverride(scopeType, scopeId, def.key, false)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        state === 'off'
                          ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                          : 'bg-[#1B1B26] text-[#C8C8D6] border-white/10 hover:bg-rose-500/20 hover:text-rose-200'
                      }`}
                    >
                      مقفول
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSetOverride(scopeType, scopeId, def.key, null)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        state === 'inherit'
                          ? 'bg-[#7C3AED] text-white border-[#C8FF2E]/50 shadow-sm'
                          : 'bg-[#1B1B26] text-[#9A9AB0] border-white/10 hover:text-white'
                      }`}
                    >
                      افتراضي / وراثة
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-5 text-white" dir="rtl">
      {/* Header & Precedence Legend */}
      <div className="kuwi-admin-surface rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full bg-[#C8FF2E] text-[#0B0B0F] text-xs font-black">
                MEGA MATRIX — تحكم المؤسس الكامل
              </span>
              <span className="px-3 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C4B5FD] text-xs font-bold">
                جاهز للتسعير والـ Paid Add-ons بدون كود
              </span>
            </div>
            <h2 className="text-xl font-black text-white">
              مصفوفة الصلاحيات والمنتجات والتجار والمناديب
            </h2>
            <p className="text-xs text-[#C8C8D6] mt-1 leading-relaxed">
              اقفل أو افتح أي أداة على مستوى المنتج بالكامل، أو باقة، أو شركة، أو حساب عميل/تاجر/مندوب، أو كارت محدد. أنت كـ Super Admin تملك صلاحية كاملة دائماً.
            </p>
          </div>
          <div className="text-xs font-semibold text-[#9A9AB0] bg-[#0B0B0F] border border-white/10 rounded-2xl px-4 py-3">
            ترتيب الأولوية:
            <div className="mt-1 font-bold text-[#C8FF2E]" dir="rtl">
              المشرف العام &gt; الكارت &gt; الحساب &gt; الشركة &gt; المنتج &gt; القالب &gt; الافتراضي
            </div>
          </div>
        </div>

        {bundle.migrationPending && (
          <div className="mt-4 rounded-2xl border border-amber-400/35 bg-amber-500/15 p-4 text-xs text-amber-200 leading-relaxed">
            <strong className="font-black text-amber-100">تنبيه قاعدة البيانات (Phase D):</strong> الجداول الخاصة بالميجا ماتريكس لم تُنشأ بعد في Supabase. يمكنك معاينة الكتالوج والقوالب الافتراضية الآن، وللحفظ الفعلي شغّل الملف{' '}
            <code className="font-mono bg-[#0B0B0F] text-[#C8FF2E] px-1.5 py-0.5 rounded border border-white/15" dir="ltr">
              supabase/migrations/20261209_kuwi_v2_phase_d_mega_matrix.sql
            </code>{' '}
            داخل SQL Editor.
          </div>
        )}

        {/* Sub-Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              { id: 'product', label: `حسب المنتج (${Object.keys(PRODUCT_SCOPE_LABELS).length})` },
              { id: 'templates', label: `قوالب الباقات (${bundle.templates.length})` },
              { id: 'account', label: `العملاء والتجار والمناديب (${bundle.accounts.length})` },
              { id: 'company', label: `الشركات والأسطول (${bundle.companies.length})` },
              { id: 'card', label: `كارت محدد (${bundle.cards.length})` },
            ] as Array<{ id: MatrixTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#7C3AED] text-white border-[#C8FF2E]/50 shadow-sm'
                  : 'bg-[#1B1B26] text-[#C8C8D6] border-white/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Product Tab */}
      {subTab === 'product' && (
        <div className="flex flex-col gap-4">
          <div className="kuwi-admin-surface rounded-2xl p-4 flex flex-wrap gap-2">
            {(Object.keys(PRODUCT_SCOPE_LABELS) as ProductScopeKey[]).map((pk) => (
              <button
                key={pk}
                type="button"
                onClick={() => setSelectedProduct(pk)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  selectedProduct === pk
                    ? 'bg-[#C8FF2E] text-[#0B0B0F] border-[#C8FF2E]'
                    : 'bg-[#1B1B26] text-[#C8C8D6] border-white/10 hover:text-white'
                }`}
              >
                {PRODUCT_SCOPE_LABELS[pk].labelAr}
              </button>
            ))}
          </div>
          {renderOverrideMatrixGrid(
            'product',
            selectedProduct,
            `إعدادات الميزات على مستوى منتج: ${PRODUCT_SCOPE_LABELS[selectedProduct].labelAr}`
          )}
        </div>
      )}

      {/* 2. Package Templates Tab */}
      {subTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 kuwi-admin-surface rounded-3xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">القوالب المتاحة</h3>
              <button
                type="button"
                onClick={() => {
                  setEditingTplCode('custom_paid_addon');
                  setEditingTplNameAr('باقة مدفوعة مخصصة');
                  setEditingTplDescAr('باقة مخصصة بفلوس إضافية');
                  setEditingTplScope('all');
                  setEditingTplRole('merchant');
                  setEditingTplFeatures({});
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl kuwi-cta-lime text-xs font-black cursor-pointer"
              >
                + قالب جديد
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {bundle.templates.map((tpl) => (
                <button
                  key={tpl.code}
                  type="button"
                  onClick={() => loadTemplateIntoEditor(tpl)}
                  className={`text-right p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    selectedTemplateCode === tpl.code
                      ? 'border-[#C8FF2E]/50 bg-[#7C3AED]/25'
                      : 'border-white/10 bg-[#0B0B0F] hover:bg-[#1B1B26]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-white">{tpl.name_ar}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1B1B26] border border-white/10 text-[#C8FF2E]" dir="ltr">
                      {tpl.code}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#C8C8D6]">
                    <span className="px-2 py-0.5 rounded-full bg-[#13131A] border border-white/10">
                      الدور: {ACCOUNT_ROLE_LABELS[tpl.account_role]?.labelAr || tpl.account_role}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#13131A] border border-white/10">
                      النطاق: {tpl.product_scope === 'all' ? 'كل المنتجات' : PRODUCT_SCOPE_LABELS[tpl.product_scope]?.shortAr}
                    </span>
                  </div>
                  {tpl.description_ar && (
                    <p className="text-xs text-[#9A9AB0] mt-1.5 leading-relaxed">{tpl.description_ar}</p>
                  )}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSaveTemplate}
            className="lg:col-span-7 kuwi-admin-surface rounded-3xl p-5 flex flex-col gap-4"
          >
            <h3 className="text-base font-black text-white">
              {editingTplCode ? `تعديل / إنشاء قالب: ${editingTplCode}` : 'اختر قالباً من القائمة للتعديل أو أنشئ قالباً جديداً'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">كود القالب (إنجليزي)</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={editingTplCode}
                  onChange={(e) => setEditingTplCode(e.target.value)}
                  placeholder="trader_reseller"
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs font-mono text-left"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">اسم القالب بالعربي</label>
                <input
                  type="text"
                  required
                  value={editingTplNameAr}
                  onChange={(e) => setEditingTplNameAr(e.target.value)}
                  placeholder="حساب تاجر معتمد"
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">الدور المرتبط</label>
                <select
                  value={editingTplRole}
                  onChange={(e) => setEditingTplRole(e.target.value as AccountRoleKind)}
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs"
                >
                  {(Object.keys(ACCOUNT_ROLE_LABELS) as AccountRoleKind[]).map((r) => (
                    <option key={r} value={r}>
                      {ACCOUNT_ROLE_LABELS[r].labelAr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">المنتج</label>
                <select
                  value={editingTplScope}
                  onChange={(e) => setEditingTplScope(e.target.value as 'all' | ProductScopeKey)}
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs"
                >
                  <option value="all">كل المنتجات</option>
                  {(Object.keys(PRODUCT_SCOPE_LABELS) as ProductScopeKey[]).map((pk) => (
                    <option key={pk} value={pk}>
                      {PRODUCT_SCOPE_LABELS[pk].labelAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">وصف مختصر</label>
              <input
                type="text"
                value={editingTplDescAr}
                onChange={(e) => setEditingTplDescAr(e.target.value)}
                placeholder="وصف الباقة وما تشمله..."
                className="w-full min-h-[44px] px-3 kuwi-input text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto p-1">
              {FEATURE_CATALOG.map((def) => {
                const checked = Boolean(editingTplFeatures[def.key]);
                return (
                  <label
                    key={def.key}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition ${
                      checked
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-[#0B0B0F] border-white/10 text-[#C8C8D6]'
                    }`}
                  >
                    <span className="text-xs font-bold">{def.labelAr}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setEditingTplFeatures((prev) => ({
                          ...prev,
                          [def.key]: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#C8FF2E]"
                    />
                  </label>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={isPending || !editingTplCode.trim()}
              className="min-h-[48px] px-6 py-3 kuwi-cta-lime rounded-2xl text-sm font-black cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'جاري الحفظ...' : 'حفظ قالب الباقة'}
            </button>
          </form>
        </div>
      )}

      {/* 3. Account / Traders / Sales Reps Tab */}
      {subTab === 'account' && (
        <div className="flex flex-col gap-5">
          <div className="kuwi-admin-surface rounded-3xl p-5 flex flex-col gap-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-5">
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                  ابحث واختر حساب العميل / التاجر / المندوب
                </label>
                <input
                  type="text"
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  placeholder="بحث بالإيميل أو UUID..."
                  className="w-full min-h-[44px] px-3 mb-2 kuwi-input text-xs"
                />
                <select
                  value={selectedAccountId}
                  onChange={(e) => handleSelectAccount(e.target.value)}
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs"
                >
                  {filteredAccounts.length === 0 && <option value="">لا توجد حسابات</option>}
                  {filteredAccounts.map((acc) => (
                    <option key={acc.userId} value={acc.userId}>
                      {acc.email} — ({ACCOUNT_ROLE_LABELS[acc.role]?.labelAr}) · {acc.cardsCount} كارت
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">دور الحساب</label>
                <select
                  value={roleDraft}
                  onChange={(e) => {
                    const nextRole = e.target.value as AccountRoleKind;
                    setRoleDraft(nextRole);
                    if (nextRole === 'trader_reseller') setTemplateCodeDraft('trader_reseller');
                    else if (nextRole === 'sales_rep') setTemplateCodeDraft('sales_rep_under_company');
                  }}
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs font-bold"
                >
                  {(Object.keys(ACCOUNT_ROLE_LABELS) as AccountRoleKind[]).map((r) => (
                    <option key={r} value={r}>
                      {ACCOUNT_ROLE_LABELS[r].labelAr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-4">
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">قالب الباقة المربوط بالحساب</label>
                <select
                  value={templateCodeDraft}
                  onChange={(e) => setTemplateCodeDraft(e.target.value)}
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs"
                >
                  {bundle.templates.map((tpl) => (
                    <option key={tpl.code} value={tpl.code}>
                      {tpl.name_ar} ({tpl.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-5">
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                  ربط بشركة أم (مهم لمندوب المبيعات تحت شركة)
                </label>
                <select
                  value={parentCompanyDraft}
                  onChange={(e) => setParentCompanyDraft(e.target.value)}
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs"
                >
                  <option value="">بدون شركة أم (حساب مستقل / تاجر)</option>
                  {bundle.companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.batch_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-4">
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                  أو أدخل User UUID يدوياً (اختياري)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={manualAccountId}
                  onChange={(e) => setManualAccountId(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="w-full min-h-[44px] px-3 kuwi-input text-xs font-mono text-left"
                />
              </div>

              <div className="lg:col-span-3">
                <button
                  type="button"
                  disabled={isPending || !activeAccountId}
                  onClick={() =>
                    handleAssignTemplate(
                      'account',
                      activeAccountId,
                      templateCodeDraft,
                      roleDraft,
                      parentCompanyDraft || null
                    )
                  }
                  className="w-full min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  حفظ دور وباقة الحساب
                </button>
              </div>
            </div>

            {activeAccountAssign && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-2.5 text-xs text-emerald-200">
                المربوط حالياً لهذا الحساب: <strong>{activeAccountAssign.template_code}</strong> · الدور:{' '}
                <strong>{ACCOUNT_ROLE_LABELS[activeAccountAssign.account_role]?.labelAr}</strong>
              </div>
            )}
          </div>

          {activeAccountId &&
            renderOverrideMatrixGrid(
              'account',
              activeAccountId,
              `استثناءات الميزات لهذا الحساب (${activeAccountSummary?.email || activeAccountId})`
            )}
        </div>
      )}

      {/* 4. Company Tab */}
      {subTab === 'company' && (
        <div className="flex flex-col gap-5">
          <div className="kuwi-admin-surface rounded-3xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-5">
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">اختر الشركة</label>
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full min-h-[44px] px-3 kuwi-input text-xs font-bold"
              >
                {bundle.companies.length === 0 && <option value="">لا توجد شركات مسجلة</option>}
                {bundle.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.batch_name})
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-4">
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">قالب باقة الشركة</label>
              <select
                value={templateCodeDraft}
                onChange={(e) => setTemplateCodeDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 kuwi-input text-xs"
              >
                {bundle.templates.map((tpl) => (
                  <option key={tpl.code} value={tpl.code}>
                    {tpl.name_ar} ({tpl.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-3">
              <button
                type="button"
                disabled={isPending || !selectedCompanyId}
                onClick={() =>
                  handleAssignTemplate(
                    'company',
                    selectedCompanyId,
                    templateCodeDraft,
                    'company_admin',
                    selectedCompanyId
                  )
                }
                className="w-full min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
              >
                حفظ باقة الشركة
              </button>
            </div>
            {activeCompanyAssign && (
              <div className="lg:col-span-12 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/35 px-4 py-2 text-xs text-[#C4B5FD]">
                الباقة الحالية للشركة: <strong className="text-white">{activeCompanyAssign.template_code}</strong> (تورّث لكل كروت ومناديب الشركة ما لم يوجد استثناء خاص).
              </div>
            )}
          </div>

          {selectedCompanyId &&
            renderOverrideMatrixGrid(
              'company',
              selectedCompanyId,
              'صلاحيات واستثناءات الشركة (تسري على أسطول الشركة ومناديبها)'
            )}
        </div>
      )}

      {/* 5. Specific Card Tab */}
      {subTab === 'card' && (
        <div className="flex flex-col gap-5">
          <div className="kuwi-admin-surface rounded-3xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-5">
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">ابحث عن الكارت بالكود أو الاسم أو الإيميل</label>
              <input
                type="text"
                value={cardSearch}
                onChange={(e) => setCardSearch(e.target.value)}
                placeholder="KUWI-XXXX أو الاسم..."
                className="w-full min-h-[44px] px-3 mb-2 kuwi-input text-xs"
              />
              <select
                value={selectedCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
                className="w-full min-h-[44px] px-3 kuwi-input text-xs"
              >
                {filteredCards.length === 0 && <option value="">لا توجد كروت مطابقة</option>}
                {filteredCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.displayName} ({c.product}) {c.ownerEmail ? `· ${c.ownerEmail}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-4">
              <label className="block text-xs font-bold text-[#C8C8D6] mb-1">قالب خاص لهذا الكارت</label>
              <select
                value={templateCodeDraft}
                onChange={(e) => setTemplateCodeDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 kuwi-input text-xs"
              >
                {bundle.templates.map((tpl) => (
                  <option key={tpl.code} value={tpl.code}>
                    {tpl.name_ar} ({tpl.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-3">
              <button
                type="button"
                disabled={isPending || !selectedCardId}
                onClick={() =>
                  handleAssignTemplate('card', selectedCardId, templateCodeDraft, 'merchant', null)
                }
                className="w-full min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
              >
                ربط القالب بالكارت
              </button>
            </div>
            {activeCardAssign && (
              <div className="lg:col-span-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-2 text-xs text-emerald-200">
                قالب الكارت المخصص: <strong className="text-white">{activeCardAssign.template_code}</strong>
              </div>
            )}
          </div>

          {selectedCardId &&
            renderOverrideMatrixGrid(
              'card',
              selectedCardId,
              'استثناءات الكارت المحدد (أعلى أولوية لكل عميل/كارت)'
            )}
        </div>
      )}
    </div>
  );
}
