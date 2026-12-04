'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import {
  AccountRoleKind,
  FeatureKey,
  isValidFeatureKey,
  PermissionScopeType,
  ProductScopeKey,
} from '@/lib/feature-matrix';
import {
  isMissingPhaseDTable,
  loadAdminPermissionMatrixBundle,
} from '@/lib/permissions-service';
import { AdminPermissionMatrixBundle } from '@/types/smart-cards';

async function requireSuperAdminUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isSuperAdminEmail(user.email)) {
    return null;
  }
  return user;
}

export async function getAdminPermissionMatrixDataAction(): Promise<{
  success: boolean;
  error?: string;
  bundle?: AdminPermissionMatrixBundle;
}> {
  const user = await requireSuperAdminUser();
  if (!user) {
    return {
      success: false,
      error: 'غير مصرح بالدخول — الميجا ماتريكس متاحة للمؤسس / المشرف العام فقط.',
    };
  }

  try {
    const bundle = await loadAdminPermissionMatrixBundle();
    return { success: true, bundle };
  } catch (err) {
    console.error('getAdminPermissionMatrixDataAction error:', err);
    return { success: false, error: 'تعذر تحميل بيانات الميجا ماتريكس.' };
  }
}

export async function adminSetFeatureOverrideAction(payload: {
  scopeType: PermissionScopeType;
  scopeId: string;
  featureKey: FeatureKey;
  enabled: boolean | null;
  paywallLabelAr?: string | null;
  note?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const user = await requireSuperAdminUser();
  if (!user) {
    return { success: false, error: 'غير مصرح بالدخول — صلاحية المشرف العام فقط.' };
  }

  const validScopes = new Set<PermissionScopeType>(['product', 'company', 'account', 'card']);
  if (!validScopes.has(payload.scopeType)) {
    return { success: false, error: 'نطاق الصلاحية غير صالح.' };
  }

  const cleanScopeId = (payload.scopeId || '').trim();
  if (!cleanScopeId) {
    return { success: false, error: 'معرّف النطاق مطلوب.' };
  }

  if (!isValidFeatureKey(payload.featureKey)) {
    return { success: false, error: 'مفتاح الميزة غير معروف.' };
  }

  try {
    if (payload.enabled === null) {
      const { error } = await supabaseAdmin
        .from('permission_overrides')
        .delete()
        .eq('scope_type', payload.scopeType)
        .eq('scope_id', cleanScopeId)
        .eq('feature_key', payload.featureKey);

      if (error) {
        if (isMissingPhaseDTable(error)) {
          return {
            success: false,
            error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase D - 20261209_kuwi_v2_phase_d_mega_matrix.sql) أولاً.',
          };
        }
        return { success: false, error: `تعذر حذف الاستثناء: ${error.message}` };
      }
    } else {
      const { error } = await supabaseAdmin.from('permission_overrides').upsert(
        {
          scope_type: payload.scopeType,
          scope_id: cleanScopeId,
          feature_key: payload.featureKey,
          enabled: Boolean(payload.enabled),
          paywall_label_ar: payload.paywallLabelAr?.trim().slice(0, 80) || null,
          note: payload.note?.trim().slice(0, 240) || null,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'scope_type,scope_id,feature_key' }
      );

      if (error) {
        if (isMissingPhaseDTable(error)) {
          return {
            success: false,
            error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase D - 20261209_kuwi_v2_phase_d_mega_matrix.sql) أولاً.',
          };
        }
        return { success: false, error: `تعذر حفظ الصلاحية: ${error.message}` };
      }
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/course');
    return { success: true };
  } catch (err) {
    console.error('adminSetFeatureOverrideAction error:', err);
    return { success: false, error: 'حدث خطأ أثناء تحديث الميجا ماتريكس.' };
  }
}

export async function adminAssignPermissionTemplateAction(payload: {
  scopeType: 'company' | 'account' | 'card';
  scopeId: string;
  templateCode: string;
  accountRole?: AccountRoleKind;
  parentCompanyId?: string | null;
  note?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const user = await requireSuperAdminUser();
  if (!user) {
    return { success: false, error: 'غير مصرح بالدخول — صلاحية المشرف العام فقط.' };
  }

  const validScopes = new Set(['company', 'account', 'card']);
  if (!validScopes.has(payload.scopeType)) {
    return { success: false, error: 'نوع الربط غير صالح.' };
  }

  const cleanScopeId = (payload.scopeId || '').trim();
  const cleanTemplateCode = (payload.templateCode || '').trim();
  if (!cleanScopeId || !cleanTemplateCode) {
    return { success: false, error: 'يرجى تحديد الهدف وقالب الباقة.' };
  }

  const validRoles = new Set<AccountRoleKind>([
    'merchant',
    'trader_reseller',
    'sales_rep',
    'company_admin',
  ]);
  const accountRole: AccountRoleKind =
    payload.accountRole && validRoles.has(payload.accountRole) ? payload.accountRole : 'merchant';

  try {
    const { error } = await supabaseAdmin.from('permission_template_assignments').upsert(
      {
        scope_type: payload.scopeType,
        scope_id: cleanScopeId,
        template_code: cleanTemplateCode,
        account_role: accountRole,
        parent_company_id: payload.parentCompanyId?.trim() || null,
        assigned_by: user.id,
        note: payload.note?.trim().slice(0, 240) || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'scope_type,scope_id' }
    );

    if (error) {
      if (isMissingPhaseDTable(error)) {
        return {
          success: false,
          error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase D - 20261209_kuwi_v2_phase_d_mega_matrix.sql) أولاً.',
        };
      }
      return { success: false, error: `تعذر تعيين القالب: ${error.message}` };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/course');
    return { success: true };
  } catch (err) {
    console.error('adminAssignPermissionTemplateAction error:', err);
    return { success: false, error: 'تعذر تعيين القالب لهذا النطاق.' };
  }
}

export async function adminUpsertPermissionTemplateAction(payload: {
  code: string;
  nameAr: string;
  descriptionAr?: string;
  productScope: 'all' | ProductScopeKey;
  accountRole: AccountRoleKind;
  features: Partial<Record<FeatureKey, boolean>>;
}): Promise<{ success: boolean; error?: string }> {
  const user = await requireSuperAdminUser();
  if (!user) {
    return { success: false, error: 'غير مصرح بالدخول — صلاحية المشرف العام فقط.' };
  }

  const cleanCode = (payload.code || '').trim().toLowerCase();
  if (!/^[a-z0-9_]{3,48}$/.test(cleanCode)) {
    return {
      success: false,
      error: 'كود القالب لازم يكون حروف إنجليزية صغيرة وأرقام وشرطة سفلية فقط (3-48 حرف).',
    };
  }

  const nameAr = (payload.nameAr || '').trim();
  if (nameAr.length < 2 || nameAr.length > 100) {
    return { success: false, error: 'اسم القالب مطلوب (من 2 إلى 100 حرف).' };
  }

  const sanitizedFeatures: Partial<Record<FeatureKey, boolean>> = {};
  for (const [k, v] of Object.entries(payload.features || {})) {
    if (isValidFeatureKey(k) && typeof v === 'boolean') {
      sanitizedFeatures[k] = v;
    }
  }

  try {
    const { error } = await supabaseAdmin.from('permission_templates').upsert(
      {
        code: cleanCode,
        name_ar: nameAr,
        description_ar: payload.descriptionAr?.trim().slice(0, 300) || null,
        product_scope: payload.productScope || 'all',
        account_role: payload.accountRole || 'merchant',
        features_json: sanitizedFeatures,
        is_active: true,
        created_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'code' }
    );

    if (error) {
      if (isMissingPhaseDTable(error)) {
        return {
          success: false,
          error: 'يلزم تطبيق تحديث قاعدة البيانات (Phase D - 20261209_kuwi_v2_phase_d_mega_matrix.sql) أولاً.',
        };
      }
      return { success: false, error: `تعذر حفظ القالب: ${error.message}` };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err) {
    console.error('adminUpsertPermissionTemplateAction error:', err);
    return { success: false, error: 'تعذر حفظ القالب.' };
  }
}
