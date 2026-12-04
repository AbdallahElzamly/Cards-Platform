'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import { hashActivationCode, normalizeActivationCode } from '@/lib/activation-codes';
import { resolveGoogleMapsReviewLink } from '@/lib/google-maps-resolver';
import { captureInitialReviewBaselineIfMissing } from '@/lib/card-reviews-service';
import { CardSocialLinks, CardSurfaceTheme, parseSocialLinks } from '@/types/smart-cards';

function normalizeUrl(
  raw: string | null | undefined,
  platform?: 'linkedin' | 'instagram' | 'facebook' | 'tiktok' | 'telegram' | 'x' | 'youtube'
): string | undefined {
  const val = (raw || '').trim();
  if (!val) return undefined;
  if (/^https?:\/\//i.test(val)) {
    const check = validateSafeExternalUrl(val);
    return check.ok ? check.url : undefined;
  }

  const cleanHandle = val.replace(/^@+/, '');
  if (!val.includes('.') && !val.includes('/')) {
    if (platform === 'instagram') return `https://www.instagram.com/${cleanHandle}`;
    if (platform === 'tiktok') return `https://www.tiktok.com/@${cleanHandle}`;
    if (platform === 'telegram') return `https://t.me/${cleanHandle}`;
    if (platform === 'facebook') return `https://www.facebook.com/${cleanHandle}`;
    if (platform === 'linkedin') return `https://www.linkedin.com/in/${cleanHandle}`;
    if (platform === 'x') return `https://x.com/${cleanHandle}`;
    if (platform === 'youtube') return `https://www.youtube.com/@${cleanHandle}`;
  }

  const check = validateSafeExternalUrl(val);
  return check.ok ? check.url : undefined;
}

function buildCleanSlug(name: string, fallbackCode: string): string {
  const ascii = name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const suffix = Math.floor(100 + Math.random() * 900);
  if (ascii.length >= 2) {
    return `${ascii}-${suffix}`;
  }
  return `card-${fallbackCode.toLowerCase()}-${suffix}`;
}

export async function activateAccountForCardAction(payload: {
  code: string;
  authMode: 'signup' | 'signin';
  email: string;
  password: string;
  displayName?: string;
}): Promise<{ success: boolean; error?: string; email?: string }> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAdminConfigured || !env.isAuthConfigured) {
      return { success: false, error: 'إعدادات النظام غير مكتملة على السيرفر.' };
    }

    const cleanEmail = (payload.email || '').trim().toLowerCase();
    const password = payload.password || '';
    const code = (payload.code || '').trim().toUpperCase();

    if (!code) {
      return { success: false, error: 'كود الكارت غير صالح.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'اكتب بريد إلكتروني صحيح.' };
    }
    if (password.length < 6) {
      return { success: false, error: 'كلمة السر لازم تكون 6 خانات على الأقل.' };
    }

    const emailKey = crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 24);
    const rate = await consumeRateLimit({
      scope: payload.authMode === 'signup' ? 'auth_signup_ip' : 'auth_signin_ip',
      targetId: emailKey,
      maxRequests: 8,
      windowSeconds: 900,
    });
    if (!rate.allowed) {
      return { success: false, error: 'محاولات كتيرة في وقت قصير — استنى 15 دقيقة وجرب تاني.' };
    }

    const supabaseAdmin = getSupabaseAdmin();
    const supabase = await createSupabaseServerClient();

    if (payload.authMode === 'signup') {
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: payload.displayName?.trim() || 'صاحب الكارت',
          account_kind: 'individual',
        },
      });

      if (createErr || !created.user) {
        const msg = (createErr?.message || '').toLowerCase();
        if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
          return {
            success: false,
            error: 'الإيميل ده متسجل قبل كده — اختار «عندي حساب» وسجّل دخول.',
          };
        }
        return { success: false, error: 'تعذر فتح الحساب، جرب إيميل تاني أو سجل دخول.' };
      }
    }

    const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (signInErr || !signInData.user) {
      return { success: false, error: 'الإيميل أو كلمة السر غلط.' };
    }

    return { success: true, email: signInData.user.email || cleanEmail };
  } catch (err) {
    console.error('activateAccountForCardAction error:', err);
    return { success: false, error: 'تعذر التحقق من الحساب، جرب تاني.' };
  }
}

export interface ActivationStepPayload {
  code: string;
  activationCode?: string;
  productType?: 'business' | 'review';
  targetUrl?: string;
  fullName?: string;
  jobTitle?: string;
  company?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  linkedin?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  telegram?: string;
  x?: string;
  youtube?: string;
  surfaceTheme?: CardSurfaceTheme;
}

function isMissingTableOrColError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    Boolean(err.message?.includes('card_activation_codes')) ||
    Boolean(err.message?.includes('google_place_id'))
  );
}

async function verifyCardActivationSecret(params: {
  supabaseAdmin: ReturnType<typeof getSupabaseAdmin>;
  cardId: string;
  activationSecret: string;
}): Promise<{ ok: true; activationRowId: string | null } | { ok: false; error: string }> {
  const cleanSecret = normalizeActivationCode(params.activationSecret);
  if (cleanSecret.length < 6) {
    return { ok: false, error: 'أدخل كود التفعيل السري المطبوع مع الكارت (KW-XXXX-XXXX).' };
  }

  const codeHash = hashActivationCode(cleanSecret);
  const { data: rows, error: lookupErr } = await params.supabaseAdmin
    .from('card_activation_codes')
    .select('id, code_hash, used_at, revoked_at')
    .eq('card_id', params.cardId)
    .is('used_at', null)
    .is('revoked_at', null);

  if (lookupErr) {
    if (isMissingTableOrColError(lookupErr)) {
      return { ok: true, activationRowId: null };
    }
    return { ok: false, error: 'تعذر التحقق من كود التفعيل حالياً.' };
  }

  if (!rows || rows.length === 0) {
    // Fallback check: see if any code was already used/revoked for this card
    const { data: anyCodes } = await params.supabaseAdmin
      .from('card_activation_codes')
      .select('id')
      .eq('card_id', params.cardId)
      .limit(1);

    if (anyCodes && anyCodes.length > 0) {
      return { ok: false, error: 'تم استخدام كود التفعيل السري من قبل أو تم إلغاؤه.' };
    }
    // Legacy pre-v2 batch card without generated secret code
    return { ok: true, activationRowId: null };
  }

  const matched = rows.find((r) => r.code_hash === codeHash);
  if (!matched) {
    return { ok: false, error: 'كود التفعيل السري غير صحيح. راجع الكارت أو الورقة المرفقة.' };
  }

  return { ok: true, activationRowId: matched.id };
}

export async function previewGoogleReviewSetupAction(payload: {
  code: string;
  activationCode: string;
  mapsInput: string;
}): Promise<{
  success: boolean;
  error?: string;
  preview?: {
    placeName: string;
    placeId: string | null;
    reviewUrl: string;
    resolvedFromShortLink: boolean;
    source: string;
  };
}> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAdminConfigured || !env.isAuthConfigured) {
      return { success: false, error: 'إعدادات النظام غير مكتملة على السيرفر.' };
    }

    const code = (payload.code || '').trim().toUpperCase();
    if (!code) {
      return { success: false, error: 'كود الكارت غير صالح.' };
    }

    const [cardRate, ipRate, resolveRate] = await Promise.all([
      consumeRateLimit({
        scope: 'activation_verify_card',
        targetId: code,
        maxRequests: 5,
        windowSeconds: 900,
      }),
      consumeRateLimit({
        scope: 'activation_verify_ip',
        targetId: 'global',
        maxRequests: 15,
        windowSeconds: 900,
      }),
      consumeRateLimit({
        scope: 'maps_resolve_ip',
        targetId: 'global',
        maxRequests: 15,
        windowSeconds: 600,
      }),
    ]);

    if (!cardRate.allowed || !ipRate.allowed || !resolveRate.allowed) {
      return {
        success: false,
        error: 'محاولات كثيرة في وقت قصير — استنى 15 دقيقة وجرب تاني.',
      };
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: card, error: cardErr } = await supabaseAdmin
      .from('cards')
      .select('id, code, product, status, owner_id, target_url')
      .eq('code', code)
      .maybeSingle();

    if (cardErr || !card) {
      return { success: false, error: 'هذا الكارت غير مسجل في النظام.' };
    }

    if (card.status === 'suspended' || card.status === 'lost') {
      return { success: false, error: 'هذا الكارت موقوف أو مفقود ولا يمكن تفعيله.' };
    }

    if (card.product !== 'review') {
      return { success: false, error: 'هذا الكارت غير مخصص لتقييمات جوجل.' };
    }

    const secretCheck = await verifyCardActivationSecret({
      supabaseAdmin,
      cardId: card.id,
      activationSecret: payload.activationCode,
    });

    if (!secretCheck.ok) {
      return { success: false, error: secretCheck.error };
    }

    const resolved = await resolveGoogleMapsReviewLink(payload.mapsInput);
    if (!resolved.ok) {
      return { success: false, error: resolved.error };
    }

    return {
      success: true,
      preview: {
        placeName: resolved.placeName,
        placeId: resolved.placeId,
        reviewUrl: resolved.reviewUrl,
        resolvedFromShortLink: resolved.resolvedFromShortLink,
        source: resolved.source,
      },
    };
  } catch (err) {
    console.error('previewGoogleReviewSetupAction error:', err);
    return { success: false, error: 'حصلت مشكلة أثناء فحص الرابط، جرب تاني.' };
  }
}

export async function confirmGoogleReviewSetupAction(payload: {
  code: string;
  activationCode: string;
  mapsInput: string;
  authMode?: 'signup' | 'signin';
  email?: string;
  password?: string;
  displayName?: string;
}): Promise<{
  success: boolean;
  error?: string;
  reviewUrl?: string;
  placeName?: string;
}> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAdminConfigured || !env.isAuthConfigured) {
      return { success: false, error: 'إعدادات النظام غير مكتملة على السيرفر.' };
    }

    const code = (payload.code || '').trim().toUpperCase();
    if (!code) {
      return { success: false, error: 'كود الكارت غير صالح.' };
    }

    const [cardRate, ipRate] = await Promise.all([
      consumeRateLimit({
        scope: 'activation_verify_card',
        targetId: code,
        maxRequests: 5,
        windowSeconds: 900,
      }),
      consumeRateLimit({
        scope: 'activation_verify_ip',
        targetId: 'global',
        maxRequests: 15,
        windowSeconds: 900,
      }),
    ]);

    if (!cardRate.allowed || !ipRate.allowed) {
      return {
        success: false,
        error: 'محاولات كثيرة في وقت قصير — استنى 15 دقيقة وجرب تاني.',
      };
    }

    const supabaseAdmin = getSupabaseAdmin();
    const supabase = await createSupabaseServerClient();
    let {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user && payload.email && payload.password) {
      const authRes = await activateAccountForCardAction({
        code,
        authMode: payload.authMode === 'signin' ? 'signin' : 'signup',
        email: payload.email,
        password: payload.password,
        displayName: payload.displayName,
      });
      if (!authRes.success) {
        return { success: false, error: authRes.error };
      }
      const refreshed = await supabase.auth.getUser();
      user = refreshed.data.user;
    }

    const { data: card, error: cardErr } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (cardErr || !card) {
      return { success: false, error: 'هذا الكارت غير مسجل في النظام.' };
    }

    if (card.status === 'suspended' || card.status === 'lost') {
      return { success: false, error: 'هذا الكارت موقوف أو مفقود ولا يمكن تفعيله.' };
    }

    if (card.status === 'active' && card.target_url) {
      return { success: false, error: 'هذا الكارت مفعّل ومربوط بالفعل. يمكنك تعديله من لوحة التحكم.' };
    }

    if (!user && !card.owner_id) {
      return {
        success: false,
        error: 'أنشئ حساب أو سجّل دخول فوق عشان الكارت يتربط بحسابك وتقدر تعدله في أي وقت.',
      };
    }

    const secretCheck = await verifyCardActivationSecret({
      supabaseAdmin,
      cardId: card.id,
      activationSecret: payload.activationCode,
    });

    if (!secretCheck.ok) {
      return { success: false, error: secretCheck.error };
    }

    const resolved = await resolveGoogleMapsReviewLink(payload.mapsInput);
    if (!resolved.ok) {
      return { success: false, error: resolved.error };
    }

    const effectiveOwnerId = card.owner_id || user?.id || null;

    // Atomically mark single-use activation code as consumed BEFORE updating card
    if (secretCheck.activationRowId) {
      const { data: consumed, error: consumeErr } = await supabaseAdmin
        .from('card_activation_codes')
        .update({
          used_at: new Date().toISOString(),
          used_by: effectiveOwnerId,
        })
        .eq('id', secretCheck.activationRowId)
        .is('used_at', null)
        .is('revoked_at', null)
        .select('id');

      if (consumeErr || !consumed || consumed.length === 0) {
        return {
          success: false,
          error: 'تم استخدام كود التفعيل السري للتو. لا يمكن إعادة استخدامه.',
        };
      }
    }

    const nextChangeCount = (typeof card.target_change_count === 'number' ? card.target_change_count : 0) + 1;
    const { error: updateErr } = await supabaseAdmin
      .from('cards')
      .update({
        owner_id: effectiveOwnerId,
        status: 'active',
        product: 'review',
        target_url: resolved.reviewUrl,
        google_place_id: resolved.placeId,
        google_place_name: resolved.placeName,
        target_change_count: nextChangeCount,
      })
      .eq('id', card.id);

    if (updateErr && isMissingTableOrColError(updateErr)) {
      const { error: fallbackUpdateErr } = await supabaseAdmin
        .from('cards')
        .update({
          owner_id: effectiveOwnerId,
          status: 'active',
          product: 'review',
          target_url: resolved.reviewUrl,
        })
        .eq('id', card.id);
      if (fallbackUpdateErr) {
        return { success: false, error: 'تعذر حفظ رابط التقييم.' };
      }
    } else if (updateErr) {
      return { success: false, error: `تعذر ربط الكارت: ${updateErr.message}` };
    }

    // Best-effort audit log entry
    try {
      await supabaseAdmin.from('card_target_changes').insert({
        card_id: card.id,
        changed_by_user_id: user?.id || effectiveOwnerId,
        changed_by_email: user?.email || null,
        changed_by_role: 'activation',
        old_target_url: card.target_url || null,
        new_target_url: resolved.reviewUrl,
        old_place_name: card.google_place_name || null,
        new_place_name: resolved.placeName,
        old_place_id: card.google_place_id || null,
        new_place_id: resolved.placeId,
        reason: 'تفعيل أول مرة بالكود السري',
      });
    } catch {
      // ignore if audit table pending migration
    }

    if (resolved.placeId) {
      await captureInitialReviewBaselineIfMissing({
        cardId: card.id,
        placeId: resolved.placeId,
        placeName: resolved.placeName,
        capturedBy: user?.id || effectiveOwnerId,
      });
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    revalidatePath(`/activate/${code}`);
    revalidatePath(`/q/${code}`);

    return {
      success: true,
      reviewUrl: resolved.reviewUrl,
      placeName: resolved.placeName,
    };
  } catch (err) {
    console.error('confirmGoogleReviewSetupAction error:', err);
    return { success: false, error: 'حصلت مشكلة مؤقتة أثناء التفعيل، جرب تاني.' };
  }
}

export async function saveActivationStepAction(
  payload: ActivationStepPayload
): Promise<{
  success: boolean;
  error?: string;
  slug?: string;
  cardId?: string;
}> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAdminConfigured || !env.isAuthConfigured) {
      return { success: false, error: 'إعدادات النظام غير مكتملة على السيرفر.' };
    }

    const code = (payload.code || '').trim().toUpperCase();
    if (!code) {
      return { success: false, error: 'كود الكارت غير صالح.' };
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: 'سجّل الدخول الأول عشان تحفظ بيانات بطاقتك.' };
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: card, error: cardErr } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('code', code)
      .single();

    if (cardErr || !card) {
      return { success: false, error: 'هذا الكارت غير مسجل في النظام.' };
    }

    if (card.status === 'suspended' || card.status === 'lost') {
      return {
        success: false,
        error: 'هذا الكارت موقوف أو مبلغ عن فقدانه ولا يمكن تفعيله حالياً.',
      };
    }

    const isCorporateBatch = Boolean(
      card.batch_name &&
        (card.batch_name.startsWith('CORP-') || card.batch_name.startsWith('ORG-'))
    );

    if (isCorporateBatch && !isSuperAdminEmail(user.email)) {
      const { data: authorizedCo } = await supabaseAdmin
        .from('companies')
        .select('id')
        .eq('batch_name', card.batch_name)
        .ilike('contact_email', user.email || '')
        .maybeSingle();

      if (!authorizedCo) {
        return {
          success: false,
          error: 'هذا الكارت مخصص لأسطول شركة ويتم تفعيله من خلال مسؤول الشركة.',
        };
      }
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('*')
      .eq('card_id', card.id)
      .maybeSingle();

    const existingSocials = parseSocialLinks(existingBc?.social_links);
    const isAdminProvisioned = Boolean(existingSocials.admin_provisioned);
    const isOwnerOrAdmin =
      (card.owner_id && card.owner_id === user.id) || isSuperAdminEmail(user.email);

    if (
      card.status === 'active' &&
      card.owner_id &&
      card.owner_id !== user.id &&
      !isAdminProvisioned &&
      !isSuperAdminEmail(user.email)
    ) {
      return {
        success: false,
        error: 'هذا الكارت مفعل ومرتبط بحساب عميل آخر بالفعل.',
      };
    }

    // Require secret activation code if the card has an unused secret code and caller is not already owner/admin
    if (!isOwnerOrAdmin) {
      const { data: activeSecretRows, error: secretCheckErr } = await supabaseAdmin
        .from('card_activation_codes')
        .select('id')
        .eq('card_id', card.id)
        .is('used_at', null)
        .is('revoked_at', null)
        .limit(1);

      if (!secretCheckErr && activeSecretRows && activeSecretRows.length > 0) {
        if (!payload.activationCode) {
          return {
            success: false,
            error: 'هذا الكارت يتطلب إدخال كود التفعيل السري المرفق معه.',
          };
        }
        const verified = await verifyCardActivationSecret({
          supabaseAdmin,
          cardId: card.id,
          activationSecret: payload.activationCode,
        });
        if (!verified.ok) {
          return { success: false, error: verified.error };
        }
        if (verified.activationRowId) {
          const { data: consumed } = await supabaseAdmin
            .from('card_activation_codes')
            .update({ used_at: new Date().toISOString(), used_by: user.id })
            .eq('id', verified.activationRowId)
            .is('used_at', null)
            .is('revoked_at', null)
            .select('id');
          if (!consumed || consumed.length === 0) {
            return { success: false, error: 'تم استخدام كود التفعيل السري بالفعل.' };
          }
        }
      } else if (isAdminProvisioned && card.owner_id && card.owner_id !== user.id) {
        return {
          success: false,
          error: 'هذا الكارت مخصص لحساب آخر. تواصل مع الإدارة لنقل الملكية.',
        };
      }
    }

    const productType = payload.productType === 'review' ? 'review' : card.product === 'review' && !payload.productType ? 'review' : 'business';
    let safeTargetUrl = card.target_url;
    if (productType === 'review' && payload.targetUrl !== undefined) {
      const urlCheck = validateSafeExternalUrl(payload.targetUrl);
      if (!urlCheck.ok) {
        return { success: false, error: urlCheck.error };
      }
      safeTargetUrl = urlCheck.url;
    }

    const { error: updateErr } = await supabaseAdmin
      .from('cards')
      .update({
        owner_id: user.id,
        status: 'active',
        product: productType,
        target_url: productType === 'review' ? safeTargetUrl : card.target_url,
      })
      .eq('id', card.id);

    if (updateErr) {
      return { success: false, error: `تعذر ربط الكارت: ${updateErr.message}` };
    }

    let slug = existingBc?.slug || '';

    if (productType === 'business') {
      const fullName =
        (payload.fullName !== undefined ? payload.fullName.trim() : existingBc?.full_name) ||
        user.user_metadata?.full_name ||
        'صاحب الكارت';
      const jobTitle =
        payload.jobTitle !== undefined ? payload.jobTitle.trim() || null : existingBc?.job_title ?? null;
      const company =
        payload.company !== undefined ? payload.company.trim() || null : existingBc?.company ?? null;
      const phone =
        payload.phone !== undefined ? payload.phone.trim() || null : existingBc?.phone ?? null;
      const whatsapp =
        payload.whatsapp !== undefined
          ? payload.whatsapp.trim() || null
          : existingBc?.whatsapp ?? phone ?? null;
      const email =
        payload.email !== undefined
          ? payload.email.trim() || null
          : existingBc?.email ?? user.email ?? null;
      const website =
        payload.website !== undefined
          ? normalizeUrl(payload.website) || null
          : existingBc?.website ?? null;

      const updatedSocials: CardSocialLinks = {
        ...existingSocials,
        linkedin:
          payload.linkedin !== undefined
            ? normalizeUrl(payload.linkedin, 'linkedin')
            : existingSocials.linkedin,
        instagram:
          payload.instagram !== undefined
            ? normalizeUrl(payload.instagram, 'instagram')
            : existingSocials.instagram,
        facebook:
          payload.facebook !== undefined
            ? normalizeUrl(payload.facebook, 'facebook')
            : existingSocials.facebook,
        tiktok:
          payload.tiktok !== undefined
            ? normalizeUrl(payload.tiktok, 'tiktok')
            : existingSocials.tiktok,
        telegram:
          payload.telegram !== undefined
            ? normalizeUrl(payload.telegram, 'telegram')
            : existingSocials.telegram,
        x: payload.x !== undefined ? normalizeUrl(payload.x, 'x') : existingSocials.x,
        youtube:
          payload.youtube !== undefined
            ? normalizeUrl(payload.youtube, 'youtube')
            : existingSocials.youtube,
        surface_theme: payload.surfaceTheme || existingSocials.surface_theme || 'obsidian',
        admin_provisioned: false,
      };

      if (existingBc?.id) {
        slug = existingBc.slug;
        const { error: bcUpdateErr } = await supabaseAdmin
          .from('business_cards')
          .update({
            full_name: fullName,
            job_title: jobTitle,
            company,
            phone,
            whatsapp,
            email,
            website,
            social_links: updatedSocials,
            is_active: true,
          })
          .eq('id', existingBc.id);

        if (bcUpdateErr) {
          return { success: false, error: 'تعذر تحديث بيانات البطاقة.' };
        }
      } else {
        slug = buildCleanSlug(fullName, code);
        const { error: bcInsertErr } = await supabaseAdmin.from('business_cards').insert({
          card_id: card.id,
          slug,
          full_name: fullName,
          job_title: jobTitle,
          company,
          phone,
          whatsapp,
          email,
          website,
          theme_color: '#0B0B0F',
          social_links: updatedSocials,
          is_active: true,
        });

        if (bcInsertErr) {
          return { success: false, error: 'تعذر إنشاء صفحة الكارت.' };
        }
      }
    }

    revalidatePath('/dashboard');
    revalidatePath(`/activate/${code}`);
    if (slug) revalidatePath(`/c/${slug}`);

    return { success: true, slug, cardId: card.id };
  } catch (err: unknown) {
    console.error('saveActivationStepAction error:', err);
    return { success: false, error: 'حصلت مشكلة مؤقتة أثناء الحفظ، جرب تاني.' };
  }
}

export async function activateCardAction(
  formData: FormData
): Promise<{
  success: boolean;
  error?: string;
  slug?: string;
  message?: string;
}> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAdminConfigured || !env.isAuthConfigured) {
      return {
        success: false,
        error: `إعدادات النظام غير مكتملة (${env.missingVars.join(', ')}).`,
      };
    }

    const rawCode = formData.get('code')?.toString() || '';
    const code = rawCode.trim().toUpperCase();
    const productType = formData.get('product_type')?.toString() === 'review' ? 'review' : 'business';
    const rawTarget = formData.get('target_url')?.toString() || '';

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const accountEmail = (formData.get('account_email')?.toString() || '').trim().toLowerCase();
      const accountPassword = formData.get('account_password')?.toString() || '';
      const authMode = formData.get('auth_mode')?.toString() === 'signin' ? 'signin' : 'signup';
      const displayName = (formData.get('full_name')?.toString() || '').trim();

      const authRes = await activateAccountForCardAction({
        code,
        authMode,
        email: accountEmail,
        password: accountPassword,
        displayName,
      });

      if (!authRes.success) {
        return { success: false, error: authRes.error };
      }
    }

    return await saveActivationStepAction({
      code,
      productType,
      targetUrl: rawTarget || undefined,
      fullName: formData.get('full_name')?.toString(),
      jobTitle: formData.get('job_title')?.toString(),
      company: formData.get('company')?.toString(),
      phone: formData.get('phone')?.toString(),
      whatsapp: formData.get('whatsapp')?.toString(),
      email: formData.get('email')?.toString(),
      website: formData.get('website')?.toString(),
      linkedin: formData.get('linkedin')?.toString(),
      instagram: formData.get('instagram')?.toString(),
      facebook: formData.get('facebook')?.toString(),
      tiktok: formData.get('tiktok')?.toString(),
      telegram: formData.get('telegram')?.toString(),
      surfaceTheme: (formData.get('surface_theme')?.toString() as CardSurfaceTheme) || undefined,
    });
  } catch (err: unknown) {
    console.error('activateCardAction error:', err);
    const message = err instanceof Error ? err.message : 'حصل خطأ غير متوقع أثناء تفعيل الكارت';
    return { success: false, error: message };
  }
}
