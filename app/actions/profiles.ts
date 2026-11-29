'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import {
  FREE_DIGITAL_BATCH_NAME,
  MAX_PROFILES_PER_ACCOUNT,
  buildFreeProfileSlug,
  normalizeEgyptianPhoneSimple,
} from '@/lib/free-profile';
import { CardSocialLinks, CardSurfaceTheme, parseSocialLinks } from '@/types/smart-cards';

function generateSixCharCode(): string {
  const chars = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function isMissingColumnErr(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    Boolean(
      err.message?.includes('is_free_profile') ||
        err.message?.includes('profile_label') ||
        err.message?.includes('is_primary') ||
        err.message?.includes('google_review_url')
    )
  );
}

export async function createAdditionalProfileAction(payload: {
  profileLabel?: string;
  fullName: string;
  jobTitle?: string;
  company?: string;
  phone?: string;
  googleReviewUrl?: string;
  surfaceTheme?: CardSurfaceTheme;
}): Promise<{
  success: boolean;
  error?: string;
  cardId?: string;
  slug?: string;
}> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAuthConfigured || !env.isAdminConfigured) {
      return { success: false, error: 'إعدادات السيرفر غير مكتملة.' };
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return { success: false, error: 'يرجى تسجيل الدخول أولاً.' };
    }

    const fullName = (payload.fullName || '').trim().slice(0, 80);
    if (fullName.length < 2) {
      return { success: false, error: 'اكتب الاسم اللي هيظهر على البروفايل (حرفين على الأقل).' };
    }

    const profileLabel = (payload.profileLabel || '').trim().slice(0, 30) || null;
    const jobTitle = (payload.jobTitle || '').trim().slice(0, 80) || null;
    const company = (payload.company || '').trim().slice(0, 80) || null;

    let cleanPhone: string | null = null;
    if (payload.phone && payload.phone.trim()) {
      cleanPhone = normalizeEgyptianPhoneSimple(payload.phone);
      if (!cleanPhone) {
        return { success: false, error: 'اكتب رقم موبايل مصري صحيح (مثال: 010xxxxxxxx).' };
      }
    }

    let googleReviewUrl: string | null = null;
    if (payload.googleReviewUrl && payload.googleReviewUrl.trim()) {
      const check = validateSafeExternalUrl(payload.googleReviewUrl);
      if (!check.ok) {
        return { success: false, error: `رابط تقييم جوجل غير صالح: ${check.error}` };
      }
      googleReviewUrl = check.url;
    }

    const rate = await consumeRateLimit({
      scope: 'profile_create_user',
      targetId: user.id,
      maxRequests: 5,
      windowSeconds: 3600,
    });

    if (!rate.allowed && !isSuperAdminEmail(user.email)) {
      return {
        success: false,
        error: 'أنشأت بروفايلات كتيرة في وقت قصير — استنى ساعة وجرب تاني.',
      };
    }

    const admin = getSupabaseAdmin();

    const { count: existingCount, error: countErr } = await admin
      .from('cards')
      .select('*', { count: 'exact', head: true })
      .eq('owner_id', user.id);

    if (countErr) throw countErr;

    if ((existingCount || 0) >= MAX_PROFILES_PER_ACCOUNT && !isSuperAdminEmail(user.email)) {
      return {
        success: false,
        error: `الحد الأقصى هو ${MAX_PROFILES_PER_ACCOUNT} بروفايلات لكل حساب.`,
      };
    }

    let createdCard: { id: string; code: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateSixCharCode();
      const baseInsert = {
        code,
        owner_id: user.id,
        product: 'business' as const,
        status: 'active' as const,
        batch_name: FREE_DIGITAL_BATCH_NAME,
      };

      const withFlag = await admin
        .from('cards')
        .insert({ ...baseInsert, is_free_profile: true })
        .select('id, code')
        .single();

      if (!withFlag.error && withFlag.data) {
        createdCard = withFlag.data;
        break;
      }

      if (isMissingColumnErr(withFlag.error)) {
        const fallback = await admin
          .from('cards')
          .insert(baseInsert)
          .select('id, code')
          .single();
        if (!fallback.error && fallback.data) {
          createdCard = fallback.data;
          break;
        }
        if (fallback.error && fallback.error.code !== '23505') throw fallback.error;
      } else if (withFlag.error && withFlag.error.code !== '23505') {
        throw withFlag.error;
      }
    }

    if (!createdCard) {
      return { success: false, error: 'تعذر حجز كود فريد للبروفايل، جرب تاني.' };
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

    const isFirst = (existingCount || 0) === 0;
    const socialLinks: CardSocialLinks = {
      surface_theme: payload.surfaceTheme || 'obsidian',
      is_free_profile: true,
      profile_label: profileLabel || undefined,
      is_primary: isFirst,
      google_review_url: googleReviewUrl || undefined,
    };

    const baseBc = {
      card_id: createdCard.id,
      slug,
      full_name: fullName,
      job_title: jobTitle,
      company,
      phone: cleanPhone,
      whatsapp: cleanPhone,
      email: user.email,
      theme_color: '#0B0B0F',
      social_links: socialLinks,
      is_active: true,
    };

    let bcErr: { code?: string; message?: string } | null = null;
    const withCols = await admin.from('business_cards').insert({
      ...baseBc,
      profile_label: profileLabel,
      is_primary: isFirst,
      google_review_url: googleReviewUrl,
    });

    if (isMissingColumnErr(withCols.error)) {
      const fallbackBc = await admin.from('business_cards').insert(baseBc);
      bcErr = fallbackBc.error;
    } else {
      bcErr = withCols.error;
    }

    if (bcErr) {
      await admin.from('cards').delete().eq('id', createdCard.id);
      throw bcErr;
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    revalidatePath(`/c/${slug}`);

    return { success: true, cardId: createdCard.id, slug };
  } catch (err) {
    console.error('createAdditionalProfileAction error:', err);
    return { success: false, error: 'تعذر إنشاء البروفايل الجديد، جرب تاني.' };
  }
}

export async function setPrimaryProfileAction(
  cardId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: 'يرجى تسجيل الدخول أولاً.' };
    }

    const admin = getSupabaseAdmin();
    const { data: targetCard } = await admin
      .from('cards')
      .select('id, owner_id')
      .eq('id', cardId)
      .maybeSingle();

    if (!targetCard || (targetCard.owner_id !== user.id && !isSuperAdminEmail(user.email))) {
      return { success: false, error: 'غير مصرح لك بتعديل هذا البروفايل.' };
    }

    const ownerId = targetCard.owner_id || user.id;
    const { data: ownedCards } = await admin
      .from('cards')
      .select('id')
      .eq('owner_id', ownerId);

    const ownedIds = (ownedCards || []).map((c: { id: string }) => c.id);
    if (ownedIds.length === 0) {
      return { success: false, error: 'لم يتم العثور على بروفايلات.' };
    }

    const { data: bcs } = await admin
      .from('business_cards')
      .select('id, card_id, social_links')
      .in('card_id', ownedIds);

    for (const bc of bcs || []) {
      const isTarget = bc.card_id === cardId;
      const nextSocials: CardSocialLinks = {
        ...parseSocialLinks(bc.social_links),
        is_primary: isTarget,
      };

      const upAttempt = await admin
        .from('business_cards')
        .update({
          is_primary: isTarget,
          social_links: nextSocials,
        })
        .eq('id', bc.id);

      if (isMissingColumnErr(upAttempt.error)) {
        await admin
          .from('business_cards')
          .update({ social_links: nextSocials })
          .eq('id', bc.id);
      } else if (upAttempt.error) {
        throw upAttempt.error;
      }
    }

    revalidatePath('/dashboard');
    return { success: true };
  } catch (err) {
    console.error('setPrimaryProfileAction error:', err);
    return { success: false, error: 'تعذر تعيين البروفايل الأساسي.' };
  }
}
