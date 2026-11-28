'use server';

import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  normalizeEgyptianPhone,
  normalizePinDigits,
  hashPhone,
  hashIpAddress,
  verifyDailyPin,
  signLoyaltySession,
  verifyLoyaltySession,
  generateVoucherCode,
} from '@/lib/loyalty-crypto';
import {
  LoyaltyMember,
  LoyaltyProgram,
  LoyaltyVoucher,
  PublicLoyaltyMember,
  PublicLoyaltyProgram,
} from '@/types/loyalty';

const PUBLIC_PROGRAM_COLUMNS =
  'id, slug, business_name, logo_url, primary_color, stamps_required, min_bill_egp, reward_title, reward_terms, cooldown_hours, is_active, v2_scratch_enabled, v2_double_stamp_active, created_at';

export interface LoyaltyActionResult {
  success: boolean;
  error?: string;
  status?: 'stamped' | 'voucher_unlocked' | 'cooldown' | 'active_voucher' | 'redeemed' | 'ready';
  remainingHours?: number;
  remainingMinutes?: number;
  member?: PublicLoyaltyMember | null;
  program?: PublicLoyaltyProgram;
  activeVoucher?: LoyaltyVoucher | null;
}

function toPublicMember(member: LoyaltyMember): PublicLoyaltyMember {
  const { phone_hash: _omit, ...safeMember } = member;
  void _omit;
  return safeMember;
}

function toPublicProgram(program: LoyaltyProgram | PublicLoyaltyProgram): PublicLoyaltyProgram {
  return {
    id: program.id,
    slug: program.slug,
    business_name: program.business_name,
    logo_url: program.logo_url,
    primary_color: program.primary_color,
    stamps_required: program.stamps_required,
    min_bill_egp: program.min_bill_egp,
    reward_title: program.reward_title,
    reward_terms: program.reward_terms,
    menu_url: program.menu_url ?? null,
    cooldown_hours: program.cooldown_hours,
    is_active: program.is_active,
    v2_scratch_enabled: program.v2_scratch_enabled,
    v2_double_stamp_active: program.v2_double_stamp_active,
    created_at: program.created_at,
  };
}

async function getHashedClientIp(): Promise<string> {
  const hdrs = await headers();
  const rawIp =
    hdrs.get('cf-connecting-ip') ||
    hdrs.get('x-forwarded-for') ||
    hdrs.get('x-real-ip') ||
    'unknown';
  return hashIpAddress(rawIp);
}

/**
 * Stable per-device token stored in an HttpOnly cookie + IP hash fallback,
 * used for strict per-device PIN rate limiting.
 */
async function getOrCreateDeviceKey(ipHash: string): Promise<string> {
  const cookieStore = await cookies();
  let deviceId = cookieStore.get('kuwi_loyalty_dev')?.value?.trim() || '';
  if (!deviceId || deviceId.length < 12) {
    deviceId = crypto.randomUUID();
    cookieStore.set({
      name: 'kuwi_loyalty_dev',
      value: deviceId,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365,
      path: '/',
    });
  }
  return `${deviceId.slice(0, 24)}:${ipHash.slice(0, 12)}`;
}

function sanitizeTableCode(tableCode?: string | null): string | null {
  if (!tableCode) return null;
  const cleaned = tableCode.trim().replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 16);
  return cleaned || null;
}

function calculateCooldown(lastVisitAt: string | null, cooldownHours: number) {
  if (!lastVisitAt) {
    return { inCooldown: false, remainingHours: 0, remainingMinutes: 0 };
  }
  const nowMs = Date.now();
  const lastMs = new Date(lastVisitAt).getTime();
  const cooldownMs = cooldownHours * 3600 * 1000;
  const elapsedMs = nowMs - lastMs;

  if (elapsedMs < cooldownMs) {
    const remainingMs = Math.max(cooldownMs - elapsedMs, 60 * 1000);
    const remainingHours = Math.floor(remainingMs / (3600 * 1000));
    const remainingMinutes = Math.ceil((remainingMs % (3600 * 1000)) / (60 * 1000));
    return {
      inCooldown: true,
      remainingHours: remainingMinutes === 60 ? remainingHours + 1 : remainingHours,
      remainingMinutes: remainingMinutes === 60 ? 0 : remainingMinutes,
    };
  }

  return { inCooldown: false, remainingHours: 0, remainingMinutes: 0 };
}

/**
 * Enforces mandatory 4-digit Cashier PIN with dual rate limiting:
 * 1) Per phone/member (5 failed attempts / 15 min)
 * 2) Per device (5 failed attempts / 15 min)
 */
async function checkRateLimitAndVerifyPin(
  program: LoyaltyProgram,
  subjectKey: string,
  deviceKey: string,
  rawPin: string
): Promise<{ ok: boolean; error?: string }> {
  const normalizedPin = normalizePinDigits(rawPin);
  if (!normalizedPin) {
    return {
      ok: false,
      error: 'لازم تكتب كود الكاشير اليومي (4 أرقام) — رقم الموبايل لوحده ما بيضيفش ختم.',
    };
  }

  const admin = getSupabaseAdmin();
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

  const [{ count: failedPhoneCount }, { count: failedDeviceCount }] = await Promise.all([
    admin
      .from('loyalty_pin_attempts')
      .select('*', { count: 'exact', head: true })
      .eq('program_id', program.id)
      .eq('actor_key', `p:${subjectKey}`)
      .gte('attempted_at', fifteenMinsAgo),
    admin
      .from('loyalty_pin_attempts')
      .select('*', { count: 'exact', head: true })
      .eq('program_id', program.id)
      .eq('actor_key', `d:${deviceKey}`)
      .gte('attempted_at', fifteenMinsAgo),
  ]);

  if ((failedPhoneCount || 0) >= 5 || (failedDeviceCount || 0) >= 5) {
    return {
      ok: false,
      error: 'محاولات كود كاشير غلط كتيرة — استنى 15 دقيقة وجرب تاني أو راجع الكاشير.',
    };
  }

  const isValid = verifyDailyPin(normalizedPin, program.id, program.daily_pin_hash);
  if (!isValid) {
    // Also record in distributed rate_limit_events + loyalty_pin_attempts
    await Promise.all([
      admin.from('loyalty_pin_attempts').insert([
        { program_id: program.id, actor_key: `p:${subjectKey}` },
        { program_id: program.id, actor_key: `d:${deviceKey}` },
      ]),
      consumeRateLimit({
        scope: 'loyalty_pin_phone',
        targetId: `${program.id}:${subjectKey}`,
        maxRequests: 5,
        windowSeconds: 900,
      }),
      consumeRateLimit({
        scope: 'loyalty_pin_device',
        targetId: `${program.id}:${deviceKey}`,
        maxRequests: 5,
        windowSeconds: 900,
      }),
    ]);

    return {
      ok: false,
      error: 'كود الكاشير غلط — اسأل الكاشير عن كود النهاردة وجرب تاني.',
    };
  }

  // Clear failed attempts on valid PIN
  await admin
    .from('loyalty_pin_attempts')
    .delete()
    .eq('program_id', program.id)
    .in('actor_key', [`p:${subjectKey}`, `d:${deviceKey}`]);

  return { ok: true };
}

async function applyStampOrReturnState(
  program: LoyaltyProgram,
  member: LoyaltyMember,
  slug: string,
  tableCode?: string,
  ipHash?: string
): Promise<LoyaltyActionResult> {
  const admin = getSupabaseAdmin();

  const { data: existingVoucher } = await admin
    .from('loyalty_vouchers')
    .select('*')
    .eq('member_id', member.id)
    .eq('program_id', program.id)
    .eq('status', 'active')
    .maybeSingle();

  if (existingVoucher) {
    await setSessionCookie(slug, member.id, program.id);
    return {
      success: true,
      status: 'active_voucher',
      member: toPublicMember(member),
      program: toPublicProgram(program),
      activeVoucher: existingVoucher,
    };
  }

  const cooldown = calculateCooldown(member.last_visit_at, program.cooldown_hours);
  if (cooldown.inCooldown) {
    await setSessionCookie(slug, member.id, program.id);
    return {
      success: true,
      status: 'cooldown',
      remainingHours: cooldown.remainingHours,
      remainingMinutes: cooldown.remainingMinutes,
      member: toPublicMember(member),
      program: toPublicProgram(program),
      activeVoucher: null,
    };
  }

  const nextStamps = Math.min(member.current_stamps + 1, program.stamps_required);
  const safeTable = sanitizeTableCode(tableCode);
  const nowIso = new Date().toISOString();

  const { error: visitError } = await admin.from('loyalty_visits').insert({
    program_id: program.id,
    member_id: member.id,
    table_code: safeTable,
    stamps_awarded: 1,
    stamp_number_after: nextStamps,
    ip_hash: ipHash || null,
  });

  if (visitError) {
    console.error('loyalty_visits insert error:', visitError);
    return { success: false, error: 'تعذر تسجيل الزيارة حالياً، جرب تاني.' };
  }

  const { data: updatedMember, error: memberUpdateError } = await admin
    .from('loyalty_members')
    .update({
      current_stamps: nextStamps,
      total_visits: member.total_visits + 1,
      last_visit_at: nowIso,
    })
    .eq('id', member.id)
    .select('*')
    .single();

  if (memberUpdateError || !updatedMember) {
    console.error('loyalty_members update error:', memberUpdateError);
    return { success: false, error: 'تعذر تحديث بطاقة الأختام، جرب تاني.' };
  }

  let issuedVoucher: LoyaltyVoucher | null = null;
  if (updatedMember.current_stamps >= program.stamps_required) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = generateVoucherCode();
      const { data: newVoucher, error: voucherError } = await admin
        .from('loyalty_vouchers')
        .insert({
          program_id: program.id,
          member_id: updatedMember.id,
          voucher_code: code,
          reward_title: program.reward_title,
          status: 'active',
        })
        .select('*')
        .single();

      if (!voucherError && newVoucher) {
        issuedVoucher = newVoucher;
        break;
      }
    }
  }

  await setSessionCookie(slug, updatedMember.id, program.id);
  revalidatePath(`/l/${slug}`);

  return {
    success: true,
    status: issuedVoucher ? 'voucher_unlocked' : 'stamped',
    member: toPublicMember(updatedMember),
    program: toPublicProgram(program),
    activeVoucher: issuedVoucher,
  };
}

/**
 * 1. First-visit registration + stamp (STRICTLY requires valid 4-digit Cashier PIN).
 */
export async function lookupOrRegisterAndStamp(
  slug: string,
  firstName: string,
  rawPhone: string,
  pin: string,
  tableCode?: string,
  consentAccepted?: boolean
): Promise<LoyaltyActionResult> {
  try {
    if (!slug) {
      return { success: false, error: 'رابط المطعم غير صالح.' };
    }

    const canonicalPhone = normalizeEgyptianPhone(rawPhone);
    if (!canonicalPhone) {
      return {
        success: false,
        error: 'رقم الموبايل غلط — اكتب رقم مصري من 11 رقم (مثال: 01012345678).',
      };
    }

    const admin = getSupabaseAdmin();
    const { data: program, error: progError } = await admin
      .from('loyalty_programs')
      .select('*')
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();

    if (progError || !program) {
      return { success: false, error: 'المطعم غير متاح حالياً.' };
    }

    const phoneHash = hashPhone(canonicalPhone);
    const phoneLast4 = canonicalPhone.slice(-4);
    const ipHash = await getHashedClientIp();
    const deviceKey = await getOrCreateDeviceKey(ipHash);

    // Server-enforced Cashier PIN check with per-phone & per-device rate limiting
    const pinCheck = await checkRateLimitAndVerifyPin(
      program,
      phoneHash.slice(0, 24),
      deviceKey,
      pin
    );
    if (!pinCheck.ok) {
      return { success: false, error: pinCheck.error };
    }

    const cleanName = firstName ? firstName.trim().slice(0, 30) : '';

    let { data: member } = await admin
      .from('loyalty_members')
      .select('*')
      .eq('program_id', program.id)
      .eq('phone_hash', phoneHash)
      .maybeSingle();

    if (!member) {
      if (consentAccepted === false) {
        return {
          success: false,
          error: 'وافق على حفظ رقم موبايلك عشان نسجّل أختامك في المطعم.',
        };
      }

      const { data: createdMember, error: insertError } = await admin
        .from('loyalty_members')
        .insert({
          program_id: program.id,
          first_name: cleanName || 'ضيفنا العزيز',
          phone_hash: phoneHash,
          phone_last4: phoneLast4,
          phone: canonicalPhone,
          current_stamps: 0,
          total_visits: 0,
          consent_accepted_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (insertError || !createdMember) {
        console.error('loyalty_members insert error:', insertError);
        return { success: false, error: 'حصلت مشكلة أثناء إنشاء بطاقتك، جرب تاني.' };
      }
      member = createdMember;
    } else {
      const updates: { first_name?: string; phone?: string } = {};
      if (cleanName && cleanName !== member.first_name) updates.first_name = cleanName;
      if (!member.phone || member.phone !== canonicalPhone) updates.phone = canonicalPhone;

      if (Object.keys(updates).length > 0) {
        const { data: updatedRec } = await admin
          .from('loyalty_members')
          .update(updates)
          .eq('id', member.id)
          .select('*')
          .single();
        if (updatedRec) member = updatedRec;
      }
    }

    return await applyStampOrReturnState(program, member, slug, tableCode, ipHash);
  } catch (err) {
    console.error('lookupOrRegisterAndStamp error:', err);
    return { success: false, error: 'المطعم غير متاح حالياً أو الإنترنت ضعيف، جرب تاني.' };
  }
}

/**
 * 2. Returning customer stamp using remembered HttpOnly session cookie + Cashier PIN.
 */
export async function stampReturningMemberAction(
  slug: string,
  pin: string,
  tableCode?: string
): Promise<LoyaltyActionResult> {
  try {
    if (!slug) {
      return { success: false, error: 'رابط المطعم غير صالح.' };
    }

    const cookieStore = await cookies();
    const token = cookieStore.get(`loyalty_sess_${slug}`)?.value;
    if (!token) {
      return {
        success: false,
        error: 'الجلسة انتهت، اكتب رقم موبايلك مرة واحدة لاسترجاع أختامك.',
      };
    }

    const session = verifyLoyaltySession(token);
    if (!session) {
      cookieStore.delete(`loyalty_sess_${slug}`);
      return {
        success: false,
        error: 'جلسة غير صالحة، اكتب رقم موبايلك لاسترجاع بطاقتك.',
      };
    }

    const admin = getSupabaseAdmin();
    const { data: program, error: progError } = await admin
      .from('loyalty_programs')
      .select('*')
      .eq('id', session.programId)
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();

    if (progError || !program) {
      return { success: false, error: 'المطعم غير متاح حالياً.' };
    }

    const { data: member } = await admin
      .from('loyalty_members')
      .select('*')
      .eq('id', session.memberId)
      .eq('program_id', program.id)
      .maybeSingle();

    if (!member) {
      cookieStore.delete(`loyalty_sess_${slug}`);
      return {
        success: false,
        error: 'لم نجد البطاقة، سجل برقم الموبايل.',
      };
    }

    const ipHash = await getHashedClientIp();
    const deviceKey = await getOrCreateDeviceKey(ipHash);

    const pinCheck = await checkRateLimitAndVerifyPin(
      program,
      member.phone_hash ? member.phone_hash.slice(0, 24) : member.id,
      deviceKey,
      pin
    );
    if (!pinCheck.ok) {
      return { success: false, error: pinCheck.error };
    }

    return await applyStampOrReturnState(program, member, slug, tableCode, ipHash);
  } catch (err) {
    console.error('stampReturningMemberAction error:', err);
    return { success: false, error: 'حصل خطأ مؤقت، جرب تاني.' };
  }
}

/**
 * 3. Read member card state on initial SSR load of /l/[slug].
 */
export async function getMemberCardState(slug: string): Promise<LoyaltyActionResult> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(`loyalty_sess_${slug}`)?.value;
    if (!token) {
      return { success: false };
    }

    const payload = verifyLoyaltySession(token);
    if (!payload) {
      return { success: false };
    }

    const admin = getSupabaseAdmin();
    const { data: rawProgram } = await admin
      .from('loyalty_programs')
      .select(PUBLIC_PROGRAM_COLUMNS)
      .eq('id', payload.programId)
      .eq('slug', slug)
      .maybeSingle();

    if (!rawProgram || !rawProgram.is_active) {
      return { success: false };
    }

    const { data: member } = await admin
      .from('loyalty_members')
      .select('*')
      .eq('id', payload.memberId)
      .eq('program_id', rawProgram.id)
      .maybeSingle();

    if (!member) {
      return { success: false };
    }

    const { data: activeVoucher } = await admin
      .from('loyalty_vouchers')
      .select('*')
      .eq('member_id', member.id)
      .eq('program_id', rawProgram.id)
      .eq('status', 'active')
      .maybeSingle();

    const cooldown = calculateCooldown(member.last_visit_at, rawProgram.cooldown_hours);

    return {
      success: true,
      status: activeVoucher
        ? 'active_voucher'
        : cooldown.inCooldown
        ? 'cooldown'
        : 'ready',
      remainingHours: cooldown.remainingHours,
      remainingMinutes: cooldown.remainingMinutes,
      member: toPublicMember(member),
      program: toPublicProgram(rawProgram as PublicLoyaltyProgram),
      activeVoucher: activeVoucher || null,
    };
  } catch (err) {
    console.error('getMemberCardState error:', err);
    return { success: false };
  }
}

/**
 * 4. Atomic Cashier Redemption for Free Meal Voucher.
 */
export async function redeemVoucherAction(
  slug: string,
  voucherId: string,
  pin: string,
  tableCode?: string
): Promise<LoyaltyActionResult> {
  try {
    if (!slug || !voucherId) {
      return { success: false, error: 'بيانات القسيمة غير مكتملة.' };
    }

    const admin = getSupabaseAdmin();
    const { data: program } = await admin
      .from('loyalty_programs')
      .select('*')
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();

    if (!program) {
      return { success: false, error: 'المطعم غير متاح حالياً.' };
    }

    const ipHash = await getHashedClientIp();
    const deviceKey = await getOrCreateDeviceKey(ipHash);

    const pinCheck = await checkRateLimitAndVerifyPin(program, `v:${voucherId}`, deviceKey, pin);
    if (!pinCheck.ok) {
      return { success: false, error: pinCheck.error };
    }

    const { data: voucherRow } = await admin
      .from('loyalty_vouchers')
      .select('id, program_id, member_id, status')
      .eq('id', voucherId)
      .eq('program_id', program.id)
      .maybeSingle();

    if (!voucherRow || voucherRow.status !== 'active') {
      return { success: false, error: 'القسيمة اتصرفت قبل كده أو غير صالحة.' };
    }

    const { data: rpcResult, error: rpcError } = await admin.rpc('redeem_loyalty_voucher', {
      p_voucher_id: voucherId,
      p_table_code: sanitizeTableCode(tableCode),
    });

    if (rpcError) {
      console.error('redeem_loyalty_voucher RPC error:', rpcError);
      return { success: false, error: 'تعذر تأكيد الصرف حالياً، جرب تاني.' };
    }

    const result = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
    if (!result || !result.success) {
      return {
        success: false,
        error: result?.message || 'القسيمة مستخدمة مسبقاً أو غير صالحة.',
      };
    }

    revalidatePath(`/l/${slug}`);

    const updatedState = await getMemberCardState(slug);
    return {
      ...updatedState,
      success: true,
      status: 'redeemed',
      activeVoucher: null,
    };
  } catch (err) {
    console.error('redeemVoucherAction error:', err);
    return { success: false, error: 'حصل خطأ أثناء صرف القسيمة.' };
  }
}

/**
 * 5. Read-only Card Recovery by Phone (never awards a stamp without Cashier PIN).
 */
export async function recoverMemberCardByPhoneAction(
  slug: string,
  rawPhone: string
): Promise<LoyaltyActionResult & { notFoundInProgram?: boolean }> {
  try {
    if (!slug) {
      return { success: false, error: 'رابط المطعم غير صالح.' };
    }

    const canonicalPhone = normalizeEgyptianPhone(rawPhone);
    if (!canonicalPhone) {
      return {
        success: false,
        error: 'رقم الموبايل غلط — اكتب رقم مصري من 11 رقم (مثال: 01012345678).',
      };
    }

    const admin = getSupabaseAdmin();
    const { data: rawProgram } = await admin
      .from('loyalty_programs')
      .select(PUBLIC_PROGRAM_COLUMNS)
      .eq('slug', slug)
      .maybeSingle();

    if (!rawProgram || !rawProgram.is_active) {
      return { success: false, error: 'المطعم غير متاح حالياً.' };
    }

    const ipHash = await getHashedClientIp();
    const deviceKey = await getOrCreateDeviceKey(ipHash);
    const lookupActorKey = `recover:${deviceKey}`;
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    const { count: recentMisses } = await admin
      .from('loyalty_pin_attempts')
      .select('*', { count: 'exact', head: true })
      .eq('program_id', rawProgram.id)
      .eq('actor_key', lookupActorKey)
      .gte('attempted_at', fifteenMinsAgo);

    if ((recentMisses || 0) >= 8) {
      return {
        success: false,
        error: 'محاولات بحث كتيرة، استنى دقايق وجرب تاني.',
      };
    }

    const phoneHash = hashPhone(canonicalPhone);
    const { data: member } = await admin
      .from('loyalty_members')
      .select('*')
      .eq('program_id', rawProgram.id)
      .eq('phone_hash', phoneHash)
      .maybeSingle();

    if (!member) {
      await admin.from('loyalty_pin_attempts').insert({
        program_id: rawProgram.id,
        actor_key: lookupActorKey,
      });
      return {
        success: false,
        notFoundInProgram: true,
        error: 'مالقيناش أختام بالرقم ده هنا — سجل كعميل جديد بكود الكاشير.',
      };
    }

    const { data: activeVoucher } = await admin
      .from('loyalty_vouchers')
      .select('*')
      .eq('member_id', member.id)
      .eq('program_id', rawProgram.id)
      .eq('status', 'active')
      .maybeSingle();

    const cooldown = calculateCooldown(member.last_visit_at, rawProgram.cooldown_hours);

    await setSessionCookie(slug, member.id, rawProgram.id);
    revalidatePath(`/l/${slug}`);

    return {
      success: true,
      status: activeVoucher
        ? 'active_voucher'
        : cooldown.inCooldown
        ? 'cooldown'
        : 'ready',
      remainingHours: cooldown.remainingHours,
      remainingMinutes: cooldown.remainingMinutes,
      member: toPublicMember(member),
      program: toPublicProgram(rawProgram as PublicLoyaltyProgram),
      activeVoucher: activeVoucher || null,
    };
  } catch (err) {
    console.error('recoverMemberCardByPhoneAction error:', err);
    return { success: false, error: 'تعذر استرجاع البطاقة حالياً، جرب تاني.' };
  }
}

export async function switchAccountAction(slug: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(`loyalty_sess_${slug}`);
  revalidatePath(`/l/${slug}`);
}

async function setSessionCookie(slug: string, memberId: string, programId: string): Promise<void> {
  const token = signLoyaltySession({ memberId, programId });
  const cookieStore = await cookies();
  cookieStore.set({
    name: `loyalty_sess_${slug}`,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
  });
}
