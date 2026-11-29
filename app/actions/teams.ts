'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import { isValidCardDesignLayout, sanitizeQrCustomConfig } from '@/lib/qr-contrast';
import { canPerformTeamAction } from '@/lib/teams';
import {
  CardDesignLayout,
  CardSurfaceTheme,
  TeamMember,
  TeamRole,
  TeamTemplate,
  parseSocialLinks,
} from '@/types/smart-cards';

async function getCallerCompanyRole(companyId: string): Promise<{
  error: string | null;
  user: { id: string; email?: string | null } | null;
  role: TeamRole | null;
  company: { id: string; name: string; slug: string; contact_email: string | null; batch_name: string | null } | null;
}> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { error: 'يجب تسجيل الدخول أولاً.', user: null, role: null, company: null };
  }

  const { data: company } = await supabaseAdmin
    .from('companies')
    .select('id, name, slug, contact_email, batch_name')
    .eq('id', companyId)
    .maybeSingle();

  if (!company) {
    return { error: 'الشركة غير موجودة.', user: null, role: null, company: null };
  }

  if (
    isSuperAdminEmail(user.email) ||
    (company.contact_email &&
      company.contact_email.trim().toLowerCase() === user.email.trim().toLowerCase())
  ) {
    return { error: null, user, role: 'owner', company };
  }

  try {
    const { data: memberRow } = await supabaseAdmin
      .from('team_members')
      .select('role')
      .eq('company_id', companyId)
      .ilike('member_email', user.email.trim())
      .maybeSingle();

    if (memberRow?.role) {
      return { error: null, user, role: memberRow.role as TeamRole, company };
    }
  } catch {
    // team_members table pending migration
  }

  return { error: 'غير مصرح لك بالوصول لهذا الفريق.', user: null, role: null, company: null };
}

export async function getTeamWorkspaceAction(companyId: string): Promise<{
  success: boolean;
  error?: string;
  callerRole: TeamRole | null;
  members: TeamMember[];
  template: TeamTemplate | null;
}> {
  const ctx = await getCallerCompanyRole(companyId);
  if (ctx.error || !ctx.role) {
    return { success: false, error: ctx.error || 'غير مصرح', callerRole: null, members: [], template: null };
  }

  let members: TeamMember[] = [];
  let template: TeamTemplate | null = null;

  try {
    const [mRes, tRes] = await Promise.all([
      supabaseAdmin
        .from('team_members')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: true }),
      supabaseAdmin
        .from('team_templates')
        .select('*')
        .eq('company_id', companyId)
        .maybeSingle(),
    ]);

    if (!mRes.error && mRes.data) {
      members = mRes.data as TeamMember[];
    }
    if (!tRes.error && tRes.data) {
      template = tRes.data as TeamTemplate;
    }
  } catch {
    // Graceful fallback before migration is applied
  }

  return {
    success: true,
    callerRole: ctx.role,
    members,
    template,
  };
}

export async function upsertTeamMemberAction(
  companyId: string,
  payload: {
    email: string;
    name?: string;
    role: TeamRole;
    assignedCardId?: string | null;
  }
): Promise<{ success: boolean; error?: string; member?: TeamMember }> {
  const ctx = await getCallerCompanyRole(companyId);
  if (ctx.error || !ctx.user || !ctx.role) {
    return { success: false, error: ctx.error || 'غير مصرح.' };
  }
  if (!canPerformTeamAction(ctx.role, 'manage_members')) {
    return { success: false, error: 'صلاحيتك لا تسمح بإدارة أعضاء الفريق.' };
  }

  const email = (payload.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email)) {
    return { success: false, error: 'يرجى إدخال بريد إلكتروني صحيح للعضو.' };
  }

  const role: TeamRole =
    payload.role === 'owner' ||
    payload.role === 'admin' ||
    payload.role === 'member' ||
    payload.role === 'viewer'
      ? payload.role
      : 'member';

  if (role === 'owner' && ctx.role !== 'owner') {
    return { success: false, error: 'فقط مالك الفريق يمكنه ترقية عضو لدور مالك.' };
  }

  try {
    const res = await supabaseAdmin
      .from('team_members')
      .upsert(
        {
          company_id: companyId,
          member_email: email,
          member_name: (payload.name || '').trim().slice(0, 80) || null,
          role,
          assigned_card_id: payload.assignedCardId || null,
          invited_by: ctx.user.id,
        },
        { onConflict: 'company_id,member_email' }
      )
      .select('*')
      .single();

    if (res.error) {
      return {
        success: false,
        error: 'تعذر حفظ العضو. تأكد من تطبيق تحديث قاعدة البيانات (Phase 3 Migration).',
      };
    }

    revalidatePath('/dashboard');
    return { success: true, member: res.data as TeamMember };
  } catch {
    return { success: false, error: 'تعذر إضافة العضو حالياً.' };
  }
}

export async function removeTeamMemberAction(
  companyId: string,
  memberId: string
): Promise<{ success: boolean; error?: string }> {
  const ctx = await getCallerCompanyRole(companyId);
  if (ctx.error || !ctx.role) {
    return { success: false, error: ctx.error || 'غير مصرح.' };
  }
  if (!canPerformTeamAction(ctx.role, 'manage_members')) {
    return { success: false, error: 'صلاحيتك لا تسمح بحذف أعضاء الفريق.' };
  }

  try {
    const { data: target } = await supabaseAdmin
      .from('team_members')
      .select('id, role')
      .eq('id', memberId)
      .eq('company_id', companyId)
      .maybeSingle();

    if (!target) {
      return { success: false, error: 'العضو غير موجود.' };
    }
    if (target.role === 'owner') {
      return { success: false, error: 'لا يمكن إزالة مالك الفريق الرئيسي.' };
    }

    await supabaseAdmin
      .from('team_members')
      .delete()
      .eq('id', memberId)
      .eq('company_id', companyId);

    revalidatePath('/dashboard');
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر إزالة العضو.' };
  }
}

export async function saveAndApplyTeamTemplateAction(
  companyId: string,
  payload: {
    templateName: string;
    surfaceTheme: CardSurfaceTheme;
    designLayout: CardDesignLayout;
    companyDisplayName?: string;
    defaultWebsite?: string;
    applyToAllCards?: boolean;
  }
): Promise<{ success: boolean; error?: string; updatedCardsCount?: number; template?: TeamTemplate }> {
  const ctx = await getCallerCompanyRole(companyId);
  if (ctx.error || !ctx.role || !ctx.company) {
    return { success: false, error: ctx.error || 'غير مصرح.' };
  }
  if (!canPerformTeamAction(ctx.role, 'edit_templates')) {
    return { success: false, error: 'صلاحيتك لا تسمح بتعديل قوالب الشركة.' };
  }

  const templateName = (payload.templateName || '').trim().slice(0, 60) || 'قالب الشركة الموحد';
  const companyDisplayName = (payload.companyDisplayName || ctx.company.name || '').trim().slice(0, 80);
  let safeWebsite: string | null = null;
  if (payload.defaultWebsite?.trim()) {
    const check = validateSafeExternalUrl(payload.defaultWebsite.trim());
    if (!check.ok) {
      return { success: false, error: check.error };
    }
    safeWebsite = check.url;
  }

  const validTheme: CardSurfaceTheme =
    payload.surfaceTheme === 'pearl' ||
    payload.surfaceTheme === 'titanium' ||
    payload.surfaceTheme === 'emerald' ||
    payload.surfaceTheme === 'amber'
      ? payload.surfaceTheme
      : 'obsidian';

  const validLayout: CardDesignLayout = isValidCardDesignLayout(payload.designLayout)
    ? payload.designLayout
    : 'executive';

  let savedTemplate: TeamTemplate = {
    company_id: companyId,
    template_name: templateName,
    surface_theme: validTheme,
    design_layout: validLayout,
    company_display_name: companyDisplayName,
    default_website: safeWebsite,
    qr_config: sanitizeQrCustomConfig(undefined),
    locked_fields: ['surface_theme', 'design_layout'],
    updated_at: new Date().toISOString(),
  };

  try {
    const res = await supabaseAdmin
      .from('team_templates')
      .upsert(
        {
          company_id: companyId,
          template_name: templateName,
          surface_theme: validTheme,
          design_layout: validLayout,
          company_display_name: companyDisplayName,
          default_website: safeWebsite,
          locked_fields: ['surface_theme', 'design_layout'],
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'company_id' }
      )
      .select('*')
      .single();

    if (!res.error && res.data) {
      savedTemplate = res.data as TeamTemplate;
    }
  } catch {
    // Graceful fallback before migration
  }

  let updatedCardsCount = 0;
  if (payload.applyToAllCards && ctx.company.batch_name) {
    const { data: cards } = await supabaseAdmin
      .from('cards')
      .select('id')
      .eq('batch_name', ctx.company.batch_name);

    const cardIds = (cards || []).map((c) => c.id);
    if (cardIds.length > 0) {
      const { data: bcs } = await supabaseAdmin
        .from('business_cards')
        .select('id, slug, company, website, social_links')
        .in('card_id', cardIds);

      for (const bc of bcs || []) {
        const prevSocials = parseSocialLinks(bc.social_links);
        await supabaseAdmin
          .from('business_cards')
          .update({
            company: companyDisplayName || bc.company,
            website: safeWebsite || bc.website,
            social_links: {
              ...prevSocials,
              surface_theme: validTheme,
              design_layout: validLayout,
            },
          })
          .eq('id', bc.id);
        revalidatePath(`/c/${bc.slug}`);
        updatedCardsCount++;
      }
    }
  }

  revalidatePath('/dashboard');
  return { success: true, updatedCardsCount, template: savedTemplate };
}
