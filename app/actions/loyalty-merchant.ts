'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import { generateRandomPin, hashDailyPin } from '@/lib/loyalty-crypto';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { hasMerchantLoyaltyRole } from '@/lib/loyalty-auth';
import { encodeRewardTermsAndMenu, validateMenuUrl } from '@/lib/loyalty-menu';
import { LoyaltyProgram } from '@/types/loyalty';
import { ChannelTapPoint, DailySeriesPoint, LeadSourcePoint } from '@/types/smart-cards';

export type DashboardFailureReason =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN_ROLE'
  | 'NO_LOYALTY_PROGRAM'
  | 'ENV_MISSING'
  | 'DB_PERMISSION_DENIED'
  | 'DB_ERROR';

export interface RecentActivityItem {
  id: string;
  type: 'visit' | 'redemption';
  member_name: string;
  phone_last4: string;
  phone?: string | null;
  stamp_number_after?: number;
  voucher_code?: string;
  table_code: string | null;
  created_at: string;
}

export interface LoyaltyProgramNavOption {
  id: string;
  slug: string;
  business_name: string;
  is_active: boolean;
  primary_color: string;
}

export interface MerchantAnalyticsData {
  visits7d: DailySeriesPoint[];
  visits30d: DailySeriesPoint[];
  visitsWoW: number | null;
  stampsAndMeals: ChannelTapPoint[];
  stampsWoW: number | null;
  memberStages: LeadSourcePoint[];
  membersWoW: number | null;
}

export interface MerchantDashboardData {
  merchantEmail: string;
  isSuperAdmin: boolean;
  program: LoyaltyProgram;
  allPrograms: LoyaltyProgramNavOption[];
  metrics: {
    todayVisits: number;
    totalMembers: number;
    nearRewardMembers: number;
    redeemedVouchers: number;
    activeVouchers: number;
  };
  analytics: MerchantAnalyticsData;
  recentActivity: RecentActivityItem[];
}

export interface MerchantDashboardResult {
  success: boolean;
  reason?: DashboardFailureReason;
  error?: string;
  data?: MerchantDashboardData;
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

function buildDateKeys(days: number): Array<{ date: string; label: string }> {
  const result: Array<{ date: string; label: string }> = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    result.push({
      date: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }),
    });
  }
  return result;
}

function computeWowPercent(current: number, previous: number): number | null {
  if (current === 0 && previous === 0) return null;
  if (previous === 0) return 100;
  return Math.round(((current - previous) / previous) * 100);
}

async function getAuthenticatedMerchantUser() {
  const env = getServerSupabaseEnv();
  if (!env.isAuthConfigured) {
    return { user: null, forbidden: false, envMissing: env.missingVars };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, forbidden: false, envMissing: null };
  }

  return {
    user,
    forbidden: !hasMerchantLoyaltyRole(user),
    envMissing: null,
  };
}

export async function getMerchantLoyaltyDashboard(
  businessIdOrSlug?: string
): Promise<MerchantDashboardResult> {
  try {
    const serverEnv = getServerSupabaseEnv();
    if (!serverEnv.isAuthConfigured || !serverEnv.isAdminConfigured) {
      return {
        success: false,
        reason: 'ENV_MISSING',
        error: `متغيرات البيئة الناقصة: ${serverEnv.missingVars.join(', ')}`,
      };
    }

    const { user, forbidden } = await getAuthenticatedMerchantUser();
    if (!user) {
      return {
        success: false,
        reason: 'UNAUTHENTICATED',
        error: 'يرجى تسجيل الدخول للوصول إلى لوحة التحكم.',
      };
    }

    if (forbidden) {
      return {
        success: false,
        reason: 'FORBIDDEN_ROLE',
        error: 'هذه اللوحة مخصصة لحسابات المطاعم والكافيهات المعتمدة فقط.',
      };
    }

    const admin = getSupabaseAdmin();
    const superAdmin = isSuperAdminEmail(user.email);

    let allProgramsQuery = admin
      .from('loyalty_programs')
      .select('id, slug, business_name, is_active, primary_color')
      .order('created_at', { ascending: true });

    if (!superAdmin) {
      allProgramsQuery = allProgramsQuery.eq('owner_id', user.id);
    }

    const { data: allProgramsRaw, error: listError } = await allProgramsQuery;

    if (listError) {
      console.error('loyalty_programs listError:', listError);
      if (listError.code === '42501') {
        return {
          success: false,
          reason: 'DB_PERMISSION_DENIED',
          error:
            'قاعدة بيانات Supabase تحتاج تفعيل صلاحيات الجداول (GRANT). شغّل ملف supabase/FIX_SUPABASE_PERMISSIONS.sql في SQL Editor.',
        };
      }
      return {
        success: false,
        reason: 'DB_ERROR',
        error: `خطأ من قاعدة البيانات: ${listError.message}`,
      };
    }

    const allPrograms = (allProgramsRaw || []) as LoyaltyProgramNavOption[];

    let query = admin.from('loyalty_programs').select('*');
    if (!superAdmin) {
      query = query.eq('owner_id', user.id);
    }

    if (businessIdOrSlug) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        businessIdOrSlug
      );
      query = isUuid
        ? query.eq('id', businessIdOrSlug)
        : query.eq('slug', businessIdOrSlug.toLowerCase());
    }

    const { data: existingPrograms, error: fetchError } = await query
      .order('created_at', { ascending: true })
      .limit(1);

    if (fetchError) {
      console.error('loyalty_programs fetchError:', fetchError);
      if (fetchError.code === '42501') {
        return {
          success: false,
          reason: 'DB_PERMISSION_DENIED',
          error:
            'قاعدة بيانات Supabase تحتاج تفعيل صلاحيات الجداول (GRANT). شغّل ملف supabase/FIX_SUPABASE_PERMISSIONS.sql في SQL Editor.',
        };
      }
      return {
        success: false,
        reason: 'DB_ERROR',
        error: `خطأ من قاعدة البيانات: ${fetchError.message}`,
      };
    }

    let program: LoyaltyProgram | null = existingPrograms?.[0] || null;

    if (!program) {
      if (!superAdmin || businessIdOrSlug || allPrograms.length > 0) {
        return {
          success: false,
          reason: 'NO_LOYALTY_PROGRAM',
          error: superAdmin
            ? 'لم يتم العثور على نظام الولاء المطلوب.'
            : 'هذا الحساب مخصص لكروت الأعمال الذكية وليس مرتبطاً ببرنامج ولاء مطاعم.',
        };
      }

      const { data: testCafeExists } = await admin
        .from('loyalty_programs')
        .select('id')
        .eq('slug', 'test-cafe')
        .maybeSingle();

      const initialSlug = testCafeExists ? `cafe-${user.id.slice(0, 6)}` : 'test-cafe';
      const defaultPin = generateRandomPin();
      const metaBusinessName =
        (typeof user.user_metadata?.business_name === 'string' &&
          user.user_metadata.business_name.trim()) ||
        'مطعم وكافيه النخبة';

      const { data: createdProg, error: createError } = await admin
        .from('loyalty_programs')
        .insert({
          owner_id: user.id,
          slug: initialSlug,
          business_name: metaBusinessName,
          primary_color: '#7C3AED',
          stamps_required: 6,
          min_bill_egp: 100,
          reward_title: 'وجبتك السادسة مجاناً',
          reward_terms: 'بحد أقصى متوسط طلباتك أو من قائمة المكافآت المختارة',
          cooldown_hours: 18,
          daily_pin_hash: 'pending',
          daily_pin_display: defaultPin,
          is_active: true,
        })
        .select('*')
        .single();

      if (createError || !createdProg) {
        console.error('Auto-create loyalty_program error:', createError);
        return {
          success: false,
          reason: 'DB_ERROR',
          error: 'تعذر تهيئة برنامج الولاء لحسابك.',
        };
      }

      const realHash = hashDailyPin(defaultPin, createdProg.id);
      await admin
        .from('loyalty_programs')
        .update({ daily_pin_hash: realHash })
        .eq('id', createdProg.id);

      const initializedProgram: LoyaltyProgram = {
        ...(createdProg as LoyaltyProgram),
        daily_pin_hash: realHash,
      };
      program = initializedProgram;
      allPrograms.push({
        id: initializedProgram.id,
        slug: initializedProgram.slug,
        business_name: initializedProgram.business_name,
        is_active: initializedProgram.is_active,
        primary_color: initializedProgram.primary_color,
      });
    }

    const activeProgram: LoyaltyProgram = program;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const thirtyDaysAgoIso = new Date(Date.now() - 30 * 86400 * 1000).toISOString();
    const nearMin = Math.max(1, activeProgram.stamps_required - 2);
    const nearMax = Math.max(1, activeProgram.stamps_required - 1);

    const [
      { count: todayVisits },
      { count: totalMembers },
      { count: nearRewardMembers },
      { count: redeemedVouchers },
      { count: activeVouchers },
      { data: rawVisits },
      { data: rawRedemptions },
      { data: visits30Rows },
      { data: membersRows },
    ] = await Promise.all([
      admin
        .from('loyalty_visits')
        .select('*', { count: 'exact', head: true })
        .eq('program_id', activeProgram.id)
        .gte('created_at', startOfToday.toISOString()),
      admin
        .from('loyalty_members')
        .select('*', { count: 'exact', head: true })
        .eq('program_id', activeProgram.id),
      admin
        .from('loyalty_members')
        .select('*', { count: 'exact', head: true })
        .eq('program_id', activeProgram.id)
        .gte('current_stamps', nearMin)
        .lte('current_stamps', nearMax),
      admin
        .from('loyalty_vouchers')
        .select('*', { count: 'exact', head: true })
        .eq('program_id', activeProgram.id)
        .eq('status', 'redeemed'),
      admin
        .from('loyalty_vouchers')
        .select('*', { count: 'exact', head: true })
        .eq('program_id', activeProgram.id)
        .eq('status', 'active'),
      admin
        .from('loyalty_visits')
        .select(
          `
          id,
          stamp_number_after,
          table_code,
          created_at,
          loyalty_members (
            first_name,
            phone_last4,
            phone
          )
        `
        )
        .eq('program_id', activeProgram.id)
        .order('created_at', { ascending: false })
        .limit(15),
      admin
        .from('loyalty_vouchers')
        .select(
          `
          id,
          voucher_code,
          redeemed_at,
          redeemed_by_table,
          loyalty_members (
            first_name,
            phone_last4,
            phone
          )
        `
        )
        .eq('program_id', activeProgram.id)
        .eq('status', 'redeemed')
        .not('redeemed_at', 'is', null)
        .order('redeemed_at', { ascending: false })
        .limit(10),
      admin
        .from('loyalty_visits')
        .select('created_at, stamps_awarded')
        .eq('program_id', activeProgram.id)
        .gte('created_at', thirtyDaysAgoIso),
      admin
        .from('loyalty_members')
        .select('created_at, current_stamps, total_redemptions')
        .eq('program_id', activeProgram.id),
    ]);

    type JoinedMemberRef =
      | { first_name?: string; phone_last4?: string; phone?: string | null }
      | Array<{ first_name?: string; phone_last4?: string; phone?: string | null }>
      | null;

    interface RawVisitRow {
      id: string;
      stamp_number_after: number;
      table_code: string | null;
      created_at: string;
      loyalty_members: JoinedMemberRef;
    }

    interface RawRedemptionRow {
      id: string;
      voucher_code: string;
      redeemed_at: string;
      redeemed_by_table: string | null;
      loyalty_members: JoinedMemberRef;
    }

    const visitItems: RecentActivityItem[] = ((rawVisits || []) as RawVisitRow[]).map((v) => {
      const m = Array.isArray(v.loyalty_members) ? v.loyalty_members[0] : v.loyalty_members;
      return {
        id: `visit-${v.id}`,
        type: 'visit',
        member_name: m?.first_name || 'عميل',
        phone_last4: m?.phone_last4 || '0000',
        phone: m?.phone || null,
        stamp_number_after: v.stamp_number_after,
        table_code: v.table_code,
        created_at: v.created_at,
      };
    });

    const redemptionItems: RecentActivityItem[] = (
      (rawRedemptions || []) as RawRedemptionRow[]
    ).map((r) => {
      const m = Array.isArray(r.loyalty_members) ? r.loyalty_members[0] : r.loyalty_members;
      return {
        id: `redeem-${r.id}`,
        type: 'redemption',
        member_name: m?.first_name || 'عميل',
        phone_last4: m?.phone_last4 || '0000',
        phone: m?.phone || null,
        voucher_code: r.voucher_code,
        table_code: r.redeemed_by_table,
        created_at: r.redeemed_at,
      };
    });

    const recentActivity = [...visitItems, ...redemptionItems]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 20);

    // Build 30-day & 7-day charts
    const keys30 = buildDateKeys(30);
    const visitsByDay = new Map<string, number>();
    for (const k of keys30) visitsByDay.set(k.date, 0);

    const nowMs = Date.now();
    const sevenDaysMs = 7 * 86400 * 1000;
    const fourteenDaysMs = 14 * 86400 * 1000;
    let visitsCurr7 = 0;
    let visitsPrev7 = 0;
    let totalStamps30 = 0;

    for (const row of (visits30Rows || []) as Array<{ created_at: string; stamps_awarded?: number }>) {
      const day = row.created_at.slice(0, 10);
      if (visitsByDay.has(day)) {
        visitsByDay.set(day, (visitsByDay.get(day) || 0) + 1);
      }
      totalStamps30 += row.stamps_awarded || 1;
      const age = nowMs - new Date(row.created_at).getTime();
      if (age <= sevenDaysMs) visitsCurr7++;
      else if (age <= fourteenDaysMs) visitsPrev7++;
    }

    const visits30d: DailySeriesPoint[] = keys30.map((k) => ({
      date: k.date,
      label: k.label,
      count: visitsByDay.get(k.date) || 0,
    }));
    const visits7d = visits30d.slice(-7);

    let earlyMembers = 0;
    let membersCurr7 = 0;
    let membersPrev7 = 0;
    for (const m of (membersRows || []) as Array<{
      created_at: string;
      current_stamps: number;
      total_redemptions: number;
    }>) {
      if (m.current_stamps < nearMin) earlyMembers++;
      const age = nowMs - new Date(m.created_at).getTime();
      if (age <= sevenDaysMs) membersCurr7++;
      else if (age <= fourteenDaysMs) membersPrev7++;
    }

    const visitsWoW = computeWowPercent(visitsCurr7, visitsPrev7);
    const analytics: MerchantAnalyticsData = {
      visits7d,
      visits30d,
      visitsWoW,
      stampsAndMeals: [
        { key: 'stamps', label: 'الأختام الممنوحة (30 يوم)', count: totalStamps30, color: '#7C3AED' },
        { key: 'free_meals', label: 'وجبات مجانية اتصرفت', count: redeemedVouchers || 0, color: '#C8FF2E' },
        { key: 'ready_meals', label: 'قسائم جاهزة للصرف', count: activeVouchers || 0, color: '#38BDF8' },
      ],
      stampsWoW: visitsWoW,
      memberStages: [
        { key: 'early', label: 'في أول الطريق', count: earlyMembers, color: '#7C3AED' },
        { key: 'near', label: 'قربوا على الهدية', count: nearRewardMembers || 0, color: '#FBBF24' },
        { key: 'rewarded', label: 'وصلوا للوجبة المجانية', count: (redeemedVouchers || 0) + (activeVouchers || 0), color: '#C8FF2E' },
      ],
      membersWoW: computeWowPercent(membersCurr7, membersPrev7),
    };

    return {
      success: true,
      data: {
        merchantEmail: user.email || '',
        isSuperAdmin: superAdmin,
        program: activeProgram,
        allPrograms,
        metrics: {
          todayVisits: todayVisits || 0,
          totalMembers: totalMembers || 0,
          nearRewardMembers: nearRewardMembers || 0,
          redeemedVouchers: redeemedVouchers || 0,
          activeVouchers: activeVouchers || 0,
        },
        analytics,
        recentActivity,
      },
    };
  } catch (err) {
    console.error('getMerchantLoyaltyDashboard unexpected error:', err);
    return {
      success: false,
      reason: 'DB_ERROR',
      error: 'حدث خطأ غير متوقع أثناء تحميل لوحة التحكم.',
    };
  }
}

export async function updateLoyaltyProgramSettings(formData: FormData): Promise<{
  success: boolean;
  error?: string;
  updatedProgram?: LoyaltyProgram;
}> {
  try {
    const { user, forbidden } = await getAuthenticatedMerchantUser();
    if (!user) {
      return { success: false, error: 'انتهت جلسة الدخول، يرجى تسجيل الدخول مجدداً.' };
    }
    if (forbidden) {
      return { success: false, error: 'غير مصرح لك بتعديل إعدادات ولاء المطاعم.' };
    }

    const superAdmin = isSuperAdminEmail(user.email);
    const programId = formData.get('program_id')?.toString() || '';
    const businessName = formData.get('business_name')?.toString()?.trim() || '';
    const rawSlug = formData.get('slug')?.toString() || '';
    const primaryColor = formData.get('primary_color')?.toString()?.trim() || '#7C3AED';
    const rewardTitle = formData.get('reward_title')?.toString()?.trim() || '';
    const rewardTerms = formData.get('reward_terms')?.toString()?.trim() || '';
    const menuUrl = formData.get('menu_url')?.toString()?.trim() || '';
    const stampsRequired = parseInt(formData.get('stamps_required')?.toString() || '6', 10);
    const minBillEgp = parseInt(formData.get('min_bill_egp')?.toString() || '100', 10);
    const cooldownHours = parseInt(formData.get('cooldown_hours')?.toString() || '18', 10);
    const isActive = formData.get('is_active') === 'true';

    if (!businessName || !rewardTitle) {
      return { success: false, error: 'اسم المطعم وعنوان المكافأة مطلوبان.' };
    }

    // Strict open-redirect validation on Menu URL save (Item 24)
    const menuCheck = validateMenuUrl(menuUrl);
    if (!menuCheck.ok) {
      return {
        success: false,
        error: `رابط المنيو غير صالح: ${menuCheck.error || 'استخدم رابط https:// صحيح.'}`,
      };
    }

    const admin = getSupabaseAdmin();
    let lookup = admin.from('loyalty_programs').select('id, slug, owner_id');
    if (!superAdmin) {
      lookup = lookup.eq('owner_id', user.id);
    }
    if (programId) {
      lookup = lookup.eq('id', programId);
    }

    const { data: currentProg } = await lookup.limit(1).maybeSingle();

    if (!currentProg) {
      return { success: false, error: 'لم يتم العثور على البرنامج.' };
    }

    const cleanSlug = superAdmin ? sanitizeSlug(rawSlug) || currentProg.slug : currentProg.slug;
    const validHex = /^#[0-9A-Fa-f]{6}$/.test(primaryColor) ? primaryColor : '#7C3AED';
    const encodedRewardTerms = encodeRewardTermsAndMenu(rewardTerms, menuCheck.url);

    let updateQuery = admin
      .from('loyalty_programs')
      .update({
        business_name: businessName.slice(0, 60),
        slug: cleanSlug,
        primary_color: validHex,
        reward_title: rewardTitle.slice(0, 80),
        reward_terms: encodedRewardTerms,
        menu_url: menuCheck.url || null,
        stamps_required: Math.min(Math.max(stampsRequired || 6, 3), 12),
        min_bill_egp: Math.max(minBillEgp || 0, 0),
        cooldown_hours: Math.min(Math.max(cooldownHours || 18, 1), 72),
        is_active: isActive,
      })
      .eq('id', currentProg.id);

    if (!superAdmin) {
      updateQuery = updateQuery.eq('owner_id', user.id);
    }

    let { data: updated, error: updateError } = await updateQuery.select('*').single();

    // Fallback if menu_url column hasn't been migrated yet (encoded inside reward_terms safely)
    if (
      updateError &&
      (updateError.code === '42703' ||
        updateError.code === 'PGRST204' ||
        updateError.message?.includes('menu_url'))
    ) {
      let fallbackQuery = admin
        .from('loyalty_programs')
        .update({
          business_name: businessName.slice(0, 60),
          slug: cleanSlug,
          primary_color: validHex,
          reward_title: rewardTitle.slice(0, 80),
          reward_terms: encodedRewardTerms,
          stamps_required: Math.min(Math.max(stampsRequired || 6, 3), 12),
          min_bill_egp: Math.max(minBillEgp || 0, 0),
          cooldown_hours: Math.min(Math.max(cooldownHours || 18, 1), 72),
          is_active: isActive,
        })
        .eq('id', currentProg.id);

      if (!superAdmin) {
        fallbackQuery = fallbackQuery.eq('owner_id', user.id);
      }

      const fallbackRes = await fallbackQuery.select('*').single();
      updated = fallbackRes.data;
      updateError = fallbackRes.error;
    }

    if (updateError || !updated) {
      if (updateError?.code === '23505') {
        return { success: false, error: 'الرابط المختصر (Slug) مستخدم بالفعل، اختر اسماً آخر.' };
      }
      return { success: false, error: 'تعذر حفظ الإعدادات، حاول مرة أخرى.' };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard/loyalty');
    revalidatePath(`/dashboard/loyalty/${currentProg.slug}`);
    revalidatePath(`/dashboard/loyalty/${updated.slug}`);
    revalidatePath(`/l/${currentProg.slug}`);
    revalidatePath(`/l/${updated.slug}`);

    return { success: true, updatedProgram: updated };
  } catch (err) {
    console.error('updateLoyaltyProgramSettings error:', err);
    return { success: false, error: 'حدث خطأ أثناء حفظ الإعدادات.' };
  }
}

export async function rotateDailyPinAction(programId?: string): Promise<{
  success: boolean;
  error?: string;
  newPin?: string;
  rotatedAt?: string;
}> {
  try {
    const { user, forbidden } = await getAuthenticatedMerchantUser();
    if (!user) {
      return { success: false, error: 'يرجى تسجيل الدخول أولاً.' };
    }
    if (forbidden) {
      return { success: false, error: 'غير مصرح لك بالوصول إلى كود الكاشير اليومي.' };
    }

    const superAdmin = isSuperAdminEmail(user.email);
    const admin = getSupabaseAdmin();
    let query = admin.from('loyalty_programs').select('id, slug');
    if (!superAdmin) {
      query = query.eq('owner_id', user.id);
    }
    if (programId) {
      query = query.eq('id', programId);
    }

    const { data: program } = await query.limit(1).maybeSingle();
    if (!program) {
      return { success: false, error: 'البرنامج غير موجود.' };
    }

    const newPin = generateRandomPin();
    const newHash = hashDailyPin(newPin, program.id);
    const rotatedAt = new Date().toISOString();

    let updateQuery = admin
      .from('loyalty_programs')
      .update({
        daily_pin_hash: newHash,
        daily_pin_display: newPin,
        pin_rotated_at: rotatedAt,
      })
      .eq('id', program.id);

    if (!superAdmin) {
      updateQuery = updateQuery.eq('owner_id', user.id);
    }

    const { error: updateError } = await updateQuery;

    if (updateError) {
      return { success: false, error: 'فشل تغيير كود الكاشير.' };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard/loyalty');
    revalidatePath(`/dashboard/loyalty/${program.slug}`);

    return { success: true, newPin, rotatedAt };
  } catch (err) {
    console.error('rotateDailyPinAction error:', err);
    return { success: false, error: 'حدث خطأ أثناء تدوير الكود.' };
  }
}

/**
 * Demo Mode Reset: Wipes members, visits, vouchers, and pin attempts for this program ONLY,
 * resetting all counters to 0 so the merchant/founder can present a clean live demo.
 */
export async function resetLoyaltyDemoAction(programId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const { user, forbidden } = await getAuthenticatedMerchantUser();
    if (!user) {
      return { success: false, error: 'يرجى تسجيل الدخول أولاً.' };
    }
    if (forbidden) {
      return { success: false, error: 'غير مصرح لك بإعادة ضبط برامج الولاء.' };
    }

    const superAdmin = isSuperAdminEmail(user.email);
    const admin = getSupabaseAdmin();

    let query = admin.from('loyalty_programs').select('id, slug, owner_id').eq('id', programId);
    if (!superAdmin) {
      query = query.eq('owner_id', user.id);
    }

    const { data: program } = await query.maybeSingle();
    if (!program) {
      return { success: false, error: 'غير مصرح لك بتصفير هذا البرنامج.' };
    }

    await Promise.all([
      admin.from('loyalty_vouchers').delete().eq('program_id', program.id),
      admin.from('loyalty_visits').delete().eq('program_id', program.id),
      admin.from('loyalty_pin_attempts').delete().eq('program_id', program.id),
    ]);

    const { error: membersErr } = await admin
      .from('loyalty_members')
      .delete()
      .eq('program_id', program.id);

    if (membersErr) {
      console.error('resetLoyaltyDemoAction delete members error:', membersErr);
      return { success: false, error: 'تعذر مسح بيانات الديمو حالياً.' };
    }

    // Clear active customer cookie on this browser too for instant 0-state demo
    const cookieStore = await cookies();
    cookieStore.delete(`loyalty_sess_${program.slug}`);

    revalidatePath('/dashboard/loyalty');
    revalidatePath(`/dashboard/loyalty/${program.slug}`);
    revalidatePath(`/l/${program.slug}`);
    revalidatePath('/admin');

    return { success: true };
  } catch (err) {
    console.error('resetLoyaltyDemoAction error:', err);
    return { success: false, error: 'حصلت مشكلة أثناء تصفير الديمو.' };
  }
}
