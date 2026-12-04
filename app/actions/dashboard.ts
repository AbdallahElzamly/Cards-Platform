'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import {
  isValidCardDesignLayout,
  sanitizeQrCustomConfig,
  validateQrColors,
} from '@/lib/qr-contrast';
import { findAuthUserByEmail } from '@/app/actions/admin';
import { normalizeReviewLinks } from '@/lib/multi-reviews';
import { resolveGoogleMapsReviewLink } from '@/lib/google-maps-resolver';
import { captureInitialReviewBaselineIfMissing } from '@/lib/card-reviews-service';
import { canActorEditCardTarget, canActorReportBrokenCard } from '@/lib/ownership';
import { checkCardFeaturePermission } from '@/lib/permissions-service';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  CardDesignLayout,
  CardFaultReason,
  CardSocialLinks,
  CardStatus,
  CardSurfaceTheme,
  PrivacyPreset,
  QrCustomConfig,
  ReviewPlatformLink,
  parseSocialLinks,
} from '@/types/smart-cards';

function normalizeSocialUrl(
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

function sanitizeAvatarUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed) && trimmed.length <= 4_200_000) {
    return trimmed;
  }
  return null;
}

function getErrMsg(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function generateRandomSixCharCode(): string {
  const chars = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

async function getAuthenticatedUser() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  } catch (err) {
    console.error('getAuthenticatedUser error:', err);
    return null;
  }
}

async function canUserManageCard(
  user: { id: string; email?: string | null },
  card: { id: string; owner_id: string | null; batch_name: string | null }
): Promise<boolean> {
  if (card.owner_id && card.owner_id === user.id) return true;
  if (isSuperAdminEmail(user.email)) return true;

  if (user.email && card.batch_name && card.batch_name !== 'SELF_INDIVIDUAL') {
    const { data: company } = await supabaseAdmin
      .from('companies')
      .select('id')
      .eq('batch_name', card.batch_name)
      .ilike('contact_email', user.email.trim())
      .maybeSingle();

    if (company) return true;
  }

  return false;
}

export interface OnboardingStepPayload {
  cardId?: string;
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

/**
 * Step-by-step save for Individual Onboarding Wizard (0-card starter card).
 * Creates strictly AT MOST 1 personal starter card on Step 1 and merges subsequent steps.
 */
export async function saveOnboardingStepAction(payload: OnboardingStepPayload): Promise<{
  success: boolean;
  error?: string;
  slug?: string;
  cardId?: string;
}> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return { success: false, error: 'يرجى تسجيل الدخول أولاً.' };
  }

  try {
    // Check if we already created or own a card
    let targetCardId = payload.cardId?.trim() || '';
    if (!targetCardId) {
      const { data: existingOwned } = await supabaseAdmin
        .from('cards')
        .select('id')
        .eq('owner_id', user.id)
        .limit(1)
        .maybeSingle();
      if (existingOwned?.id) {
        targetCardId = existingOwned.id;
      }
    }

    if (targetCardId) {
      const { data: card } = await supabaseAdmin
        .from('cards')
        .select('id, owner_id, batch_name')
        .eq('id', targetCardId)
        .maybeSingle();

      if (!card || !(await canUserManageCard(user, card))) {
        return { success: false, error: 'غير مصرح لك بتعديل هذه البطاقة.' };
      }

      const { data: existingBc } = await supabaseAdmin
        .from('business_cards')
        .select('*')
        .eq('card_id', card.id)
        .maybeSingle();

      const prevSocials = parseSocialLinks(existingBc?.social_links);
      const nextSocials: CardSocialLinks = {
        ...prevSocials,
        linkedin:
          payload.linkedin !== undefined
            ? normalizeSocialUrl(payload.linkedin, 'linkedin')
            : prevSocials.linkedin,
        instagram:
          payload.instagram !== undefined
            ? normalizeSocialUrl(payload.instagram, 'instagram')
            : prevSocials.instagram,
        facebook:
          payload.facebook !== undefined
            ? normalizeSocialUrl(payload.facebook, 'facebook')
            : prevSocials.facebook,
        tiktok:
          payload.tiktok !== undefined
            ? normalizeSocialUrl(payload.tiktok, 'tiktok')
            : prevSocials.tiktok,
        telegram:
          payload.telegram !== undefined
            ? normalizeSocialUrl(payload.telegram, 'telegram')
            : prevSocials.telegram,
        x: payload.x !== undefined ? normalizeSocialUrl(payload.x, 'x') : prevSocials.x,
        youtube:
          payload.youtube !== undefined
            ? normalizeSocialUrl(payload.youtube, 'youtube')
            : prevSocials.youtube,
        surface_theme: payload.surfaceTheme || prevSocials.surface_theme || 'obsidian',
      };

      if (existingBc?.id) {
        await supabaseAdmin
          .from('business_cards')
          .update({
            full_name:
              payload.fullName !== undefined
                ? payload.fullName.trim() || existingBc.full_name
                : existingBc.full_name,
            job_title:
              payload.jobTitle !== undefined ? payload.jobTitle.trim() || null : existingBc.job_title,
            company:
              payload.company !== undefined ? payload.company.trim() || null : existingBc.company,
            phone: payload.phone !== undefined ? payload.phone.trim() || null : existingBc.phone,
            whatsapp:
              payload.whatsapp !== undefined
                ? payload.whatsapp.trim() || null
                : existingBc.whatsapp,
            email: payload.email !== undefined ? payload.email.trim() || null : existingBc.email,
            website:
              payload.website !== undefined
                ? normalizeSocialUrl(payload.website) || null
                : existingBc.website,
            social_links: nextSocials,
          })
          .eq('id', existingBc.id);

        revalidatePath('/dashboard');
        revalidatePath(`/c/${existingBc.slug}`);
        return { success: true, slug: existingBc.slug, cardId: card.id };
      }
    }

    // Create starter card on first step
    const { count: ownedCount, error: countErr } = await supabaseAdmin
      .from('cards')
      .select('*', { count: 'exact', head: true })
      .eq('owner_id', user.id);

    if (countErr) throw countErr;
    if ((ownedCount || 0) > 0 && !isSuperAdminEmail(user.email)) {
      return {
        success: false,
        error: 'عندك بطاقة مفعّلة بالفعل في حسابك.',
      };
    }

    const fullName = (payload.fullName || '').trim() || 'صاحب الكارت';
    let createdCard: { id: string; code: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidateCode = generateRandomSixCharCode();
      const baseInsert = {
        code: candidateCode,
        owner_id: user.id,
        product: 'business',
        status: 'active',
        batch_name: 'SELF_INDIVIDUAL',
      };

      const withFlag = await supabaseAdmin
        .from('cards')
        .insert({ ...baseInsert, is_free_profile: true })
        .select('id, code')
        .single();

      if (!withFlag.error && withFlag.data) {
        createdCard = withFlag.data;
        break;
      }

      if (
        withFlag.error &&
        (withFlag.error.code === '42703' ||
          withFlag.error.code === 'PGRST204' ||
          withFlag.error.message?.includes('is_free_profile'))
      ) {
        const fallback = await supabaseAdmin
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
      return { success: false, error: 'تعذر حجز كود فريد للبطاقة، جرب تاني.' };
    }

    const cleanAscii = fullName
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9\-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    const slug = `${cleanAscii || `card-${createdCard.code.toLowerCase()}`}-${Math.floor(
      100 + Math.random() * 900
    )}`;

    const socialLinks: CardSocialLinks = {
      linkedin: normalizeSocialUrl(payload.linkedin, 'linkedin'),
      instagram: normalizeSocialUrl(payload.instagram, 'instagram'),
      facebook: normalizeSocialUrl(payload.facebook, 'facebook'),
      tiktok: normalizeSocialUrl(payload.tiktok, 'tiktok'),
      telegram: normalizeSocialUrl(payload.telegram, 'telegram'),
      x: normalizeSocialUrl(payload.x, 'x'),
      youtube: normalizeSocialUrl(payload.youtube, 'youtube'),
      surface_theme: payload.surfaceTheme || 'obsidian',
      is_free_profile: true,
    };

    const { error: bcErr } = await supabaseAdmin.from('business_cards').insert({
      card_id: createdCard.id,
      slug,
      full_name: fullName,
      job_title: payload.jobTitle?.trim() || null,
      company: payload.company?.trim() || null,
      phone: payload.phone?.trim() || null,
      whatsapp: payload.whatsapp?.trim() || payload.phone?.trim() || null,
      email: payload.email?.trim() || user.email,
      website: normalizeSocialUrl(payload.website) || null,
      theme_color: '#0B0B0F',
      social_links: socialLinks,
      is_active: true,
    });

    if (bcErr) {
      await supabaseAdmin.from('cards').delete().eq('id', createdCard.id);
      throw bcErr;
    }

    revalidatePath('/dashboard');
    revalidatePath(`/c/${slug}`);
    return { success: true, slug, cardId: createdCard.id };
  } catch (err: unknown) {
    console.error('saveOnboardingStepAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر حفظ بيانات البطاقة.') };
  }
}

export async function createPersonalStarterCardAction(formData: FormData): Promise<{
  success: boolean;
  error?: string;
  slug?: string;
  code?: string;
}> {
  const res = await saveOnboardingStepAction({
    fullName: formData.get('full_name')?.toString(),
    jobTitle: formData.get('job_title')?.toString(),
    company: formData.get('company')?.toString(),
    phone: formData.get('phone')?.toString(),
    whatsapp: formData.get('whatsapp')?.toString(),
    email: formData.get('email')?.toString(),
    linkedin: formData.get('linkedin')?.toString(),
    instagram: formData.get('instagram')?.toString(),
    facebook: formData.get('facebook')?.toString(),
    surfaceTheme: (formData.get('surface_theme')?.toString() as CardSurfaceTheme) || 'obsidian',
  });
  return { success: res.success, error: res.error, slug: res.slug };
}

/**
 * Instant Privacy Mode / Preset / Field Visibility toggle (saves immediately without opening edit form).
 */
export async function updateCardPrivacyAction(
  cardId: string,
  payload: {
    visibleFields: Record<string, boolean>;
    preset?: PrivacyPreset;
    privacyModeActive?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, owner_id, batch_name, status')
      .eq('id', cardId)
      .single();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بتعديل خصوصية هذا الكارت.' };
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('id, slug, social_links')
      .eq('card_id', cardId)
      .maybeSingle();

    if (!existingBc) {
      return { success: false, error: 'لم يتم إنشاء ملف البطاقة بعد.' };
    }

    const prevSocials = parseSocialLinks(existingBc.social_links);
    delete prevSocials.admin_provisioned;

    const nextSocials: CardSocialLinks = {
      ...prevSocials,
      visible_fields: payload.visibleFields,
      privacy_preset: payload.preset || prevSocials.privacy_preset || 'full',
      privacy_mode_active:
        payload.privacyModeActive !== undefined
          ? payload.privacyModeActive
          : Boolean(prevSocials.privacy_mode_active),
    };

    const { error } = await supabaseAdmin
      .from('business_cards')
      .update({
        social_links: nextSocials,
        privacy_preset: nextSocials.privacy_preset,
        privacy_mode_active: nextSocials.privacy_mode_active,
      })
      .eq('id', existingBc.id);

    if (error) {
      // Fallback if migration columns not yet applied
      if (error.code === '42703' || error.code === 'PGRST204') {
        const { error: fallbackErr } = await supabaseAdmin
          .from('business_cards')
          .update({ social_links: nextSocials })
          .eq('id', existingBc.id);
        if (fallbackErr) throw fallbackErr;
      } else {
        throw error;
      }
    }

    revalidatePath('/dashboard');
    revalidatePath(`/c/${existingBc.slug}`);
    return { success: true };
  } catch (err) {
    console.error('updateCardPrivacyAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر حفظ إعدادات الخصوصية.') };
  }
}

/**
 * Editable Google Review link per card (used after printing; optionally directs NFC tap straight to review URL).
 */
export async function updateCardGoogleReviewAction(
  cardId: string,
  reviewUrl: string,
  tapOpensReview: boolean
): Promise<{ success: boolean; error?: string; reviewUrl?: string }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, code, owner_id, batch_name, status, product')
      .eq('id', cardId)
      .single();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بتعديل هذا الكارت.' };
    }

    const trimmed = reviewUrl.trim();
    let safeUrl = '';
    if (trimmed) {
      const check = validateSafeExternalUrl(trimmed);
      if (!check.ok) {
        return { success: false, error: check.error };
      }
      safeUrl = check.url;
    }

    if (tapOpensReview || card.product === 'review') {
      await supabaseAdmin
        .from('cards')
        .update({ target_url: safeUrl || null })
        .eq('id', card.id);
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('id, slug, social_links')
      .eq('card_id', card.id)
      .maybeSingle();

    if (existingBc) {
      const prevSocials = parseSocialLinks(existingBc.social_links);
      const nextSocials: CardSocialLinks = {
        ...prevSocials,
        google_review_url: safeUrl || undefined,
        tap_opens_google_review: Boolean(safeUrl && tapOpensReview),
      };

      const { error: bcErr } = await supabaseAdmin
        .from('business_cards')
        .update({
          social_links: nextSocials,
          google_review_url: safeUrl || null,
        })
        .eq('id', existingBc.id);

      if (bcErr && (bcErr.code === '42703' || bcErr.code === 'PGRST204')) {
        await supabaseAdmin
          .from('business_cards')
          .update({ social_links: nextSocials })
          .eq('id', existingBc.id);
      }

      revalidatePath(`/c/${existingBc.slug}`);
    }

    revalidatePath('/dashboard');
    revalidatePath(`/q/${card.code}`);
    return { success: true, reviewUrl: safeUrl };
  } catch (err) {
    console.error('updateCardGoogleReviewAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر حفظ رابط تقييم جوجل.') };
  }
}

export async function updateBusinessCardAction(
  cardId: string,
  formData: FormData
): Promise<{ success: boolean; error?: string; slug?: string }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, code, owner_id, batch_name, status')
      .eq('id', cardId)
      .single();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بتعديل هذا الكارت.' };
    }

    if (card.status === 'suspended' && !isSuperAdminEmail(user.email)) {
      return { success: false, error: 'هذا الكارت موقوف من الإدارة ولا يمكن تعديله حالياً.' };
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('*')
      .eq('card_id', cardId)
      .maybeSingle();

    const fullName = (formData.get('full_name')?.toString() || '').trim() || 'صاحب الكارت';
    const profileLabel = (formData.get('profile_label')?.toString() || '').trim().slice(0, 30);
    const jobTitle = (formData.get('job_title')?.toString() || '').trim();
    const company = (formData.get('company')?.toString() || '').trim();
    const bio = (formData.get('bio')?.toString() || '').trim();
    const phone = (formData.get('phone')?.toString() || '').trim();
    const whatsapp = (formData.get('whatsapp')?.toString() || '').trim();
    const email = (formData.get('email')?.toString() || '').trim();
    const website = normalizeSocialUrl(formData.get('website')?.toString()) || '';
    const vodafoneCash = (formData.get('vodafone_cash')?.toString() || '').trim();
    const instapayUrl = normalizeSocialUrl(formData.get('instapay_url')?.toString()) || '';
    const themeColor = formData.get('theme_color')?.toString() || existingBc?.theme_color || '#0B0B0F';
    const avatarUrlRaw = formData.get('avatar_url')?.toString();
    const socialLinksJson = formData.get('social_links_json')?.toString();

    const rawGoogleReview = (formData.get('google_review_url')?.toString() || '').trim();
    let safeGoogleReview: string | undefined;
    if (formData.has('google_review_url') && rawGoogleReview) {
      const reviewCheck = validateSafeExternalUrl(rawGoogleReview);
      if (!reviewCheck.ok) {
        return { success: false, error: `رابط تقييمات جوجل غير صالح: ${reviewCheck.error}` };
      }
      safeGoogleReview = reviewCheck.url;
    }

    const tapOpensGoogleReview = formData.get('tap_opens_google_review') === 'true';

    const prevSocials = parseSocialLinks(existingBc?.social_links);
    let parsedClientSocials: CardSocialLinks = {};
    if (socialLinksJson) {
      try {
        parsedClientSocials = parseSocialLinks(JSON.parse(socialLinksJson));
      } catch {
        // ignore malformed json
      }
    }

    delete parsedClientSocials.admin_provisioned;

    const mergedSocials: CardSocialLinks = {
      ...prevSocials,
      profile_label: formData.has('profile_label')
        ? profileLabel || undefined
        : prevSocials.profile_label,
      visible_fields: parsedClientSocials.visible_fields ?? prevSocials.visible_fields,
      surface_theme: parsedClientSocials.surface_theme ?? prevSocials.surface_theme,
      design_layout: isValidCardDesignLayout(parsedClientSocials.design_layout)
        ? parsedClientSocials.design_layout
        : prevSocials.design_layout,
      qr_config: parsedClientSocials.qr_config
        ? sanitizeQrCustomConfig(parsedClientSocials.qr_config)
        : prevSocials.qr_config,
      privacy_preset: parsedClientSocials.privacy_preset ?? prevSocials.privacy_preset,
      privacy_mode_active:
        parsedClientSocials.privacy_mode_active ?? prevSocials.privacy_mode_active,
      google_review_url: formData.has('google_review_url')
        ? safeGoogleReview
        : prevSocials.google_review_url,
      tap_opens_google_review: formData.has('tap_opens_google_review')
        ? Boolean(safeGoogleReview && tapOpensGoogleReview)
        : prevSocials.tap_opens_google_review,
    };

    const socialFieldKeys = [
      'phone2',
      'linkedin',
      'facebook',
      'instagram',
      'tiktok',
      'telegram',
      'x',
      'youtube',
      'github',
      'behance',
      'location_url',
      'custom_link_title',
      'custom_link_url',
      'surface_theme',
      'design_layout',
    ] as const;

    for (const key of socialFieldKeys) {
      if (formData.has(key)) {
        const rawVal = (formData.get(key)?.toString() || '').trim();
        if (key === 'surface_theme') {
          mergedSocials.surface_theme = (rawVal as CardSurfaceTheme) || undefined;
        } else if (key === 'design_layout') {
          mergedSocials.design_layout = isValidCardDesignLayout(rawVal)
            ? (rawVal as CardDesignLayout)
            : mergedSocials.design_layout;
        } else if (key === 'phone2' || key === 'custom_link_title') {
          mergedSocials[key] = rawVal || undefined;
        } else if (
          key === 'linkedin' ||
          key === 'instagram' ||
          key === 'facebook' ||
          key === 'tiktok' ||
          key === 'telegram' ||
          key === 'x' ||
          key === 'youtube'
        ) {
          mergedSocials[key] = normalizeSocialUrl(rawVal, key);
        } else {
          mergedSocials[key] = normalizeSocialUrl(rawVal);
        }
      }
    }

    if (formData.has('tap_opens_google_review')) {
      await supabaseAdmin
        .from('cards')
        .update({ target_url: safeGoogleReview && tapOpensGoogleReview ? safeGoogleReview : null })
        .eq('id', cardId);
    }

    let finalSlug = existingBc?.slug || '';

    if (existingBc?.id) {
      const updatePayload: Record<string, unknown> = {
        full_name: fullName,
        job_title: jobTitle || null,
        company: company || null,
        bio: bio || null,
        phone: phone || null,
        whatsapp: whatsapp || null,
        email: email || null,
        website: website || null,
        vodafone_cash: vodafoneCash || null,
        instapay_url: instapayUrl || null,
        theme_color: themeColor,
        social_links: mergedSocials,
        is_active: true,
      };

      if (avatarUrlRaw !== undefined) {
        updatePayload.avatar_url = sanitizeAvatarUrl(avatarUrlRaw);
      }
      if (formData.has('profile_label')) {
        updatePayload.profile_label = profileLabel || null;
      }

      const updateRes = await supabaseAdmin
        .from('business_cards')
        .update(updatePayload)
        .eq('id', existingBc.id);

      if (
        updateRes.error &&
        (updateRes.error.code === '42703' ||
          updateRes.error.code === 'PGRST204' ||
          updateRes.error.message?.includes('profile_label'))
      ) {
        delete updatePayload.profile_label;
        const fallbackUpdate = await supabaseAdmin
          .from('business_cards')
          .update(updatePayload)
          .eq('id', existingBc.id);
        if (fallbackUpdate.error) throw fallbackUpdate.error;
      } else if (updateRes.error) {
        throw updateRes.error;
      }
    } else {
      const cleanAscii = fullName
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9\-]/g, '')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
      finalSlug = `${cleanAscii || `card-${card.code.toLowerCase()}`}-${Math.floor(100 + Math.random() * 900)}`;

      const { error } = await supabaseAdmin.from('business_cards').insert({
        card_id: cardId,
        slug: finalSlug,
        full_name: fullName,
        job_title: jobTitle || null,
        company: company || null,
        bio: bio || null,
        phone: phone || null,
        whatsapp: whatsapp || null,
        email: email || null,
        website: website || null,
        vodafone_cash: vodafoneCash || null,
        instapay_url: instapayUrl || null,
        theme_color: themeColor,
        avatar_url: sanitizeAvatarUrl(avatarUrlRaw),
        social_links: mergedSocials,
        is_active: true,
      });

      if (error) throw error;

      await supabaseAdmin
        .from('cards')
        .update({ status: 'active', product: 'business' })
        .eq('id', cardId);
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    if (finalSlug) revalidatePath(`/c/${finalSlug}`);
    revalidatePath(`/q/${card.code}`);

    return { success: true, slug: finalSlug };
  } catch (err: unknown) {
    console.error('updateBusinessCardAction error:', err);
    return { success: false, error: getErrMsg(err, 'فشل تحديث الكارت') };
  }
}

export async function previewMerchantMapsLinkAction(
  cardId: string,
  mapsInput: string
): Promise<{
  success: boolean;
  error?: string;
  preview?: {
    placeName: string;
    placeId: string | null;
    reviewUrl: string;
    resolvedFromShortLink: boolean;
  };
}> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const rate = await consumeRateLimit({
      scope: 'maps_resolve_ip',
      targetId: 'global',
      maxRequests: 20,
      windowSeconds: 600,
    });
    if (!rate.allowed) {
      return { success: false, error: 'محاولات فحص كثيرة في وقت قصير. استنى شوية وجرب تاني.' };
    }

    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, owner_id, batch_name, status')
      .eq('id', cardId)
      .maybeSingle();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بفحص هذا الكارت.' };
    }

    const resolved = await resolveGoogleMapsReviewLink(mapsInput);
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
      },
    };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر فحص الرابط.') };
  }
}

export async function updateReviewCardTargetUrlAction(
  cardId: string,
  targetUrl: string,
  reason?: string
): Promise<{
  success: boolean;
  error?: string;
  placeName?: string;
  targetUrl?: string;
  changeCount?: number;
}> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('id', cardId)
      .single();

    if (!card) {
      return { success: false, error: 'الكارت غير موجود.' };
    }

    const isSuper = isSuperAdminEmail(user.email);
    const isCompanyMgr = await canUserManageCard(user, card);
    const editCheck = canActorEditCardTarget(
      {
        actorUserId: user.id,
        actorEmail: user.email,
        isSuperAdmin: isSuper,
        isCompanyManager: isCompanyMgr,
      },
      card
    );

    if (!editCheck.allowed) {
      return { success: false, error: editCheck.reason || 'غير مصرح لك بتعديل هذا الكارت.' };
    }

    const permGate = await checkCardFeaturePermission({
      cardId,
      featureKey: 'review_target_manage',
      userId: user.id,
      userEmail: user.email,
    });
    if (!permGate.allowed) {
      return { success: false, error: permGate.reasonAr || 'هذه الميزة غير مفعّلة في باقتك الحالية.' };
    }

    const resolved = await resolveGoogleMapsReviewLink(targetUrl);
    let finalUrl: string;
    let finalPlaceId: string | null = null;
    let finalPlaceName: string | null = null;

    if (resolved.ok) {
      finalUrl = resolved.reviewUrl;
      finalPlaceId = resolved.placeId;
      finalPlaceName = resolved.placeName;
    } else {
      const urlCheck = validateSafeExternalUrl(targetUrl);
      if (!urlCheck.ok) {
        return { success: false, error: resolved.error || urlCheck.error };
      }
      finalUrl = urlCheck.url;
    }

    const prevCount =
      typeof (card as { target_change_count?: number }).target_change_count === 'number'
        ? (card as { target_change_count: number }).target_change_count
        : 0;
    const nextChangeCount = prevCount + 1;

    const { error } = await supabaseAdmin
      .from('cards')
      .update({
        target_url: finalUrl,
        google_place_id: finalPlaceId,
        google_place_name: finalPlaceName,
        target_change_count: nextChangeCount,
        status: 'active',
      })
      .eq('id', cardId);

    if (
      error &&
      (error.code === '42703' ||
        error.code === 'PGRST204' ||
        error.message?.includes('google_place_id') ||
        error.message?.includes('target_change_count'))
    ) {
      const { error: fallbackErr } = await supabaseAdmin
        .from('cards')
        .update({ target_url: finalUrl, status: 'active' })
        .eq('id', cardId);
      if (fallbackErr) throw fallbackErr;
    } else if (error) {
      throw error;
    }

    // Best-effort target change audit log
    try {
      await supabaseAdmin.from('card_target_changes').insert({
        card_id: cardId,
        changed_by_user_id: user.id,
        changed_by_email: user.email || null,
        changed_by_role: isSuper ? 'admin' : 'merchant',
        old_target_url: card.target_url || null,
        new_target_url: finalUrl,
        old_place_name: (card as { google_place_name?: string | null }).google_place_name || null,
        new_place_name: finalPlaceName,
        old_place_id: (card as { google_place_id?: string | null }).google_place_id || null,
        new_place_id: finalPlaceId,
        reason: reason?.trim().slice(0, 200) || null,
      });
    } catch {
      // table pending migration
    }

    if (finalPlaceId) {
      await captureInitialReviewBaselineIfMissing({
        cardId,
        placeId: finalPlaceId,
        placeName: finalPlaceName,
        capturedBy: user.id,
      });
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    revalidatePath(`/q/${card.code}`);
    return {
      success: true,
      placeName: finalPlaceName || undefined,
      targetUrl: finalUrl,
      changeCount: nextChangeCount,
    };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'فشل تحديث الرابط') };
  }
}

export async function reportBrokenCardAction(payload: {
  cardId: string;
  reason: CardFaultReason;
  note?: string;
}): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const rate = await consumeRateLimit({
      scope: 'fault_report_user',
      targetId: user.id,
      maxRequests: 5,
      windowSeconds: 3600,
    });
    if (!rate.allowed) {
      return { success: false, error: 'تم إرسال عدة بلاغات مؤخراً. يرجى الانتظار قليلاً.' };
    }

    const validReasons = new Set<CardFaultReason>([
      'nfc_dead',
      'qr_damaged',
      'physical_broken',
      'wrong_print',
      'other',
    ]);
    if (!validReasons.has(payload.reason)) {
      return { success: false, error: 'اختر سبب العطل الصحيح.' };
    }

    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, owner_id, batch_name, status')
      .eq('id', payload.cardId)
      .maybeSingle();

    if (!card) {
      return { success: false, error: 'الكارت غير موجود.' };
    }

    const isSuper = isSuperAdminEmail(user.email);
    const isCompanyMgr = await canUserManageCard(user, card);
    const canReport = canActorReportBrokenCard(
      {
        actorUserId: user.id,
        actorEmail: user.email,
        isSuperAdmin: isSuper,
        isCompanyManager: isCompanyMgr,
      },
      card
    );
    if (!canReport.allowed) {
      return { success: false, error: canReport.reason || 'غير مصرح لك بالإبلاغ.' };
    }

    const permGate = await checkCardFeaturePermission({
      cardId: card.id,
      featureKey: 'report_broken_card',
      userId: user.id,
      userEmail: user.email,
    });
    if (!permGate.allowed) {
      return { success: false, error: permGate.reasonAr || 'هذه الميزة غير مفعّلة في باقتك الحالية.' };
    }

    const cleanNote = (payload.note || '').trim().slice(0, 500) || null;
    const { error } = await supabaseAdmin.from('card_fault_reports').insert({
      card_id: card.id,
      reported_by_user_id: user.id,
      reported_by_email: user.email || null,
      reason: payload.reason,
      note: cleanNote,
      status: 'open',
    });

    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return {
          success: false,
          error: 'خدمة بلاغات الكارت التالف تحتاج تطبيق تحديث قاعدة البيانات (Phase A) أولاً.',
        };
      }
      throw error;
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر إرسال بلاغ العطل.') };
  }
}

export async function updateCardStatusModeAction(
  cardId: string,
  status: CardStatus
): Promise<{ success: boolean; error?: string; status?: CardStatus }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, code, owner_id, batch_name, status')
      .eq('id', cardId)
      .single();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بتغيير حالة الكارت.' };
    }

    const permGate = await checkCardFeaturePermission({
      cardId,
      featureKey: 'lost_mode',
      userId: user.id,
      userEmail: user.email,
    });
    if (!permGate.allowed) {
      return { success: false, error: permGate.reasonAr || 'ميزة وضع الفقدان غير مفعّلة في باقتك الحالية.' };
    }

    const isAdmin = isSuperAdminEmail(user.email);

    if (!isAdmin) {
      if (card.status === 'suspended') {
        return { success: false, error: 'هذا الكارت موقوف من الإدارة ولا يمكن إعادة تفعيله إلا عبر الدعم.' };
      }
      if (status !== 'active' && status !== 'lost') {
        return { success: false, error: 'يمكنك التبديل فقط بين الوضع النشط ووضع الفقدان.' };
      }
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('id, slug, social_links')
      .eq('card_id', cardId)
      .maybeSingle();

    const { error } = await supabaseAdmin
      .from('cards')
      .update({ status })
      .eq('id', cardId);

    const isCheckViolation = error?.code === '23514' && status === 'lost';
    if (error && !isCheckViolation) {
      throw error;
    }

    if (isCheckViolation && !existingBc) {
      throw error;
    }

    if (existingBc?.id) {
      const prevSocials = parseSocialLinks(existingBc.social_links);
      const nextSocials: CardSocialLinks = {
        ...prevSocials,
        lost_mode: status === 'lost',
      };
      const { error: bcErr } = await supabaseAdmin
        .from('business_cards')
        .update({ social_links: nextSocials })
        .eq('id', existingBc.id);

      if (bcErr) throw bcErr;
    }

    revalidatePath('/dashboard');
    revalidatePath('/admin');
    revalidatePath(`/q/${card.code}`);
    if (existingBc?.slug) {
      revalidatePath(`/c/${existingBc.slug}`);
    }

    return { success: true, status };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'فشل تغيير حالة الكارت') };
  }
}

export async function reassignCardCustodyAction(
  cardId: string,
  formData: FormData,
  clearLeads: boolean,
  companySlugToRevalidate?: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول بحساب مسؤول الشركة أولاً.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, code, owner_id, batch_name')
      .eq('id', cardId)
      .single();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بنقل عهدة هذا الكارت.' };
    }

    const permGate = await checkCardFeaturePermission({
      cardId,
      featureKey: 'custody_reassign',
      userId: user.id,
      userEmail: user.email,
    });
    if (!permGate.allowed) {
      return { success: false, error: permGate.reasonAr || 'نقل عهدة الكارت متاح لمدير الشركة فقط.' };
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('*')
      .eq('card_id', cardId)
      .maybeSingle();

    const fullName = (formData.get('full_name')?.toString() || '').trim() || 'موظف الشركة';
    const jobTitle = (formData.get('job_title')?.toString() || '').trim() || null;
    const companyName = (formData.get('company')?.toString() || '').trim() || existingBc?.company || null;
    const phone = (formData.get('phone')?.toString() || '').trim() || null;
    const whatsapp = (formData.get('whatsapp')?.toString() || '').trim() || phone || null;
    const email = (formData.get('email')?.toString() || '').trim() || null;
    const linkedin = normalizeSocialUrl(formData.get('linkedin')?.toString(), 'linkedin');
    const phone2 = (formData.get('phone2')?.toString() || '').trim() || undefined;

    const prevSocials = parseSocialLinks(existingBc?.social_links);
    const nextSocials: CardSocialLinks = {
      ...prevSocials,
      phone2: phone2 ?? prevSocials.phone2,
      linkedin: linkedin ?? prevSocials.linkedin,
      surface_theme: (prevSocials.surface_theme as CardSurfaceTheme) || 'obsidian',
    };

    let bcId = existingBc?.id;

    if (existingBc?.id) {
      const { error: upErr } = await supabaseAdmin
        .from('business_cards')
        .update({
          full_name: fullName,
          job_title: jobTitle,
          company: companyName,
          phone,
          whatsapp,
          email,
          social_links: nextSocials,
          is_active: true,
        })
        .eq('id', existingBc.id);

      if (upErr) throw upErr;
    } else {
      const slug = `emp-${card.code.toLowerCase()}-${Math.floor(100 + Math.random() * 900)}`;
      const { data: insertedBc, error: insErr } = await supabaseAdmin
        .from('business_cards')
        .insert({
          card_id: cardId,
          slug,
          full_name: fullName,
          job_title: jobTitle,
          company: companyName,
          phone,
          whatsapp,
          email,
          theme_color: '#0B0B0F',
          social_links: nextSocials,
          is_active: true,
        })
        .select('id')
        .single();

      if (insErr) throw insErr;
      bcId = insertedBc?.id;
    }

    await supabaseAdmin
      .from('cards')
      .update({ status: 'active', product: 'business' })
      .eq('id', cardId);

    if (clearLeads && bcId) {
      await supabaseAdmin.from('card_leads').delete().eq('business_card_id', bcId);
    }

    revalidatePath('/dashboard');
    if (companySlugToRevalidate) revalidatePath(`/org/${companySlugToRevalidate}`);
    return { success: true };
  } catch (err: unknown) {
    console.error('reassignCardCustodyAction error:', err);
    return { success: false, error: getErrMsg(err, 'فشل إعادة تعيين عهدة الكارت') };
  }
}

export async function transferCardOwnershipAction(
  cardId: string,
  recipientEmail: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthenticatedUser();
  if (!user || !isSuperAdminEmail(user.email)) {
    return { success: false, error: 'نقل الملكية متاح لمشرف المنصة فقط.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, owner_id, batch_name')
      .eq('id', cardId)
      .single();

    if (!card || card.batch_name === 'SELF_INDIVIDUAL') {
      return { success: false, error: 'لا يمكن نقل ملكية هذا الكارت.' };
    }

    const email = recipientEmail.trim().toLowerCase();
    if (!email) {
      return { success: false, error: 'يرجى إدخال البريد الإلكتروني للعميل.' };
    }

    const lookupRes = await findAuthUserByEmail(email);
    if (lookupRes.status === 'lookup_error') {
      return { success: false, error: 'تعذر التحقق من حساب العميل بسبب خطأ مؤقت في النظام، يرجى المحاولة لاحقاً.' };
    }
    if (lookupRes.status === 'not_found') {
      return {
        success: false,
        error: `لا يوجد حساب مسجل بالبريد (${email}) بعد.`,
      };
    }
    const recipient = lookupRes.user;

    const { error: updateErr } = await supabaseAdmin
      .from('cards')
      .update({ owner_id: recipient.id })
      .eq('id', cardId);

    if (updateErr) throw updateErr;

    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    console.error('transferCardOwnershipAction error:', err);
    return { success: false, error: getErrMsg(err, 'فشل نقل ملكية الكارت') };
  }
}

/**
 * Admin-only NFC/Card linking tool (enforced server-side — normal & restaurant users are blocked).
 */
export async function claimCardByCodeInDashboardAction(
  rawCode: string,
  optionalInitialProfile?: {
    fullName?: string;
    jobTitle?: string;
    company?: string;
    phone?: string;
    whatsapp?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthenticatedUser();
  if (!user || !isSuperAdminEmail(user.email)) {
    return {
      success: false,
      error: 'أداة برمجة وربط الكروت المطبوعة مخصصة لإدارة المنصة فقط.',
    };
  }

  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { success: false, error: 'يرجى إدخال كود الكارت.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (!card) {
      return { success: false, error: `الكود (${code}) غير مسجل في النظام.` };
    }

    if (card.status === 'suspended' || card.status === 'lost') {
      return { success: false, error: 'هذا الكارت موقوف أو مبلغ عن فقدانه.' };
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('*')
      .eq('card_id', card.id)
      .maybeSingle();

    const socials = parseSocialLinks(existingBc?.social_links);

    const { error: upErr } = await supabaseAdmin
      .from('cards')
      .update({
        owner_id: user.id,
        status: 'active',
      })
      .eq('id', card.id);

    if (upErr) throw upErr;

    if (card.product === 'business' && !existingBc) {
      const slug = `card-${code.toLowerCase()}-${Math.floor(100 + Math.random() * 900)}`;
      await supabaseAdmin.from('business_cards').insert({
        card_id: card.id,
        slug,
        full_name:
          optionalInitialProfile?.fullName?.trim() ||
          user.user_metadata?.full_name ||
          'بطاقتي الذكية',
        job_title: optionalInitialProfile?.jobTitle?.trim() || null,
        company: optionalInitialProfile?.company?.trim() || null,
        phone: optionalInitialProfile?.phone?.trim() || null,
        whatsapp:
          optionalInitialProfile?.whatsapp?.trim() ||
          optionalInitialProfile?.phone?.trim() ||
          null,
        email: user.email || null,
        theme_color: '#0B0B0F',
        social_links: { surface_theme: 'obsidian' },
        is_active: true,
      });
    } else if (existingBc && socials.admin_provisioned) {
      await supabaseAdmin
        .from('business_cards')
        .update({
          social_links: { ...socials, admin_provisioned: false },
        })
        .eq('id', existingBc.id);
    }

    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر ربط الكارت بالحساب.') };
  }
}

export async function updateCardQrConfigAction(
  cardId: string,
  config: QrCustomConfig
): Promise<{ success: boolean; error?: string; qrConfig?: QrCustomConfig }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const contrast = validateQrColors(config.fgColor, config.bgColor);
    if (!contrast.valid) {
      return { success: false, error: contrast.messageAr };
    }

    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, owner_id, batch_name')
      .eq('id', cardId)
      .maybeSingle();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بتعديل هذا الكارت.' };
    }

    const permGate = await checkCardFeaturePermission({
      cardId: card.id,
      featureKey: 'qr_customizer',
      userId: user.id,
      userEmail: user.email,
    });
    if (!permGate.allowed) {
      return { success: false, error: permGate.reasonAr || 'تخصيص رمز QR مقفول على باقتك الحالية.' };
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('id, slug, social_links')
      .eq('card_id', card.id)
      .maybeSingle();

    if (!existingBc) {
      return { success: false, error: 'يرجى حفظ بيانات البطاقة الأساسية أولاً.' };
    }

    const sanitized = sanitizeQrCustomConfig(config);
    const nextSocials: CardSocialLinks = {
      ...parseSocialLinks(existingBc.social_links),
      qr_config: sanitized,
    };

    const { error } = await supabaseAdmin
      .from('business_cards')
      .update({ social_links: nextSocials })
      .eq('id', existingBc.id);

    if (error) throw error;

    revalidatePath('/dashboard');
    revalidatePath(`/c/${existingBc.slug}`);
    revalidatePath(`/api/qr/${existingBc.slug}`);
    return { success: true, qrConfig: sanitized };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر حفظ تصميم الـ QR.') };
  }
}

export async function updateCardReviewLinksAction(
  cardId: string,
  rawLinks: ReviewPlatformLink[]
): Promise<{ success: boolean; error?: string; reviewLinks?: ReviewPlatformLink[] }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, owner_id, batch_name')
      .eq('id', cardId)
      .maybeSingle();

    if (!card || !(await canUserManageCard(user, card))) {
      return { success: false, error: 'غير مصرح لك بتعديل هذا الكارت.' };
    }

    const permGate = await checkCardFeaturePermission({
      cardId: card.id,
      featureKey: 'multi_platform_reviews',
      userId: user.id,
      userEmail: user.email,
    });
    if (!permGate.allowed) {
      return { success: false, error: permGate.reasonAr || 'ميزة تقييمات المنصات المتعددة مقفولة — تواصل مع KUWI للتفعيل.' };
    }

    for (const item of rawLinks || []) {
      if (item.url && item.url.trim()) {
        const check = validateSafeExternalUrl(item.url.trim());
        if (!check.ok) {
          return { success: false, error: `رابط غير صالح (${item.platform}): ${check.error}` };
        }
      }
    }

    const { data: existingBc } = await supabaseAdmin
      .from('business_cards')
      .select('id, slug, social_links, google_review_url')
      .eq('card_id', card.id)
      .maybeSingle();

    if (!existingBc) {
      return { success: false, error: 'يرجى حفظ بيانات البطاقة الأساسية أولاً.' };
    }

    const prevSocials = parseSocialLinks(existingBc.social_links);
    const normalized = normalizeReviewLinks(
      rawLinks,
      existingBc.google_review_url || prevSocials.google_review_url
    );
    const googleEntry = normalized.find((l) => l.platform === 'google');
    const googleUrl = googleEntry?.url || '';

    const nextSocials: CardSocialLinks = {
      ...prevSocials,
      review_links: normalized,
      google_review_url: googleUrl || undefined,
    };

    const upRes = await supabaseAdmin
      .from('business_cards')
      .update({
        social_links: nextSocials,
        google_review_url: googleUrl || null,
      })
      .eq('id', existingBc.id);

    if (upRes.error && (upRes.error.code === '42703' || upRes.error.code === 'PGRST204')) {
      await supabaseAdmin
        .from('business_cards')
        .update({ social_links: nextSocials })
        .eq('id', existingBc.id);
    }

    revalidatePath('/dashboard');
    revalidatePath(`/c/${existingBc.slug}`);
    return { success: true, reviewLinks: normalized };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر حفظ روابط التقييم.') };
  }
}
