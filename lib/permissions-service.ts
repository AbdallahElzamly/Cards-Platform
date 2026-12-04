import 'server-only';

import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import {
  AccountRoleKind,
  EffectivePermissionMap,
  FeatureKey,
  formatPermissionLockNoticeAr,
  inferProductScopeFromCard,
  PermissionAssignmentRecord,
  PermissionOverrideRecord,
  PermissionTemplateRecord,
  ProductScopeKey,
  resolveEffectivePermissions,
  SYSTEM_PACKAGE_TEMPLATES,
} from '@/lib/feature-matrix';
import {
  AdminPermissionMatrixAccount,
  AdminPermissionMatrixBundle,
  AdminPermissionMatrixCardOption,
  Card,
  CardWithDetails,
} from '@/types/smart-cards';

export function isMissingPhaseDTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    Boolean(err.message && err.message.includes('permission_templates')) ||
    Boolean(err.message && err.message.includes('permission_overrides'))
  );
}

interface MatrixRowsBundle {
  migrationPending: boolean;
  templates: PermissionTemplateRecord[];
  templatesMap: Record<string, PermissionTemplateRecord>;
  assignments: PermissionAssignmentRecord[];
  overrides: PermissionOverrideRecord[];
}

export async function loadPermissionMatrixRows(): Promise<MatrixRowsBundle> {
  const fallbackMap: Record<string, PermissionTemplateRecord> = {};
  for (const tpl of SYSTEM_PACKAGE_TEMPLATES) {
    fallbackMap[tpl.code] = tpl;
  }

  try {
    const [tplRes, assignRes, overRes] = await Promise.all([
      supabaseAdmin
        .from('permission_templates')
        .select('*')
        .order('is_system', { ascending: false })
        .order('created_at', { ascending: true }),
      supabaseAdmin
        .from('permission_template_assignments')
        .select('*')
        .order('updated_at', { ascending: false }),
      supabaseAdmin
        .from('permission_overrides')
        .select('*')
        .order('updated_at', { ascending: false }),
    ]);

    if (
      isMissingPhaseDTable(tplRes.error) ||
      isMissingPhaseDTable(assignRes.error) ||
      isMissingPhaseDTable(overRes.error)
    ) {
      return {
        migrationPending: true,
        templates: SYSTEM_PACKAGE_TEMPLATES,
        templatesMap: fallbackMap,
        assignments: [],
        overrides: [],
      };
    }

    const dbTemplates = (tplRes.data || []) as PermissionTemplateRecord[];
    const templates = dbTemplates.length > 0 ? dbTemplates : SYSTEM_PACKAGE_TEMPLATES;
    const templatesMap: Record<string, PermissionTemplateRecord> = { ...fallbackMap };
    for (const tpl of templates) {
      templatesMap[tpl.code] = tpl;
    }

    return {
      migrationPending: false,
      templates,
      templatesMap,
      assignments: (assignRes.data || []) as PermissionAssignmentRecord[],
      overrides: (overRes.data || []) as PermissionOverrideRecord[],
    };
  } catch {
    return {
      migrationPending: true,
      templates: SYSTEM_PACKAGE_TEMPLATES,
      templatesMap: fallbackMap,
      assignments: [],
      overrides: [],
    };
  }
}

function indexOverridesByScope(
  overrides: PermissionOverrideRecord[],
  scopeType: PermissionOverrideRecord['scope_type']
): Map<string, Partial<Record<FeatureKey, PermissionOverrideRecord>>> {
  const byScope = new Map<string, Partial<Record<FeatureKey, PermissionOverrideRecord>>>();
  for (const item of overrides) {
    if (item.scope_type !== scopeType) continue;
    let bucket = byScope.get(item.scope_id);
    if (!bucket) {
      bucket = {};
      byScope.set(item.scope_id, bucket);
    }
    bucket[item.feature_key] = item;
  }
  return byScope;
}

function resolveCardMatrixEntry(params: {
  card: Pick<Card, 'id' | 'owner_id' | 'product' | 'batch_name' | 'is_free_profile'>;
  planTier?: string | null;
  isSuperAdmin: boolean;
  rows: MatrixRowsBundle;
  companyIdByBatchName: Map<string, string>;
  companyAssignments: Map<string, PermissionAssignmentRecord>;
  accountAssignments: Map<string, PermissionAssignmentRecord>;
  cardAssignments: Map<string, PermissionAssignmentRecord>;
  productOverridesMap: Map<string, Partial<Record<FeatureKey, PermissionOverrideRecord>>>;
  companyOverridesMap: Map<string, Partial<Record<FeatureKey, PermissionOverrideRecord>>>;
  accountOverridesMap: Map<string, Partial<Record<FeatureKey, PermissionOverrideRecord>>>;
  cardOverridesMap: Map<string, Partial<Record<FeatureKey, PermissionOverrideRecord>>>;
}): EffectivePermissionMap {
  const { card, planTier, isSuperAdmin, rows } = params;

  const accountAssign = card.owner_id ? params.accountAssignments.get(card.owner_id) : undefined;
  const cardAssign = params.cardAssignments.get(card.id);
  const directCompanyId =
    card.batch_name && card.batch_name !== 'SELF_INDIVIDUAL'
      ? params.companyIdByBatchName.get(card.batch_name) || null
      : null;

  const resolvedCompanyId =
    cardAssign?.parent_company_id ||
    accountAssign?.parent_company_id ||
    directCompanyId ||
    null;

  const companyAssign = resolvedCompanyId ? params.companyAssignments.get(resolvedCompanyId) : undefined;

  const productScope: ProductScopeKey = inferProductScopeFromCard({
    product: card.product,
    batch_name: card.batch_name,
    is_free_profile: card.is_free_profile,
    company_id: resolvedCompanyId,
  });

  // Highest-specificity assignment: card > account > company
  const activeAssign = cardAssign || accountAssign || companyAssign || null;
  const accountRole: AccountRoleKind =
    cardAssign?.account_role ||
    accountAssign?.account_role ||
    companyAssign?.account_role ||
    (productScope === 'company_fleet' && directCompanyId ? 'company_admin' : 'merchant');

  const templateCode = activeAssign?.template_code || null;

  return resolveEffectivePermissions({
    isSuperAdmin,
    productScope,
    accountRole,
    parentCompanyId: resolvedCompanyId,
    templateCode,
    planTier: planTier || null,
    templatesMap: rows.templatesMap,
    productOverrides: params.productOverridesMap.get(productScope),
    companyOverrides: resolvedCompanyId ? params.companyOverridesMap.get(resolvedCompanyId) : undefined,
    accountOverrides: card.owner_id ? params.accountOverridesMap.get(card.owner_id) : undefined,
    cardOverrides: params.cardOverridesMap.get(card.id),
  });
}

export async function attachPermissionsToCards(params: {
  cards: CardWithDetails[];
  userEmail?: string | null;
  companyIdByBatchName?: Map<string, string>;
}): Promise<CardWithDetails[]> {
  const { cards, userEmail } = params;
  if (cards.length === 0) return cards;

  const isSuper = isSuperAdminEmail(userEmail);
  const rows = await loadPermissionMatrixRows();

  let companyIdByBatchName = params.companyIdByBatchName;
  if (!companyIdByBatchName) {
    companyIdByBatchName = new Map<string, string>();
    const batches = Array.from(
      new Set(cards.map((c) => c.batch_name).filter((b): b is string => Boolean(b && b !== 'SELF_INDIVIDUAL')))
    );
    if (batches.length > 0) {
      const { data: compRows } = await supabaseAdmin
        .from('companies')
        .select('id, batch_name')
        .in('batch_name', batches);
      for (const comp of compRows || []) {
        if (comp.batch_name) companyIdByBatchName.set(comp.batch_name, comp.id);
      }
    }
  }

  const companyAssignments = new Map<string, PermissionAssignmentRecord>();
  const accountAssignments = new Map<string, PermissionAssignmentRecord>();
  const cardAssignments = new Map<string, PermissionAssignmentRecord>();
  for (const a of rows.assignments) {
    if (a.scope_type === 'company') companyAssignments.set(a.scope_id, a);
    else if (a.scope_type === 'account') accountAssignments.set(a.scope_id, a);
    else if (a.scope_type === 'card') cardAssignments.set(a.scope_id, a);
  }

  const productOverridesMap = indexOverridesByScope(rows.overrides, 'product');
  const companyOverridesMap = indexOverridesByScope(rows.overrides, 'company');
  const accountOverridesMap = indexOverridesByScope(rows.overrides, 'account');
  const cardOverridesMap = indexOverridesByScope(rows.overrides, 'card');

  return cards.map((card) => {
    const planTier = card.challengeBundle?.enrollment?.plan_tier === 'plan_premium' ? 'premium' : null;
    const effectivePermissions = resolveCardMatrixEntry({
      card,
      planTier,
      isSuperAdmin: isSuper,
      rows,
      companyIdByBatchName: companyIdByBatchName!,
      companyAssignments,
      accountAssignments,
      cardAssignments,
      productOverridesMap,
      companyOverridesMap,
      accountOverridesMap,
      cardOverridesMap,
    });
    return {
      ...card,
      effectivePermissions,
    };
  });
}

export async function checkCardFeaturePermission(params: {
  userId: string;
  userEmail?: string | null;
  cardId: string;
  featureKey: FeatureKey;
}): Promise<{ allowed: boolean; reasonAr?: string }> {
  if (isSuperAdminEmail(params.userEmail)) {
    return { allowed: true };
  }

  const [{ data: card }, rows] = await Promise.all([
    supabaseAdmin
      .from('cards')
      .select('id, owner_id, product, batch_name, is_free_profile')
      .eq('id', params.cardId)
      .maybeSingle(),
    loadPermissionMatrixRows(),
  ]);

  if (!card) {
    return { allowed: false, reasonAr: 'الكارت غير موجود.' };
  }

  const companyIdByBatchName = new Map<string, string>();
  if (card.batch_name && card.batch_name !== 'SELF_INDIVIDUAL') {
    const { data: comp } = await supabaseAdmin
      .from('companies')
      .select('id, batch_name')
      .eq('batch_name', card.batch_name)
      .maybeSingle();
    if (comp?.batch_name) companyIdByBatchName.set(comp.batch_name, comp.id);
  }

  let planTier: string | null = null;
  if (card.product === 'review') {
    try {
      const { data: enr } = await supabaseAdmin
        .from('challenge_enrollments')
        .select('plan_tier')
        .eq('card_id', card.id)
        .maybeSingle();
      if (enr?.plan_tier === 'plan_premium') planTier = 'premium';
    } catch {
      // Phase C table pending migration
    }
  }

  const companyAssignments = new Map<string, PermissionAssignmentRecord>();
  const accountAssignments = new Map<string, PermissionAssignmentRecord>();
  const cardAssignments = new Map<string, PermissionAssignmentRecord>();
  for (const a of rows.assignments) {
    if (a.scope_type === 'company') companyAssignments.set(a.scope_id, a);
    else if (a.scope_type === 'account') accountAssignments.set(a.scope_id, a);
    else if (a.scope_type === 'card') cardAssignments.set(a.scope_id, a);
  }

  const effective = resolveCardMatrixEntry({
    card: card as Pick<Card, 'id' | 'owner_id' | 'product' | 'batch_name' | 'is_free_profile'>,
    planTier,
    isSuperAdmin: false,
    rows,
    companyIdByBatchName,
    companyAssignments,
    accountAssignments,
    cardAssignments,
    productOverridesMap: indexOverridesByScope(rows.overrides, 'product'),
    companyOverridesMap: indexOverridesByScope(rows.overrides, 'company'),
    accountOverridesMap: indexOverridesByScope(rows.overrides, 'account'),
    cardOverridesMap: indexOverridesByScope(rows.overrides, 'card'),
  });

  const entry = effective.features[params.featureKey];
  if (entry && !entry.enabled) {
    return {
      allowed: false,
      reasonAr: formatPermissionLockNoticeAr(effective, params.featureKey),
    };
  }

  return { allowed: true };
}

export async function checkAccountLevelFeaturePermission(params: {
  userId: string;
  userEmail?: string | null;
  featureKey: FeatureKey;
  cardId?: string | null;
}): Promise<{ allowed: boolean; reasonAr?: string }> {
  if (isSuperAdminEmail(params.userEmail)) {
    return { allowed: true };
  }

  if (params.cardId) {
    return checkCardFeaturePermission({
      userId: params.userId,
      userEmail: params.userEmail,
      cardId: params.cardId,
      featureKey: params.featureKey,
    });
  }

  const [{ data: firstCard }, rows] = await Promise.all([
    supabaseAdmin
      .from('cards')
      .select('id, owner_id, product, batch_name, is_free_profile')
      .eq('owner_id', params.userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    loadPermissionMatrixRows(),
  ]);

  if (firstCard) {
    return checkCardFeaturePermission({
      userId: params.userId,
      userEmail: params.userEmail,
      cardId: firstCard.id,
      featureKey: params.featureKey,
    });
  }

  const accountAssign = rows.assignments.find(
    (a) => a.scope_type === 'account' && a.scope_id === params.userId
  );
  const companyId = accountAssign?.parent_company_id || null;
  const companyAssign = companyId
    ? rows.assignments.find((a) => a.scope_type === 'company' && a.scope_id === companyId)
    : undefined;
  const effective = resolveEffectivePermissions({
    isSuperAdmin: false,
    productScope: 'business',
    accountRole: accountAssign?.account_role || companyAssign?.account_role || 'merchant',
    parentCompanyId: companyId,
    templateCode: accountAssign?.template_code || companyAssign?.template_code || null,
    templatesMap: rows.templatesMap,
    productOverrides: indexOverridesByScope(rows.overrides, 'product').get('business'),
    companyOverrides: companyId
      ? indexOverridesByScope(rows.overrides, 'company').get(companyId)
      : undefined,
    accountOverrides: indexOverridesByScope(rows.overrides, 'account').get(params.userId),
  });

  const entry = effective.features[params.featureKey];
  if (entry && !entry.enabled) {
    return {
      allowed: false,
      reasonAr: formatPermissionLockNoticeAr(effective, params.featureKey),
    };
  }

  return { allowed: true };
}

export async function loadAdminPermissionMatrixBundle(): Promise<AdminPermissionMatrixBundle> {
  const [rows, companiesRes, cardsRes, bcsRes] = await Promise.all([
    loadPermissionMatrixRows(),
    supabaseAdmin
      .from('companies')
      .select('id, name, slug, batch_name')
      .order('created_at', { ascending: false })
      .limit(200),
    supabaseAdmin
      .from('cards')
      .select('id, code, product, batch_name, owner_id')
      .order('created_at', { ascending: false })
      .limit(300),
    supabaseAdmin
      .from('business_cards')
      .select('card_id, full_name, company')
      .limit(400),
  ]);

  const emailByUserId = new Map<string, string>();
  try {
    const usersRes = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 250 });
    for (const u of usersRes.data?.users || []) {
      if (u.id && u.email) emailByUserId.set(u.id, u.email);
    }
  } catch {
    // Non-fatal fallback
  }

  const bcMap = new Map<string, { full_name?: string | null; company?: string | null }>();
  for (const bc of bcsRes.data || []) {
    bcMap.set(bc.card_id, bc);
  }

  const accountAssignMap = new Map<string, PermissionAssignmentRecord>();
  for (const a of rows.assignments) {
    if (a.scope_type === 'account') accountAssignMap.set(a.scope_id, a);
  }

  const cardsCountByOwner = new Map<string, number>();
  for (const c of cardsRes.data || []) {
    if (c.owner_id) {
      cardsCountByOwner.set(c.owner_id, (cardsCountByOwner.get(c.owner_id) || 0) + 1);
    }
  }

  const allUserIds = new Set<string>();
  for (const uid of emailByUserId.keys()) allUserIds.add(uid);
  for (const uid of cardsCountByOwner.keys()) allUserIds.add(uid);
  for (const a of rows.assignments) {
    if (a.scope_type === 'account') allUserIds.add(a.scope_id);
  }

  const accounts: AdminPermissionMatrixAccount[] = Array.from(allUserIds)
    .map((userId) => {
      const assign = accountAssignMap.get(userId);
      return {
        userId,
        email: emailByUserId.get(userId) || `${userId.slice(0, 8)}...`,
        cardsCount: cardsCountByOwner.get(userId) || 0,
        role: assign?.account_role || 'merchant',
        templateCode: assign?.template_code || null,
        parentCompanyId: assign?.parent_company_id || null,
      };
    })
    .sort((a, b) => b.cardsCount - a.cardsCount || a.email.localeCompare(b.email));

  const cards: AdminPermissionMatrixCardOption[] = (cardsRes.data || []).map((c) => {
    const bc = bcMap.get(c.id);
    const displayName = bc?.full_name || bc?.company || c.code;
    return {
      id: c.id,
      code: c.code,
      product: c.product,
      batchName: c.batch_name,
      ownerId: c.owner_id,
      ownerEmail: c.owner_id ? emailByUserId.get(c.owner_id) || null : null,
      displayName,
    };
  });

  return {
    migrationPending: rows.migrationPending,
    templates: rows.templates,
    assignments: rows.assignments,
    overrides: rows.overrides,
    accounts,
    companies: (companiesRes.data || []) as Array<{
      id: string;
      name: string;
      slug: string;
      batch_name: string;
    }>,
    cards,
  };
}
