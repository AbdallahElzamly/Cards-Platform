'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import { consumeRateLimit } from '@/lib/rate-limit';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import { getKuwiOrderHref } from '@/lib/brand-config';
import {
  FREE_DIGITAL_BATCH_NAME,
  buildFreeProfileSlug,
  buildOrderCardWhatsAppMessage,
  isFreeDigitalProfile,
  normalizeEgyptianPhoneSimple,
} from '@/lib/free-profile';
import {
  CardOrderRequesterType,
  CardOrderSurface,
  CardSocialLinks,
  parseSocialLinks,
} from '@/types/smart-cards';

export interface CreateFreeProfilePayload {
  fullName: string;
  jobTitle?: string;
  company?: string;
  phone?: string;
  whatsapp?: string;
  website?: string;
  linkedin?: string;
  instagram?: string;
  googleReviewUrl?: string;
  profileLabel?: string;
  email?: string;
  password?: string;
  bCheck?: string;
}

export interface CreateFreeProfileResult {
  success: boolean;
  error?: string;
  errorCode?: 'EMAIL_EXISTS' | 'RATE_LIMITED' | 'VALIDATION' | 'GENERIC';
  slug?: string;
  cardId?: string;
  code?: string;
  alreadyExisted?: boolean;
}

export interface SubmitCardOrderPayload {
  sourceCardId?: string;
  sourceSlug?: string;
  sourceSurface: CardOrderSurface;
  requesterName: string;
  requesterPhone: string;
  requesterNote?: string;
  bCheck?: string;
}

export interface SubmitCardOrderResult {
  success: boolean;
  error?: string;
  requestId?: string;
  requestCode?: string;
  whatsappHref?: string;
  deduplicated?: boolean;
}

function generateSixCharCode(): string {
  const chars = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function hashKey(raw: string): string {
  return crypto.createHash('sha256').update(raw.trim().toLowerCase()).digest('hex').slice(0, 24);
}

function normalizeOptionalSocial(
  raw: string | undefined,
  platform?: 'linkedin' | 'instagram'
): string | undefined {
  const val = (raw || '').trim();
  if (!val) return undefined;

  if (/^https?:\/\//i.test(val)) {
    const check = validateSafeExternalUrl(val);
    return check.ok ? check.url : undefined;
  }

  const handle = val.replace(/^@+/, '');
  if (!val.includes('.') && !val.includes('/')) {
    if (platform === 'instagram') return `https://www.instagram.com/${handle}`;
    if (platform === 'linkedin') return `https://www.linkedin.com/in/${handle}`;
  }

  const check = validateSafeExternalUrl(val);
  return check.ok ? check.url : undefined;
}

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    Boolean(err.message?.includes('is_free_profile'))
  );
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    Boolean(err.message?.includes('card_order_requests'))
  );
}

export async function createFreeDigitalProfileAction(
  payload: CreateFreeProfilePayload
): Promise<CreateFreeProfileResult> {
  try {
    if (payload.bCheck && payload.bCheck.trim().length > 0) {
      return { success: false, errorCode: 'VALIDATION', error: 'تعذر إكمال الطلب.' };
    }

    const env = getServerSupabaseEnv();
    if (!env.isAuthConfigured || !env.isAdminConfigured) {
      return {
        success: false,
        errorCode: 'GENERIC',
        error: 'إعدادات النظام غير مكتملة على السيرفر حالياً.',
      };
    }

    const fullName = (payload.fullName || '').trim().slice(0, 80);
    if (fullName.length < 2) {
      return {
        success: false,
        errorCode: 'VALIDATION',
        error: 'اكتب اسمك الكامل (حرفين على الأقل) عشان يظهر على بروفايلك.',
      };
    }

    const jobTitle = (payload.jobTitle || '').trim().slice(0, 80) || null;
    const company = (payload.company || '').trim().slice(0, 80) || null;

    let cleanPhone: string | null = null;
    if (payload.phone && payload.phone.trim()) {
      cleanPhone = normalizeEgyptianPhoneSimple(payload.phone);
      if (!cleanPhone) {
        return {
          success: false,
          errorCode: 'VALIDATION',
          error: 'اكتب رقم موبايل مصري صحيح (مثال: 010xxxxxxxx).',
        };
      }
    }

    let cleanWhatsapp: string | null = cleanPhone;
    if (payload.whatsapp && payload.whatsapp.trim()) {
      cleanWhatsapp = normalizeEgyptianPhoneSimple(payload.whatsapp);
      if (!cleanWhatsapp) {
        return {
          success: false,
          errorCode: 'VALIDATION',
          error: 'اكتب رقم واتساب صحيح (مثال: 010xxxxxxxx).',
        };
      }
    }

    const website = normalizeOptionalSocial(payload.website) || null;
    const linkedin = normalizeOptionalSocial(payload.linkedin, 'linkedin');
    const instagram = normalizeOptionalSocial(payload.instagram, 'instagram');
    const profileLabel = (payload.profileLabel || '').trim().slice(0, 30) || null;

    let googleReviewUrl: string | null = null;
    if (payload.googleReviewUrl && payload.googleReviewUrl.trim()) {
      const reviewCheck = validateSafeExternalUrl(payload.googleReviewUrl);
      if (!reviewCheck.ok) {
        return {
          success: false,
          errorCode: 'VALIDATION',
          error: `رابط تقييم جوجل غير صالح: ${reviewCheck.error}`,
        };
      }
      googleReviewUrl = reviewCheck.url;
    }

    const supabase = await createSupabaseServerClient();
    const admin = getSupabaseAdmin();

    const {
      data: { user: initialUser },
    } = await supabase.auth.getUser();

    let activeUser = initialUser;

    if (!activeUser) {
      const cleanEmail = (payload.email || '').trim().toLowerCase();
      const password = payload.password || '';

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return {
          success: false,
          errorCode: 'VALIDATION',
          error: 'اكتب بريد إلكتروني صحيح.',
        };
      }

      if (password.length < 6) {
        return {
          success: false,
          errorCode: 'VALIDATION',
          error: 'كلمة السر لازم تكون 6 خانات على الأقل.',
        };
      }

      const emailKey = hashKey(cleanEmail);
      const [ipLimit, emailLimit] = await Promise.all([
        consumeRateLimit({
          scope: 'free_profile_signup_ip',
          targetId: 'global',
          maxRequests: 5,
          windowSeconds: 900,
        }),
        consumeRateLimit({
          scope: 'free_profile_signup_email',
          targetId: emailKey,
          maxRequests: 3,
          windowSeconds: 900,
        }),
      ]);

      if (!ipLimit.allowed || !emailLimit.allowed) {
        return {
          success: false,
          errorCode: 'RATE_LIMITED',
          error: 'تم إرسال محاولات تسجيل كتيرة في وقت قصير — استنى 15 دقيقة وجرب تاني.',
        };
      }

      const { data: createdAuth, error: createErr } = await admin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          account_kind: 'individual',
          signup_origin: 'free_profile',
        },
      });

      if (createErr || !createdAuth.user) {
        const lower = (createErr?.message || '').toLowerCase();
        if (
          lower.includes('already') ||
          lower.includes('registered') ||
          lower.includes('exists') ||
          lower.includes('email_exists')
        ) {
          return {
            success: false,
            errorCode: 'EMAIL_EXISTS',
            error: 'الإيميل ده متسجل قبل كده — ادخل لحسابك عشان تفتح أو تعدّل بروفايلك.',
          };
        }
        return {
          success: false,
          errorCode: 'GENERIC',
          error: 'تعذر فتح الحساب دلوقتي، جرب إيميل تاني أو حاول كمان شوية.',
        };
      }

      const { data: signedIn, error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInErr || !signedIn.user) {
        return {
          success: false,
          errorCode: 'GENERIC',
          error: 'حسابك اتفتح لكن تعذر تسجيل الدخول تلقائياً، ادخل من صفحة تسجيل الدخول.',
        };
      }

      activeUser = signedIn.user;
    }

    // Reuse existing card if user already owns one (avoid duplicate free cards)
    const { data: existingOwned } = await admin
      .from('cards')
      .select('id, code')
      .eq('owner_id', activeUser.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingOwned?.id) {
      const { data: existingBc } = await admin
        .from('business_cards')
        .select('slug')
        .eq('card_id', existingOwned.id)
        .maybeSingle();

      if (existingBc?.slug) {
        return {
          success: true,
          slug: existingBc.slug,
          cardId: existingOwned.id,
          code: existingOwned.code,
          alreadyExisted: true,
        };
      }
    }

    let createdCard: { id: string; code: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidateCode = generateSixCharCode();
      const baseInsert = {
        code: candidateCode,
        owner_id: activeUser.id,
        product: 'business' as const,
        status: 'active' as const,
        batch_name: FREE_DIGITAL_BATCH_NAME,
      };

      const attemptWithCol = await admin
        .from('cards')
        .insert({ ...baseInsert, is_free_profile: true })
        .select('id, code')
        .single();

      if (!attemptWithCol.error && attemptWithCol.data) {
        createdCard = attemptWithCol.data;
        break;
      }

      if (isMissingColumnError(attemptWithCol.error)) {
        const fallbackAttempt = await admin
          .from('cards')
          .insert(baseInsert)
          .select('id, code')
          .single();

        if (!fallbackAttempt.error && fallbackAttempt.data) {
          createdCard = fallbackAttempt.data;
          break;
        }
        if (fallbackAttempt.error && fallbackAttempt.error.code !== '23505') {
          throw fallbackAttempt.error;
        }
      } else if (attemptWithCol.error && attemptWithCol.error.code !== '23505') {
        throw attemptWithCol.error;
      }
    }

    if (!createdCard) {
      return {
        success: false,
        errorCode: 'GENERIC',
        error: 'تعذر حجز رابط فريد لبروفايلك، جرب مرة تانية.',
      };
    }

    let slug = buildFreeProfileSlug(fullName, createdCard.code);
    const { data: slugCollision } = await admin
      .from('business_cards')
      .select('id')
      .eq('slug', slug)
      .maybeSingle();

    if (slugCollision) {
      slug = `${slug}-${Math.floor(10 + Math.random() * 89)}`;
    }

    const socialLinks: CardSocialLinks = {
      surface_theme: 'obsidian',
      is_free_profile: true,
      linkedin,
      instagram,
      google_review_url: googleReviewUrl || undefined,
      profile_label: profileLabel || undefined,
      is_primary: true,
    };

    const baseBcInsert = {
      card_id: createdCard.id,
      slug,
      full_name: fullName,
      job_title: jobTitle,
      company,
      phone: cleanPhone,
      whatsapp: cleanWhatsapp,
      email: activeUser.email || null,
      website,
      theme_color: '#0B0B0F',
      social_links: socialLinks,
      is_active: true,
    };

    let bcErr: { code?: string; message?: string } | null = null;
    const withNewCols = await admin.from('business_cards').insert({
      ...baseBcInsert,
      google_review_url: googleReviewUrl,
      profile_label: profileLabel,
      is_primary: true,
    });

    if (
      withNewCols.error &&
      (withNewCols.error.code === '42703' ||
        withNewCols.error.code === 'PGRST204' ||
        withNewCols.error.message?.includes('profile_label') ||
        withNewCols.error.message?.includes('is_primary') ||
        withNewCols.error.message?.includes('google_review_url'))
    ) {
      const fallbackBc = await admin.from('business_cards').insert(baseBcInsert);
      bcErr = fallbackBc.error;
    } else {
      bcErr = withNewCols.error;
    }

    if (bcErr) {
      await admin.from('cards').delete().eq('id', createdCard.id);
      throw bcErr;
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    revalidatePath(`/c/${slug}`);

    return {
      success: true,
      slug,
      cardId: createdCard.id,
      code: createdCard.code,
    };
  } catch (err) {
    console.error('createFreeDigitalProfileAction error:', err);
    return {
      success: false,
      errorCode: 'GENERIC',
      error: 'حصلت مشكلة مؤقتة أثناء إنشاء بروفايلك، جرب تاني.',
    };
  }
}

export async function submitCardOrderRequestAction(
  payload: SubmitCardOrderPayload
): Promise<SubmitCardOrderResult> {
  try {
    if (payload.bCheck && payload.bCheck.trim().length > 0) {
      return { success: false, error: 'تعذر إرسال الطلب.' };
    }

    const env = getServerSupabaseEnv();
    if (!env.isAdminConfigured) {
      return { success: false, error: 'إعدادات السيرفر غير مكتملة حالياً.' };
    }

    const requesterName = (payload.requesterName || '').trim().slice(0, 80);
    if (requesterName.length < 2) {
      return { success: false, error: 'اكتب اسمك الأول (حرفين على الأقل).' };
    }

    const normalizedPhone = normalizeEgyptianPhoneSimple(payload.requesterPhone);
    if (!normalizedPhone) {
      return {
        success: false,
        error: 'اكتب رقم موبايل مصري صحيح عشان فريقنا يتواصل معاك (مثال: 010xxxxxxxx).',
      };
    }

    const requesterNote = (payload.requesterNote || '').trim().slice(0, 300) || null;
    const rawCardId = (payload.sourceCardId || '').trim() || null;
    const rawSlug = (payload.sourceSlug || '').trim() || null;

    const [ipLimit, targetLimit] = await Promise.all([
      consumeRateLimit({
        scope: 'card_order_request_ip',
        targetId: 'global',
        maxRequests: 6,
        windowSeconds: 900,
      }),
      consumeRateLimit({
        scope: 'card_order_request_card',
        targetId: rawCardId || rawSlug || hashKey(normalizedPhone),
        maxRequests: 5,
        windowSeconds: 900,
      }),
    ]);

    if (!ipLimit.allowed || !targetLimit.allowed) {
      return {
        success: false,
        error: 'بعتّ طلبات كتيرة في وقت قصير — استنى شوية وجرب تاني.',
      };
    }

    const admin = getSupabaseAdmin();
    let activeUserId: string | null = null;
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      activeUserId = user?.id || null;
    } catch {
      // Unauthenticated visitors are allowed to request a card from public profiles
    }

    let resolvedCard: {
      id: string;
      owner_id: string | null;
      batch_name: string | null;
      is_free_profile?: boolean | null;
    } | null = null;
    let resolvedSlug: string | null = rawSlug;
    let resolvedSocials: CardSocialLinks | null = null;

    if (rawCardId) {
      const cardAttempt = await admin
        .from('cards')
        .select('id, owner_id, batch_name, is_free_profile')
        .eq('id', rawCardId)
        .maybeSingle();

      if (cardAttempt.error && isMissingColumnError(cardAttempt.error)) {
        const fallback = await admin
          .from('cards')
          .select('id, owner_id, batch_name')
          .eq('id', rawCardId)
          .maybeSingle();
        resolvedCard = fallback.data;
      } else {
        resolvedCard = cardAttempt.data;
      }
    } else if (rawSlug) {
      const { data: bc } = await admin
        .from('business_cards')
        .select('card_id, slug, social_links')
        .eq('slug', rawSlug)
        .maybeSingle();

      if (bc) {
        resolvedSlug = bc.slug;
        resolvedSocials = parseSocialLinks(bc.social_links);
        if (bc.card_id) {
          const cardAttempt = await admin
            .from('cards')
            .select('id, owner_id, batch_name, is_free_profile')
            .eq('id', bc.card_id)
            .maybeSingle();

          if (cardAttempt.error && isMissingColumnError(cardAttempt.error)) {
            const fallback = await admin
              .from('cards')
              .select('id, owner_id, batch_name')
              .eq('id', bc.card_id)
              .maybeSingle();
            resolvedCard = fallback.data;
          } else {
            resolvedCard = cardAttempt.data;
          }
        }
      }
    }

    if (resolvedCard?.id && !resolvedSocials) {
      const { data: bc } = await admin
        .from('business_cards')
        .select('slug, social_links')
        .eq('card_id', resolvedCard.id)
        .maybeSingle();
      if (bc) {
        resolvedSlug = resolvedSlug || bc.slug;
        resolvedSocials = parseSocialLinks(bc.social_links);
      }
    }

    const isFromFreeProfile = resolvedCard
      ? isFreeDigitalProfile(resolvedCard, resolvedSocials)
      : true;

    const requesterType: CardOrderRequesterType =
      activeUserId && resolvedCard?.owner_id && resolvedCard.owner_id === activeUserId
        ? 'owner'
        : payload.sourceSurface === 'dashboard' || payload.sourceSurface === 'free_signup'
        ? 'owner'
        : 'visitor';

    // 24-hour deduplication per (source_card_id, requester_phone) for non-cancelled requests
    if (resolvedCard?.id) {
      const oneDayAgoIso = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const dupCheck = await admin
        .from('card_order_requests')
        .select('id')
        .eq('source_card_id', resolvedCard.id)
        .eq('requester_phone', normalizedPhone)
        .neq('status', 'cancelled')
        .gte('created_at', oneDayAgoIso)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!dupCheck.error && dupCheck.data?.id) {
        const requestCode = dupCheck.data.id.slice(0, 8).toUpperCase();
        const whatsappHref = getKuwiOrderHref(
          buildOrderCardWhatsAppMessage({
            requesterName,
            requesterPhone: normalizedPhone,
            sourceSlug: resolvedSlug,
            requestCode,
            requesterNote,
          }),
          'طلب كارت KUWI الذكي'
        );

        return {
          success: true,
          requestId: dupCheck.data.id,
          requestCode,
          whatsappHref,
          deduplicated: true,
        };
      }
    }

    const { data: inserted, error: insertErr } = await admin
      .from('card_order_requests')
      .insert({
        source_card_id: resolvedCard?.id || null,
        source_slug: resolvedSlug,
        requester_user_id: activeUserId,
        requester_type: requesterType,
        source_surface: payload.sourceSurface,
        is_from_free_profile: isFromFreeProfile,
        requester_name: requesterName,
        requester_phone: normalizedPhone,
        requester_note: requesterNote,
        status: 'requested',
      })
      .select('id')
      .single();

    if (insertErr) {
      if (isMissingTableError(insertErr)) {
        console.warn('card_order_requests table not migrated yet; returning graceful WhatsApp handoff.');
        const whatsappHref = getKuwiOrderHref(
          buildOrderCardWhatsAppMessage({
            requesterName,
            requesterPhone: normalizedPhone,
            sourceSlug: resolvedSlug,
            requesterNote,
          }),
          'طلب كارت KUWI الذكي'
        );
        return {
          success: true,
          requestCode: 'WA-DIRECT',
          whatsappHref,
          deduplicated: false,
        };
      }
      throw insertErr;
    }

    const requestCode = inserted.id.slice(0, 8).toUpperCase();
    const whatsappHref = getKuwiOrderHref(
      buildOrderCardWhatsAppMessage({
        requesterName,
        requesterPhone: normalizedPhone,
        sourceSlug: resolvedSlug,
        requestCode,
        requesterNote,
      }),
      'طلب كارت KUWI الذكي'
    );

    revalidatePath('/admin');

    return {
      success: true,
      requestId: inserted.id,
      requestCode,
      whatsappHref,
      deduplicated: false,
    };
  } catch (err) {
    console.error('submitCardOrderRequestAction error:', err);
    return {
      success: false,
      error: 'حصلت مشكلة مؤقتة أثناء تسجيل الطلب، جرب تاني.',
    };
  }
}
