'use server';

import crypto from 'crypto';
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { isGoogleReviewCard } from '@/lib/card-type';
import { generateRandomPin, hashDailyPin } from '@/lib/loyalty-crypto';
import { encodeRewardTermsAndMenu } from '@/lib/loyalty-menu';
import { computeFreeProfileConversionMetrics } from '@/lib/free-profile';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import {
  formatActivationCodeHint,
  generateSecretActivationCode,
  hashActivationCode,
} from '@/lib/activation-codes';
import { resolveGoogleMapsReviewLink } from '@/lib/google-maps-resolver';
import {
  assembleCardReviewsBundle,
  captureInitialReviewBaselineIfMissing,
} from '@/lib/card-reviews-service';
import { buildCardChallengeBundle, isMissingPhaseCTable } from '@/lib/challenge-service';
import { loadAdminPermissionMatrixBundle } from '@/lib/permissions-service';
import {
  AdminCommandCenterAnalytics,
  AnalyticsRangeDays,
  buildEmptyAnalytics,
  normalizeAnalyticsPayload,
  parseAnalyticsRangeDays,
} from '@/lib/admin-analytics';
import {
  AdminCardsQueryState,
  DEFAULT_ADMIN_CARDS_QUERY,
  filterAndSortAdminCards,
  paginateItems,
} from '@/lib/admin-cards-query';
import {
  AdminPermissionMatrixBundle,
  BusinessCard,
  Card,
  CardChallengeBundle,
  CardFaultReport,
  CardFaultStatus,
  CardOrderRequest,
  CardOrderStatus,
  CardPlaceReviewsCache,
  CardProduct,
  CardReviewBaseline,
  CardReviewsBundle,
  CardSocialLinks,
  CardStatus,
  CardSurfaceTheme,
  CardTargetChange,
  CardWithDetails,
  ChallengeDailyLog,
  ChallengeEnrollment,
  ChallengeReturnVideo,
  ChallengeWeeklyPhotoLog,
  Company,
  CourseLessonProgress,
  parseSocialLinks,
} from '@/types/smart-cards';

export interface AdminLoyaltyProgramSummary {
  id: string;
  owner_id: string;
  owner_email: string | null;
  slug: string;
  business_name: string;
  primary_color: string;
  stamps_required: number;
  min_bill_egp: number;
  reward_title: string;
  reward_terms: string;
  cooldown_hours: number;
  daily_pin_display: string;
  pin_rotated_at: string;
  is_active: boolean;
  created_at: string;
  members_count: number;
  visits_count: number;
  today_visits_count: number;
  redeemed_vouchers_count: number;
  active_vouchers_count: number;
  linked_cards_count: number;
}

export interface AdminPlatformStats {
  totalLoyaltyPrograms: number;
  activeLoyaltyPrograms: number;
  totalLoyaltyMembers: number;
  totalLoyaltyVisits: number;
  todayLoyaltyVisits: number;
  totalLoyaltyRedemptions: number;
  totalCompanies: number;
  totalFleetCards: number;
  totalIndividualCards: number;
  totalReviewCards: number;
  totalLoyaltyCards: number;
  totalCards: number;
  totalScans: number;
  totalLeads: number;
  freeProfilesCreated: number;
  cardOrderRequests: number;
  convertedFreeProfiles: number;
  freeToCardConversionRate: number;
  cardOrdersTableReady: boolean;
  openFaultReports: number;
  totalTargetChanges: number;
}

export type AdminCardOrderRequestSummary = CardOrderRequest;

export interface AdminCardSummary extends CardWithDetails {
  owner_email?: string | null;
  leads_count?: number;
}

export interface AdminAuditLogEntry {
  id: string;
  actor_id: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_ids: string[];
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AdminSchemaReadiness {
  softDelete: boolean;
  auditLog: boolean;
  analyticsRpc: boolean;
}

export interface AdminCardsPageResult {
  items: AdminCardSummary[];
  totalCount: number;
  activeTotalCount: number;
  trashedTotalCount: number;
  page: number;
  pageSize: 25 | 50 | 100;
  totalPages: number;
  batches: string[];
}

const ANALYTICS_CACHE_TAG = 'admin-command-center-analytics';
const ANALYTICS_CACHE_TTL_MS = 60_000;
const analyticsMemCache = new Map<
  AnalyticsRangeDays,
  { data: AdminCommandCenterAnalytics; rpcReady: boolean; expiresAt: number }
>();

function invalidateAdminAnalyticsCache(): void {
  analyticsMemCache.clear();
  try {
    revalidateTag(ANALYTICS_CACHE_TAG, { expire: 0 });
  } catch {
    // Safe no-op outside Next request lifecycle
  }
}

function revalidateAdminDashboardRoutes(): void {
  invalidateAdminAnalyticsCache();
  try {
    revalidatePath('/admin');
  } catch {
    // Safe no-op outside Next request lifecycle
  }
}

const RESERVED_LOYALTY_SLUGS = new Set(['admin', 'api', 'auth', 'dashboard', 'login']);

function normalizeUrl(raw: string | null | undefined): string | undefined {
  const val = (raw || '').trim();
  if (!val) return undefined;
  if (/^https?:\/\//i.test(val)) return val;
  return `https://${val}`;
}

function getErrMsg(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function sanitizeKebabSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

async function getAdminUser() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !user.email) return null;
    if (!isSuperAdminEmail(user.email)) return null;
    return user;
  } catch (err) {
    console.error('getAdminUser error:', err);
    return null;
  }
}

export type UserLookupResult =
  | { status: 'found'; user: { id: string; email?: string } }
  | { status: 'not_found' }
  | { status: 'lookup_error'; code?: string };

export async function findAuthUserByEmail(email: string): Promise<UserLookupResult> {
  const normalized = email?.trim()?.toLowerCase() || '';
  if (!normalized) return { status: 'not_found' };

  let page = 1;
  const perPage = 1000;
  const maxPages = 10; // Bounded iteration up to 10,000 users

  try {
    while (page <= maxPages) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });

      if (error) {
        console.error(`[AuthLookup] API error: status=${error.status || 'unknown'}`);
        return { status: 'lookup_error', code: String(error.status || 'API_ERROR') };
      }

      if (!data || !Array.isArray(data.users)) {
        console.error(`[AuthLookup] Malformed response data on page ${page}`);
        return { status: 'lookup_error', code: 'MALFORMED_RESPONSE' };
      }

      const found = data.users.find((u) => u.email?.trim()?.toLowerCase() === normalized);
      if (found) {
        return { status: 'found', user: { id: found.id, email: found.email } };
      }

      if (data.users.length < perPage) {
        return { status: 'not_found' };
      }

      page++;
    }

    console.error(`[AuthLookup] Page limit exhaustion reached (${maxPages} pages)`);
    return { status: 'lookup_error', code: 'PAGE_LIMIT_EXHAUSTION' };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'unknown';
    console.error(`[AuthLookup] Thrown exception during lookup:`, message);
    return { status: 'lookup_error', code: 'THROWN_EXCEPTION' };
  }
}

function generateUnambiguousCode(existingCodes: Set<string>): string {
  const chars = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  } while (existingCodes.has(code));
  existingCodes.add(code);
  return code;
}

export async function provisionIndividualClientCardAction(formData: FormData): Promise<{
  success: boolean;
  error?: string;
  code?: string;
  slug?: string;
}> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const fullName = (formData.get('full_name')?.toString() || '').trim();
    if (!fullName) {
      return { success: false, error: 'يرجى إدخال اسم العميل.' };
    }

    const jobTitle = (formData.get('job_title')?.toString() || '').trim() || null;
    const company = (formData.get('company')?.toString() || '').trim() || null;
    const bio = (formData.get('bio')?.toString() || '').trim() || null;
    const phone = (formData.get('phone')?.toString() || '').trim() || null;
    const phone2 = (formData.get('phone2')?.toString() || '').trim() || undefined;
    const whatsapp = (formData.get('whatsapp')?.toString() || '').trim() || phone || null;
    const email = (formData.get('email')?.toString() || '').trim() || null;
    const website = normalizeUrl(formData.get('website')?.toString()) || null;
    const vodafoneCash = (formData.get('vodafone_cash')?.toString() || '').trim() || null;
    const instapayUrl = normalizeUrl(formData.get('instapay_url')?.toString()) || null;
    const avatarUrl = (formData.get('avatar_url')?.toString() || '').trim() || null;
    const surfaceTheme =
      (formData.get('surface_theme')?.toString() as CardSurfaceTheme) || 'obsidian';
    const customSlugInput = (formData.get('custom_slug')?.toString() || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9\-]/g, '');

    const { data: existingCards } = await supabaseAdmin.from('cards').select('code');
    const existingCodes = new Set(
      ((existingCards || []) as Array<{ code: string }>).map((c) => c.code)
    );
    const code = generateUnambiguousCode(existingCodes);

    const asciiFromName = fullName
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9\-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    let slug = customSlugInput || asciiFromName || `vip-${code.toLowerCase()}`;

    const { data: slugCollision } = await supabaseAdmin
      .from('business_cards')
      .select('id')
      .eq('slug', slug)
      .maybeSingle();

    if (slugCollision) {
      slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const rawProduct = (formData.get('product')?.toString() || 'business').trim();
    const resolvedProduct: CardProduct = rawProduct === 'review' ? 'review' : 'business';
    const rawGoogleReviewUrl = (formData.get('google_review_url')?.toString() || '').trim();
    let safeGoogleReviewUrl: string | undefined;
    if (isGoogleReviewCard(resolvedProduct) && rawGoogleReviewUrl) {
      const normalized = normalizeUrl(rawGoogleReviewUrl);
      if (normalized) {
        const reviewCheck = validateSafeExternalUrl(normalized);
        if (!reviewCheck.ok) {
          return { success: false, error: `رابط تقييم جوجل غير صالح: ${reviewCheck.error}` };
        }
        safeGoogleReviewUrl = reviewCheck.url;
      }
    }

    const socialLinks: CardSocialLinks = {
      phone2,
      linkedin: normalizeUrl(formData.get('linkedin')?.toString()),
      facebook: normalizeUrl(formData.get('facebook')?.toString()),
      instagram: normalizeUrl(formData.get('instagram')?.toString()),
      tiktok: normalizeUrl(formData.get('tiktok')?.toString()),
      telegram: normalizeUrl(formData.get('telegram')?.toString()),
      location_url: normalizeUrl(formData.get('location_url')?.toString()),
      surface_theme: surfaceTheme,
      google_review_url: isGoogleReviewCard(resolvedProduct) ? safeGoogleReviewUrl : undefined,
      tap_opens_google_review:
        isGoogleReviewCard(resolvedProduct) && Boolean(safeGoogleReviewUrl),
      admin_provisioned: true,
    };

    const { data: createdCard, error: cardErr } = await supabaseAdmin
      .from('cards')
      .insert({
        code,
        owner_id: adminUser.id,
        product: resolvedProduct,
        target_url: isGoogleReviewCard(resolvedProduct) ? safeGoogleReviewUrl || null : null,
        status: 'active',
        batch_name: 'VIP-Individuals',
      })
      .select('*')
      .single();

    if (cardErr || !createdCard) throw cardErr;

    const { error: bcErr } = await supabaseAdmin.from('business_cards').insert({
      card_id: createdCard.id,
      slug,
      full_name: fullName,
      job_title: jobTitle,
      company,
      bio,
      phone,
      whatsapp,
      email,
      website,
      vodafone_cash: vodafoneCash,
      instapay_url: instapayUrl,
      avatar_url: avatarUrl,
      google_review_url: isGoogleReviewCard(resolvedProduct) ? safeGoogleReviewUrl || null : null,
      theme_color: '#181818',
      social_links: socialLinks,
      is_active: true,
    });

    if (bcErr) throw bcErr;

    revalidateAdminDashboardRoutes();
    revalidatePath('/dashboard');
    revalidatePath(`/c/${slug}`);

    return { success: true, code, slug };
  } catch (err: unknown) {
    console.error('provisionIndividualClientCardAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تجهيز كارت العميل.') };
  }
}

export interface GeneratedBatchCodePair {
  code: string;
  activationSecret: string;
}

export async function generateBatchAction(
  formData: FormData
): Promise<{
  success: boolean;
  error?: string;
  count?: number;
  generatedCodes?: GeneratedBatchCodePair[];
}> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const product = (formData.get('product')?.toString() || 'business') as CardProduct;
  const batchName = formData.get('batch_name')?.toString()?.trim() || `Batch-${Date.now()}`;
  const targetUrl = normalizeUrl(formData.get('target_url')?.toString()) || null;
  const loyaltySlug = (formData.get('loyalty_slug')?.toString() || '').trim().toLowerCase();
  const quantity = parseInt(formData.get('quantity')?.toString() || '10', 10);

  if (quantity < 1 || quantity > 500) {
    return { success: false, error: 'الكمية يجب أن تكون بين 1 و 500 كارت.' };
  }

  try {
    let resolvedTargetUrl: string | null = product === 'review' ? targetUrl : null;
    let resolvedStatus: CardStatus = 'unclaimed';
    let resolvedOwnerId: string | null = null;

    if (product === 'loyalty' && loyaltySlug && /^[a-z0-9-]+$/.test(loyaltySlug)) {
      const { data: prog } = await supabaseAdmin
        .from('loyalty_programs')
        .select('owner_id, slug')
        .eq('slug', loyaltySlug)
        .maybeSingle();

      if (prog) {
        resolvedTargetUrl = `/l/${prog.slug}`;
        resolvedStatus = 'active';
        resolvedOwnerId = prog.owner_id;
      }
    }

    const { data: existing } = await supabaseAdmin.from('cards').select('code');
    const existingCodes = new Set(
      ((existing || []) as Array<{ code: string }>).map((c) => c.code)
    );

    const rowsToInsert = [];
    const secretByCode = new Map<string, string>();
    for (let i = 0; i < quantity; i++) {
      const code = generateUnambiguousCode(existingCodes);
      const activationSecret = generateSecretActivationCode();
      secretByCode.set(code, activationSecret);
      rowsToInsert.push({
        code,
        owner_id: resolvedOwnerId,
        product,
        status: resolvedStatus,
        batch_name: batchName,
        target_url: resolvedTargetUrl,
      });
    }

    const { data: insertedCards, error: insertErr } = await supabaseAdmin
      .from('cards')
      .insert(rowsToInsert)
      .select('id, code');
    if (insertErr) throw insertErr;

    const generatedCodes: GeneratedBatchCodePair[] = [];
    const activationRows: Array<{
      card_id: string;
      code_hash: string;
      code_hint: string;
      created_by: string;
    }> = [];

    for (const row of insertedCards || []) {
      const secret = secretByCode.get(row.code);
      if (secret) {
        generatedCodes.push({ code: row.code, activationSecret: secret });
        activationRows.push({
          card_id: row.id,
          code_hash: hashActivationCode(secret),
          code_hint: formatActivationCodeHint(secret),
          created_by: adminUser.id,
        });
      }
    }

    if (activationRows.length > 0) {
      const { error: actErr } = await supabaseAdmin
        .from('card_activation_codes')
        .insert(activationRows);
      if (
        actErr &&
        actErr.code !== '42P01' &&
        actErr.code !== 'PGRST205' &&
        !actErr.message?.includes('card_activation_codes')
      ) {
        console.error('generateBatchAction activation codes error:', actErr);
      }
    }

    revalidateAdminDashboardRoutes();
    return { success: true, count: quantity, generatedCodes };
  } catch (err: unknown) {
    console.error('generateBatchAction error:', err);
    return { success: false, error: getErrMsg(err, 'فشل توليد البطاقات') };
  }
}

export async function updateCardStatusAction(
  cardId: string,
  status: CardStatus,
  targetUrl?: string
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول' };
  }

  try {
    const updateData: Record<string, unknown> = { status };
    if (targetUrl !== undefined) {
      updateData.target_url = targetUrl;
    }

    const { error } = await supabaseAdmin.from('cards').update(updateData).eq('id', cardId);
    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'فشل التحديث') };
  }
}

export async function adminTransferCardOwnerAction(
  cardId: string,
  recipientEmail: string,
  createIfMissing = false
): Promise<{ success: boolean; error?: string; createdAccount?: boolean }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const cleanEmail = recipientEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'يرجى إدخال بريد إلكتروني صحيح للمالك الجديد.' };
    }

    let recipientId: string | null = null;
    let createdAccount = false;

    const recipientRes = await findAuthUserByEmail(cleanEmail);
    if (recipientRes.status === 'lookup_error') {
      return {
        success: false,
        error: 'تعذر التحقق من حساب المستخدم بسبب خطأ مؤقت في النظام، يرجى المحاولة لاحقاً.',
      };
    }

    if (recipientRes.status === 'found') {
      recipientId = recipientRes.user.id;
    } else if (createIfMissing) {
      const tempPass = `${generateSecretActivationCode()}!a1`;
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password: tempPass,
        email_confirm: true,
        user_metadata: { account_kind: 'individual', created_by_admin: true },
      });
      if (createErr || !created.user) {
        return {
          success: false,
          error: `تعذر إنشاء حساب للعميل (${cleanEmail}): ${createErr?.message || 'خطأ'}`,
        };
      }
      recipientId = created.user.id;
      createdAccount = true;
    } else {
      return {
        success: false,
        error: `لا يوجد حساب مسجل بالبريد (${cleanEmail}) بعد. فعّل خيار «إنشاء حساب تلقائياً» أو اطلب من العميل التسجيل أولاً.`,
      };
    }

    const { error: upErr } = await supabaseAdmin
      .from('cards')
      .update({ owner_id: recipientId })
      .eq('id', cardId);

    if (upErr) throw upErr;

    const { data: bc } = await supabaseAdmin
      .from('business_cards')
      .select('id, social_links')
      .eq('card_id', cardId)
      .maybeSingle();

    if (bc) {
      const prevSocials =
        bc.social_links && typeof bc.social_links === 'object' && !Array.isArray(bc.social_links)
          ? (bc.social_links as CardSocialLinks)
          : {};
      await supabaseAdmin
        .from('business_cards')
        .update({
          social_links: { ...prevSocials, admin_provisioned: false },
        })
        .eq('id', bc.id);
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true, createdAccount };
  } catch (err: unknown) {
    console.error('adminTransferCardOwnerAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر نقل ملكية الكارت.') };
  }
}

export async function adminOverrideCardTargetAction(
  cardId: string,
  mapsInput: string,
  reason?: string
): Promise<{ success: boolean; error?: string; placeName?: string; targetUrl?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('id', cardId)
      .maybeSingle();

    if (!card) {
      return { success: false, error: 'الكارت غير موجود.' };
    }

    const resolved = await resolveGoogleMapsReviewLink(mapsInput);
    let finalUrl = '';
    let finalPlaceId: string | null = null;
    let finalPlaceName: string | null = null;

    if (resolved.ok) {
      finalUrl = resolved.reviewUrl;
      finalPlaceId = resolved.placeId;
      finalPlaceName = resolved.placeName;
    } else {
      const normalized = normalizeUrl(mapsInput);
      if (!normalized) {
        return { success: false, error: resolved.error || 'الرابط غير صالح.' };
      }
      finalUrl = normalized;
    }

    const prevCount =
      typeof (card as { target_change_count?: number }).target_change_count === 'number'
        ? (card as { target_change_count: number }).target_change_count
        : 0;

    const { error } = await supabaseAdmin
      .from('cards')
      .update({
        target_url: finalUrl,
        google_place_id: finalPlaceId,
        google_place_name: finalPlaceName,
        target_change_count: prevCount + 1,
        status: 'active',
      })
      .eq('id', cardId);

    if (
      error &&
      (error.code === '42703' ||
        error.code === 'PGRST204' ||
        error.message?.includes('google_place_id'))
    ) {
      const { error: fbErr } = await supabaseAdmin
        .from('cards')
        .update({ target_url: finalUrl, status: 'active' })
        .eq('id', cardId);
      if (fbErr) throw fbErr;
    } else if (error) {
      throw error;
    }

    try {
      await supabaseAdmin.from('card_target_changes').insert({
        card_id: cardId,
        changed_by_user_id: adminUser.id,
        changed_by_email: adminUser.email || null,
        changed_by_role: 'admin',
        old_target_url: card.target_url || null,
        new_target_url: finalUrl,
        old_place_name: (card as { google_place_name?: string | null }).google_place_name || null,
        new_place_name: finalPlaceName,
        old_place_id: (card as { google_place_id?: string | null }).google_place_id || null,
        new_place_id: finalPlaceId,
        reason: reason?.trim().slice(0, 200) || 'تعديل إداري لوجهة الكارت',
      });
    } catch {
      // ignore if table unmigrated
    }

    if (finalPlaceId) {
      await captureInitialReviewBaselineIfMissing({
        cardId,
        placeId: finalPlaceId,
        placeName: finalPlaceName,
        capturedBy: adminUser.id,
      });
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath(`/q/${card.code}`);
    return { success: true, placeName: finalPlaceName || undefined, targetUrl: finalUrl };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر تعديل وجهة الكارت.') };
  }
}

export async function adminToggleCardLockAction(
  cardId: string,
  locked: boolean
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const { error } = await supabaseAdmin
      .from('cards')
      .update({ target_locked: locked })
      .eq('id', cardId);

    if (error) {
      if (error.code === '42703' || error.code === 'PGRST204') {
        return { success: false, error: 'عمود القفل يحتاج تطبيق تحديث قاعدة البيانات (Phase A).' };
      }
      throw error;
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر تغيير حالة قفل الكارت.') };
  }
}

export async function adminResetCardAction(
  cardId: string
): Promise<{ success: boolean; error?: string; activationSecret?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('id', cardId)
      .maybeSingle();

    if (!card) {
      return { success: false, error: 'الكارت غير موجود.' };
    }

    const { error: resetErr } = await supabaseAdmin
      .from('cards')
      .update({
        status: 'unclaimed',
        owner_id: null,
        target_url: null,
        google_place_id: null,
        google_place_name: null,
        target_locked: false,
      })
      .eq('id', cardId);

    if (
      resetErr &&
      (resetErr.code === '42703' ||
        resetErr.code === 'PGRST204' ||
        resetErr.message?.includes('google_place_id'))
    ) {
      const { error: fbErr } = await supabaseAdmin
        .from('cards')
        .update({ status: 'unclaimed', owner_id: null, target_url: null })
        .eq('id', cardId);
      if (fbErr) throw fbErr;
    } else if (resetErr) {
      throw resetErr;
    }

    const freshSecret = generateSecretActivationCode();
    try {
      await supabaseAdmin
        .from('card_activation_codes')
        .update({ revoked_at: new Date().toISOString() })
        .eq('card_id', cardId)
        .is('used_at', null)
        .is('revoked_at', null);

      await supabaseAdmin.from('card_activation_codes').insert({
        card_id: cardId,
        code_hash: hashActivationCode(freshSecret),
        code_hint: formatActivationCodeHint(freshSecret),
        created_by: adminUser.id,
      });

      await supabaseAdmin.from('card_target_changes').insert({
        card_id: cardId,
        changed_by_user_id: adminUser.id,
        changed_by_email: adminUser.email || null,
        changed_by_role: 'admin',
        old_target_url: card.target_url || null,
        new_target_url: null,
        old_place_name: (card as { google_place_name?: string | null }).google_place_name || null,
        new_place_name: null,
        reason: 'إعادة ضبط الكارت وتوليد كود تفعيل سري جديد',
      });

      await Promise.all([
        supabaseAdmin.from('card_review_baselines').delete().eq('card_id', cardId),
        supabaseAdmin.from('card_place_reviews_cache').delete().eq('card_id', cardId),
      ]);
    } catch {
      // ignore if Phase A tables pending migration
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath(`/q/${card.code}`);
    revalidatePath(`/activate/${card.code}`);
    return { success: true, activationSecret: freshSecret };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر إعادة ضبط الكارت.') };
  }
}

export async function adminUpdateFaultReportStatusAction(
  reportId: string,
  status: CardFaultStatus,
  adminNote?: string
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const resolvedAt =
      status === 'replaced' || status === 'resolved' || status === 'rejected'
        ? new Date().toISOString()
        : null;

    const { error } = await supabaseAdmin
      .from('card_fault_reports')
      .update({
        status,
        admin_note: adminNote?.trim().slice(0, 500) || null,
        resolved_at: resolvedAt,
      })
      .eq('id', reportId);

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: getErrMsg(err, 'تعذر تحديث حالة البلاغ.') };
  }
}

export async function createCompanyAction(formData: FormData): Promise<{
  success: boolean;
  error?: string;
  slug?: string;
  generatedCards?: number;
}> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول' };
  }

  try {
    const name = formData.get('name')?.toString()?.trim() || '';
    const contactEmail = formData.get('contact_email')?.toString()?.trim().toLowerCase() || null;
    let batchName = formData.get('batch_name')?.toString()?.trim() || '';
    const fleetQuantity = parseInt(formData.get('fleet_quantity')?.toString() || '0', 10);

    if (!name) {
      return { success: false, error: 'اسم الشركة مطلوب.' };
    }

    const cleanSlugBase =
      name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9\-]/g, '')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'company';

    const rand = Math.floor(1000 + Math.random() * 9000);
    const slug = `${cleanSlugBase}-${rand}`;

    if (!batchName) {
      batchName = `CORP-${cleanSlugBase.toUpperCase().slice(0, 10)}-${rand}`;
    }

    const { error } = await supabaseAdmin.from('companies').insert({
      name,
      slug,
      contact_email: contactEmail,
      batch_name: batchName,
    });

    if (error) throw error;

    let generatedCards = 0;
    if (fleetQuantity > 0 && fleetQuantity <= 500) {
      const { data: existing } = await supabaseAdmin.from('cards').select('code');
      const existingCodes = new Set(
        ((existing || []) as Array<{ code: string }>).map((c) => c.code)
      );

      const cardRows = [];
      for (let i = 0; i < fleetQuantity; i++) {
        const code = generateUnambiguousCode(existingCodes);
        cardRows.push({
          code,
          owner_id: adminUser.id,
          product: 'business' as CardProduct,
          status: 'active' as CardStatus,
          batch_name: batchName,
        });
      }

      const { data: insertedCards, error: cardsErr } = await supabaseAdmin
        .from('cards')
        .insert(cardRows)
        .select('id, code');

      if (cardsErr) throw cardsErr;

      if (insertedCards && insertedCards.length > 0) {
        const bcRows = insertedCards.map((c: { id: string; code: string }, idx: number) => ({
          card_id: c.id,
          slug: `${slug}-emp-${idx + 1}-${c.code.toLowerCase()}`,
          full_name: `${name} — كارت #${idx + 1}`,
          company: name,
          theme_color: '#181818',
          social_links: { surface_theme: 'obsidian', admin_provisioned: true },
          is_active: true,
        }));
        await supabaseAdmin.from('business_cards').insert(bcRows);
        generatedCards = insertedCards.length;
      }
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    return { success: true, slug, generatedCards };
  } catch (err: unknown) {
    console.error('createCompanyAction error:', err);
    return { success: false, error: getErrMsg(err, 'فشل إنشاء مساحة الشركة') };
  }
}

export async function addCardsToCompanyFleetAction(
  companyId: string,
  quantity: number
): Promise<{ success: boolean; error?: string; count?: number }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const safeQty = Math.floor(quantity);
  if (!Number.isFinite(safeQty) || safeQty < 1 || safeQty > 200) {
    return { success: false, error: 'الكمية يجب أن تكون بين 1 و 200 كارت.' };
  }

  try {
    const { data: company, error: coErr } = await supabaseAdmin
      .from('companies')
      .select('id, name, slug, batch_name')
      .eq('id', companyId)
      .maybeSingle();

    if (coErr || !company) {
      return { success: false, error: 'لم يتم العثور على الشركة.' };
    }

    const batchName =
      company.batch_name || `CORP-${company.slug.toUpperCase().slice(0, 14)}`;

    if (!company.batch_name) {
      await supabaseAdmin
        .from('companies')
        .update({ batch_name: batchName })
        .eq('id', company.id);
    }

    const [{ data: existing }, { count: existingInBatch }] = await Promise.all([
      supabaseAdmin.from('cards').select('code'),
      supabaseAdmin
        .from('cards')
        .select('*', { count: 'exact', head: true })
        .eq('batch_name', batchName),
    ]);

    const existingCodes = new Set(
      ((existing || []) as Array<{ code: string }>).map((c) => c.code)
    );

    const cardRows = [];
    for (let i = 0; i < safeQty; i++) {
      const code = generateUnambiguousCode(existingCodes);
      cardRows.push({
        code,
        owner_id: adminUser.id,
        product: 'business' as CardProduct,
        status: 'active' as CardStatus,
        batch_name: batchName,
      });
    }

    const { data: insertedCards, error: insertErr } = await supabaseAdmin
      .from('cards')
      .insert(cardRows)
      .select('id, code');

    if (insertErr) throw insertErr;

    const startIdx = existingInBatch || 0;
    if (insertedCards && insertedCards.length > 0) {
      const bcRows = insertedCards.map((c: { id: string; code: string }, idx: number) => ({
        card_id: c.id,
        slug: `${company.slug}-emp-${startIdx + idx + 1}-${c.code.toLowerCase()}`,
        full_name: `${company.name} — كارت #${startIdx + idx + 1}`,
        company: company.name,
        theme_color: '#181818',
        social_links: { surface_theme: 'obsidian', admin_provisioned: true },
        is_active: true,
      }));
      await supabaseAdmin.from('business_cards').insert(bcRows);
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath(`/org/${company.slug}`);

    return { success: true, count: insertedCards?.length || safeQty };
  } catch (err: unknown) {
    console.error('addCardsToCompanyFleetAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر إضافة كروت للأسطول.') };
  }
}

export async function updateCompanyManagerEmailAction(
  companyId: string,
  contactEmail: string
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const cleanEmail = contactEmail.trim().toLowerCase() || null;

    const { data: updated, error } = await supabaseAdmin
      .from('companies')
      .update({ contact_email: cleanEmail })
      .eq('id', companyId)
      .select('slug')
      .single();

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    if (updated?.slug) {
      revalidatePath(`/org/${updated.slug}`);
    }

    return { success: true };
  } catch (err: unknown) {
    console.error('updateCompanyManagerEmailAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تحديث بريد مسؤول الشركة.') };
  }
}

export async function createLoyaltyProgramAction(formData: FormData): Promise<{
  success: boolean;
  error?: string;
  slug?: string;
  pin?: string;
  generatedCards?: number;
}> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const businessName = (formData.get('business_name')?.toString() || '').trim().slice(0, 60);
    if (!businessName) {
      return { success: false, error: 'يرجى إدخال اسم المطعم أو النشاط التجاري.' };
    }

    const rawSlugInput = (formData.get('slug')?.toString() || '').trim();
    const hasCustomSlug = rawSlugInput.length > 0;
    let finalSlug = sanitizeKebabSlug(hasCustomSlug ? rawSlugInput : businessName);

    if (!finalSlug) {
      finalSlug = `loyalty-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    if (RESERVED_LOYALTY_SLUGS.has(finalSlug)) {
      if (hasCustomSlug) {
        return {
          success: false,
          error: 'هذا الرابط المختصر محجوز للنظام، يرجى اختيار رابط آخر.',
        };
      }
      finalSlug = `${finalSlug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const { data: slugTaken } = await supabaseAdmin
      .from('loyalty_programs')
      .select('id')
      .eq('slug', finalSlug)
      .maybeSingle();

    if (slugTaken) {
      if (hasCustomSlug) {
        return {
          success: false,
          error: 'هذا الرابط المختصر مستخدم بالفعل لنظام ولاء آخر، اختر رابطاً مختلفاً.',
        };
      }
      finalSlug = `${finalSlug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const ownerEmailRaw = (formData.get('owner_email')?.toString() || '').trim().toLowerCase();
    let resolvedOwnerId = adminUser.id;
    if (ownerEmailRaw) {
      const ownerRes = await findAuthUserByEmail(ownerEmailRaw);
      if (ownerRes.status === 'lookup_error') {
        return { success: false, error: 'تعذر التحقق من حساب مالك النظام بسبب خطأ مؤقت في النظام، يرجى المحاولة لاحقاً.' };
      }
      if (ownerRes.status === 'not_found') {
        return {
          success: false,
          error: `لا يوجد حساب مسجل بالبريد (${ownerEmailRaw}) بعد. اترك حقل البريد فارغاً لإنشاء النظام تحت إدارتك الآن ويمكنك تعيين المالك لاحقاً.`,
        };
      }
      const ownerUser = ownerRes.user;
      resolvedOwnerId = ownerUser.id;

      // Grant restaurant loyalty role only to newly assigned non-admin owners
      if (!isSuperAdminEmail(ownerEmailRaw)) {
        try {
          await supabaseAdmin.auth.admin.updateUserById(ownerUser.id, {
            app_metadata: { role: 'restaurant' },
          });
        } catch (roleErr) {
          console.error('Assign restaurant role non-fatal error:', roleErr);
        }
      }
    }

    const rawColor = (formData.get('primary_color')?.toString() || '').trim();
    const primaryColor = /^#[0-9A-Fa-f]{6}$/.test(rawColor) ? rawColor : '#181818';

    const parsedStamps = parseInt(formData.get('stamps_required')?.toString() || '6', 10);
    const stampsRequired = Math.min(Math.max(Number.isFinite(parsedStamps) ? parsedStamps : 6, 3), 12);

    const parsedMinBill = parseInt(formData.get('min_bill_egp')?.toString() || '100', 10);
    const minBillEgp = Number.isFinite(parsedMinBill) ? Math.max(parsedMinBill, 0) : 100;

    const parsedCooldown = parseInt(formData.get('cooldown_hours')?.toString() || '18', 10);
    const cooldownHours = Math.min(
      Math.max(Number.isFinite(parsedCooldown) ? parsedCooldown : 18, 1),
      72
    );

    const rewardTitle =
      (formData.get('reward_title')?.toString() || '').trim().slice(0, 80) ||
      'وجبتك السادسة مجاناً';
    const rewardTerms =
      (formData.get('reward_terms')?.toString() || '').trim() ||
      'بحد أقصى متوسط طلباتك أو من قائمة المكافآت المختارة';
    const menuUrl = (formData.get('menu_url')?.toString() || '').trim();
    const encodedRewardTerms = encodeRewardTermsAndMenu(rewardTerms, menuUrl);

    const parsedTableQty = parseInt(
      formData.get('table_cards_quantity')?.toString() || '0',
      10
    );
    const tableCardsQuantity = Number.isFinite(parsedTableQty)
      ? Math.min(Math.max(parsedTableQty, 0), 200)
      : 0;

    const programId = crypto.randomUUID();
    const initialPin = generateRandomPin();
    const dailyPinHash = hashDailyPin(initialPin, programId);

    const { error: insertErr } = await supabaseAdmin.from('loyalty_programs').insert({
      id: programId,
      owner_id: resolvedOwnerId,
      slug: finalSlug,
      business_name: businessName,
      primary_color: primaryColor,
      stamps_required: stampsRequired,
      min_bill_egp: minBillEgp,
      reward_title: rewardTitle,
      reward_terms: encodedRewardTerms,
      cooldown_hours: cooldownHours,
      daily_pin_hash: dailyPinHash,
      daily_pin_display: initialPin,
      pin_rotated_at: new Date().toISOString(),
      is_active: true,
    });

    if (insertErr) {
      if (insertErr.code === '23505') {
        return {
          success: false,
          error: 'الرابط المختصر مستخدم بالفعل، يرجى اختيار رابط آخر.',
        };
      }
      throw insertErr;
    }

    let generatedCards = 0;
    if (tableCardsQuantity > 0) {
      const { data: existing } = await supabaseAdmin.from('cards').select('code');
      const existingCodes = new Set(
        ((existing || []) as Array<{ code: string }>).map((c) => c.code)
      );

      const batchName = `LOYALTY-${finalSlug.toUpperCase().slice(0, 20)}`;
      const cardRows = [];
      for (let i = 0; i < tableCardsQuantity; i++) {
        const code = generateUnambiguousCode(existingCodes);
        cardRows.push({
          code,
          owner_id: resolvedOwnerId,
          product: 'loyalty' as CardProduct,
          status: 'active' as CardStatus,
          batch_name: batchName,
          target_url: `/l/${finalSlug}`,
        });
      }

      const { error: cardsErr } = await supabaseAdmin.from('cards').insert(cardRows);
      if (cardsErr) throw cardsErr;
      generatedCards = cardRows.length;
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/loyalty');
    revalidatePath(`/dashboard/loyalty/${finalSlug}`);
    revalidatePath(`/l/${finalSlug}`);

    return {
      success: true,
      slug: finalSlug,
      pin: initialPin,
      generatedCards,
    };
  } catch (err: unknown) {
    console.error('createLoyaltyProgramAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر إنشاء نظام الولاء الجديد.') };
  }
}

export async function toggleLoyaltyProgramStatusAction(
  programId: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const { data: updated, error } = await supabaseAdmin
      .from('loyalty_programs')
      .update({ is_active: isActive })
      .eq('id', programId)
      .select('slug')
      .single();

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/loyalty');
    if (updated?.slug) {
      revalidatePath(`/dashboard/loyalty/${updated.slug}`);
      revalidatePath(`/l/${updated.slug}`);
    }

    return { success: true };
  } catch (err: unknown) {
    console.error('toggleLoyaltyProgramStatusAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تحديث حالة نظام الولاء.') };
  }
}

export async function adminRotateLoyaltyPinAction(programId: string): Promise<{
  success: boolean;
  error?: string;
  newPin?: string;
}> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const { data: prog, error: fetchErr } = await supabaseAdmin
      .from('loyalty_programs')
      .select('id, slug')
      .eq('id', programId)
      .maybeSingle();

    if (fetchErr || !prog) {
      return { success: false, error: 'نظام الولاء غير موجود.' };
    }

    const newPin = generateRandomPin();
    const newHash = hashDailyPin(newPin, prog.id);
    const rotatedAt = new Date().toISOString();

    const { error: updateErr } = await supabaseAdmin
      .from('loyalty_programs')
      .update({
        daily_pin_hash: newHash,
        daily_pin_display: newPin,
        pin_rotated_at: rotatedAt,
      })
      .eq('id', prog.id);

    if (updateErr) throw updateErr;

    revalidatePath('/admin');
    revalidatePath('/dashboard/loyalty');
    revalidatePath(`/dashboard/loyalty/${prog.slug}`);

    return { success: true, newPin };
  } catch (err: unknown) {
    console.error('adminRotateLoyaltyPinAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تدوير كود الكاشير.') };
  }
}

export async function assignLoyaltyProgramOwnerAction(
  programId: string,
  ownerEmail: string
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const cleanEmail = ownerEmail.trim().toLowerCase();
    if (!cleanEmail) {
      return { success: false, error: 'يرجى إدخال البريد الإلكتروني لمالك المطعم.' };
    }

    const ownerRes = await findAuthUserByEmail(cleanEmail);
    if (ownerRes.status === 'lookup_error') {
      return { success: false, error: 'تعذر التحقق من حساب مالك المطعم بسبب خطأ مؤقت في النظام، يرجى المحاولة لاحقاً.' };
    }
    if (ownerRes.status === 'not_found') {
      return {
        success: false,
        error: `لا يوجد حساب مسجل بالبريد (${cleanEmail}) بعد. اطلب من صاحب المطعم إنشاء حساب أولاً.`,
      };
    }
    const ownerUser = ownerRes.user;

    const { data: updated, error } = await supabaseAdmin
      .from('loyalty_programs')
      .update({ owner_id: ownerUser.id })
      .eq('id', programId)
      .select('slug')
      .single();

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/loyalty');
    if (updated?.slug) {
      revalidatePath(`/dashboard/loyalty/${updated.slug}`);
    }

    return { success: true };
  } catch (err: unknown) {
    console.error('assignLoyaltyProgramOwnerAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تعيين مالك نظام الولاء.') };
  }
}

export async function generateLoyaltyTableCardsAction(
  programId: string,
  quantity: number
): Promise<{ success: boolean; error?: string; count?: number }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const safeQty = Math.floor(quantity);
  if (!Number.isFinite(safeQty) || safeQty < 1 || safeQty > 200) {
    return { success: false, error: 'الكمية يجب أن تكون بين 1 و 200 كارت.' };
  }

  try {
    const { data: prog, error: progErr } = await supabaseAdmin
      .from('loyalty_programs')
      .select('id, slug, owner_id')
      .eq('id', programId)
      .maybeSingle();

    if (progErr || !prog) {
      return { success: false, error: 'نظام الولاء غير موجود.' };
    }

    const { data: existing } = await supabaseAdmin.from('cards').select('code');
    const existingCodes = new Set(
      ((existing || []) as Array<{ code: string }>).map((c) => c.code)
    );

    const batchName = `LOYALTY-${prog.slug.toUpperCase().slice(0, 20)}`;
    const cardRows = [];
    for (let i = 0; i < safeQty; i++) {
      const code = generateUnambiguousCode(existingCodes);
      cardRows.push({
        code,
        owner_id: prog.owner_id,
        product: 'loyalty' as CardProduct,
        status: 'active' as CardStatus,
        batch_name: batchName,
        target_url: `/l/${prog.slug}`,
      });
    }

    const { error: insertErr } = await supabaseAdmin.from('cards').insert(cardRows);
    if (insertErr) throw insertErr;

    revalidatePath('/admin');
    revalidatePath('/dashboard/loyalty');

    return { success: true, count: cardRows.length };
  } catch (err: unknown) {
    console.error('generateLoyaltyTableCardsAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر توليد كروت الطاولات.') };
  }
}

export async function updateCardOrderStatusAction(
  requestId: string,
  status: CardOrderStatus
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  if (!['requested', 'contacted', 'completed', 'cancelled'].includes(status)) {
    return { success: false, error: 'حالة الطلب غير صالحة.' };
  }

  try {
    const { error } = await supabaseAdmin
      .from('card_order_requests')
      .update({ status })
      .eq('id', requestId);

    if (error) throw error;

    revalidateAdminDashboardRoutes();
    return { success: true };
  } catch (err: unknown) {
    console.error('updateCardOrderStatusAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تحديث حالة طلب الكارت.') };
  }
}

function isMissingSchemaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === '42703' ||
    e.code === '42P01' ||
    e.code === 'PGRST204' ||
    e.code === 'PGRST205' ||
    Boolean(e.message?.includes('deleted_at') || e.message?.includes('admin_audit_logs'))
  );
}

async function writeAdminAuditLog(params: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetIds: string[];
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from('admin_audit_logs').insert({
      actor_id: params.actorId,
      actor_email: params.actorEmail,
      action: params.action,
      target_type: 'card',
      target_ids: params.targetIds,
      metadata: params.metadata || {},
    });
    if (error && !isMissingSchemaError(error)) {
      console.error('writeAdminAuditLog error:', error);
    }
  } catch (err) {
    console.error('writeAdminAuditLog unexpected error:', err);
  }
}

function normalizeCardIds(rawIds: string[]): string[] {
  return Array.from(
    new Set(
      (rawIds || [])
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter((id) => /^[0-9a-f-]{36}$/i.test(id))
    )
  ).slice(0, 200);
}

async function computeAnalyticsFallbackUncached(
  days: AnalyticsRangeDays
): Promise<AdminCommandCenterAnalytics> {
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const currStart = new Date(todayUtc.getTime() - (days - 1) * 86400_000);
  const prevStart = new Date(currStart.getTime() - days * 86400_000);
  const weekStart = new Date(todayUtc.getTime() - 6 * 86400_000);
  const prevWeekStart = new Date(todayUtc.getTime() - 13 * 86400_000);

  const cardSelectPrimary =
    'id, code, product, status, batch_name, target_url, created_at, deleted_at, is_free_profile';
  const cardSelectLegacy = 'id, code, product, status, batch_name, target_url, created_at';

  const [cardsRes, scansRes, bcRes, loyaltyRes, ordersRes, auditRes] = await Promise.all([
    supabaseAdmin.from('cards').select(cardSelectPrimary).limit(10000),
    supabaseAdmin
      .from('scans')
      .select('card_id, scanned_at, source, city, country')
      .gte('scanned_at', prevStart.toISOString())
      .limit(20000),
    supabaseAdmin.from('business_cards').select('card_id, full_name').limit(10000),
    supabaseAdmin.from('loyalty_programs').select('slug, business_name').limit(500),
    supabaseAdmin.from('card_order_requests').select('created_at').limit(5000),
    supabaseAdmin
      .from('admin_audit_logs')
      .select('id, action, target_type, target_ids, metadata, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  let cardRows: Array<{
    id: string;
    code: string;
    product: CardProduct;
    status: CardStatus;
    batch_name: string | null;
    target_url: string | null;
    created_at: string;
    deleted_at?: string | null;
    is_free_profile?: boolean | null;
  }> = [];

  if (!cardsRes.error && cardsRes.data) {
    cardRows = cardsRes.data as unknown as typeof cardRows;
  } else {
    const legacy = await supabaseAdmin.from('cards').select(cardSelectLegacy).limit(10000);
    cardRows = (legacy.data || []) as unknown as typeof cardRows;
  }

  const activeCards = cardRows.filter((c) => !c.deleted_at);
  const deletedCards = cardRows.filter((c) => Boolean(c.deleted_at));
  const activeCardSet = new Set(activeCards.map((c) => c.id));

  const bcNameByCardId = new Map<string, string>();
  for (const bc of (bcRes.data || []) as Array<{ card_id: string; full_name: string }>) {
    if (bc.full_name?.trim()) bcNameByCardId.set(bc.card_id, bc.full_name.trim());
  }
  const lpNameBySlug = new Map<string, string>();
  for (const lp of (loyaltyRes.data || []) as Array<{ slug: string; business_name: string }>) {
    if (lp.business_name?.trim()) lpNameBySlug.set(`/l/${lp.slug}`, lp.business_name.trim());
  }

  const currMs = currStart.getTime();
  const prevMs = prevStart.getTime();
  const weekMs = weekStart.getTime();
  const prevWeekMs = prevWeekStart.getTime();

  const sparkDays = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(todayUtc.getTime() - (6 - idx) * 86400_000);
    return d.toISOString().slice(0, 10);
  });

  const sparkTotalCards = sparkDays.map(
    (d) => activeCards.filter((c) => c.created_at.slice(0, 10) <= d).length
  );
  const sparkActiveCards = sparkDays.map(
    (d) =>
      activeCards.filter((c) => c.status === 'active' && c.created_at.slice(0, 10) <= d).length
  );
  const sparkNewWeek = sparkDays.map(
    (d) => activeCards.filter((c) => c.created_at.slice(0, 10) === d).length
  );
  const sparkFree = sparkDays.map(
    (d) =>
      activeCards.filter((c) => Boolean(c.is_free_profile) && c.created_at.slice(0, 10) <= d)
        .length
  );

  const orderRows = (!ordersRes.error && ordersRes.data
    ? ordersRes.data
    : []) as Array<{ created_at: string }>;
  const sparkOrders = sparkDays.map(
    (d) => orderRows.filter((o) => o.created_at.slice(0, 10) === d).length
  );

  const scanRows = ((!scansRes.error && scansRes.data ? scansRes.data : []) as Array<{
    card_id: string;
    scanned_at: string;
    source?: string | null;
    city?: string | null;
    country?: string | null;
  }>).filter((s) => activeCardSet.has(s.card_id));

  const sparkScans = sparkDays.map(
    (d) => scanRows.filter((s) => s.scanned_at.slice(0, 10) === d).length
  );

  const tsMap = new Map<string, { total: number; nfc: number; qr: number; other: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(todayUtc.getTime() - i * 86400_000).toISOString().slice(0, 10);
    tsMap.set(d, { total: 0, nfc: 0, qr: 0, other: 0 });
  }

  let scansCurr = 0;
  let scansPrev = 0;
  const scansByCard = new Map<string, number>();
  const cityCounts = new Map<string, { city: string; country: string; count: number }>();

  for (const s of scanRows) {
    const t = new Date(s.scanned_at).getTime();
    if (t >= currMs) {
      scansCurr++;
      const d = s.scanned_at.slice(0, 10);
      const bucket = tsMap.get(d);
      if (bucket) {
        bucket.total++;
        if (s.source === 'nfc') bucket.nfc++;
        else if (s.source === 'qr') bucket.qr++;
        else bucket.other++;
      }
      scansByCard.set(s.card_id, (scansByCard.get(s.card_id) || 0) + 1);
      const cKey = `${s.city || 'غير محدد'}__${s.country || ''}`;
      const existingCity = cityCounts.get(cKey);
      if (existingCity) existingCity.count++;
      else {
        cityCounts.set(cKey, {
          city: s.city || 'غير محدد',
          country: s.country || '',
          count: 1,
        });
      }
    } else if (t >= prevMs) {
      scansPrev++;
    }
  }

  const productCounts = new Map<CardProduct, number>();
  const batchCounts = new Map<string, { count: number; active_count: number }>();

  for (const c of activeCards) {
    productCounts.set(c.product, (productCounts.get(c.product) || 0) + 1);
    const bName = (c.batch_name || '').trim() || 'بدون دفعة';
    const currB = batchCounts.get(bName) || { count: 0, active_count: 0 };
    currB.count++;
    if (c.status === 'active') currB.active_count++;
    batchCounts.set(bName, currB);
  }

  const topCards = activeCards
    .map((c) => {
      const label =
        bcNameByCardId.get(c.id) ||
        (c.target_url ? lpNameBySlug.get(c.target_url) : undefined) ||
        c.code;
      return {
        card_id: c.id,
        code: c.code,
        label,
        product: c.product,
        batch_name: c.batch_name,
        status: c.status,
        scans: scansByCard.get(c.id) || 0,
        all_time_scans: scansByCard.get(c.id) || 0,
      };
    })
    .filter((x) => x.scans > 0)
    .sort((a, b) => b.scans - a.scans)
    .slice(0, 10);

  const cardById = new Map(activeCards.map((c) => [c.id, c]));
  const activityItems: Array<Record<string, unknown>> = [];

  for (const s of [...scanRows].sort((a, b) => b.scanned_at.localeCompare(a.scanned_at)).slice(0, 8)) {
    const c = cardById.get(s.card_id);
    if (!c) continue;
    activityItems.push({
      id: `scan-${s.card_id}-${s.scanned_at}`,
      kind: 'scan',
      card_code: c.code,
      label: bcNameByCardId.get(c.id) || c.code,
      source: s.source || 'direct',
      city: s.city || null,
      batch_name: null,
      reason: null,
      count: 1,
      occurred_at: s.scanned_at,
    });
  }

  for (const c of [...activeCards].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6)) {
    activityItems.push({
      id: `card-${c.id}`,
      kind: 'card_created',
      card_code: c.code,
      label: bcNameByCardId.get(c.id) || c.code,
      source: c.product,
      city: null,
      batch_name: c.batch_name,
      reason: null,
      count: 1,
      occurred_at: c.created_at,
    });
  }

  for (const a of (auditRes.data || []) as Array<{
    id: string;
    action: string;
    target_type: string;
    target_ids: string[];
    metadata: Record<string, unknown>;
    created_at: string;
  }>) {
    const codes = Array.isArray(a.metadata?.codes) ? (a.metadata.codes as string[]) : [];
    activityItems.push({
      id: `audit-${a.id}`,
      kind: a.action,
      card_code: codes[0] || '',
      label: codes[0] || a.target_type,
      source: a.target_type,
      city: null,
      batch_name: null,
      reason: typeof a.metadata?.reason === 'string' ? a.metadata.reason : null,
      count: Math.max(1, a.target_ids?.length || 1),
      occurred_at: a.created_at,
    });
  }

  activityItems.sort((a, b) =>
    String(b.occurred_at || '').localeCompare(String(a.occurred_at || ''))
  );

  const { count: allTimeScansCount } = await supabaseAdmin
    .from('scans')
    .select('id', { count: 'exact', head: true });

  const ordersCurr = orderRows.filter((o) => new Date(o.created_at).getTime() >= currMs).length;
  const ordersPrev = orderRows.filter((o) => {
    const t = new Date(o.created_at).getTime();
    return t >= prevMs && t < currMs;
  }).length;

  const rawPayload = {
    range_days: days,
    generated_at: now.toISOString(),
    kpis: {
      total_cards: {
        current: activeCards.length,
        previous: activeCards.filter((c) => new Date(c.created_at).getTime() < currMs).length,
        sparkline: sparkTotalCards,
      },
      active_cards: {
        current: activeCards.filter((c) => c.status === 'active').length,
        previous: activeCards.filter(
          (c) => c.status === 'active' && new Date(c.created_at).getTime() < currMs
        ).length,
        sparkline: sparkActiveCards,
      },
      scans: {
        current: scansCurr,
        previous: scansPrev,
        all_time: allTimeScansCount ?? scansCurr,
        sparkline: sparkScans,
      },
      new_cards_week: {
        current: activeCards.filter((c) => new Date(c.created_at).getTime() >= weekMs).length,
        previous: activeCards.filter((c) => {
          const t = new Date(c.created_at).getTime();
          return t >= prevWeekMs && t < weekMs;
        }).length,
        sparkline: sparkNewWeek,
      },
      free_profiles: {
        current: activeCards.filter((c) => Boolean(c.is_free_profile)).length,
        previous: activeCards.filter(
          (c) => Boolean(c.is_free_profile) && new Date(c.created_at).getTime() < currMs
        ).length,
        sparkline: sparkFree,
      },
      orders: {
        current: orderRows.length,
        previous: Math.max(orderRows.length - ordersCurr, 0),
        period_current: ordersCurr,
        period_previous: ordersPrev,
        sparkline: sparkOrders,
      },
    },
    timeseries: Array.from(tsMap.entries()).map(([date, val]) => ({ date, ...val })),
    status_breakdown: {
      assigned: activeCards.filter((c) => c.status === 'active').length,
      unassigned: activeCards.filter((c) => c.status === 'unclaimed').length,
      lost: activeCards.filter((c) => c.status === 'lost').length,
      suspended: activeCards.filter((c) => c.status === 'suspended').length,
      deleted: deletedCards.length,
      total_all: cardRows.length,
    },
    product_breakdown: (['business', 'review', 'loyalty'] as CardProduct[]).map((product) => ({
      product,
      count: productCounts.get(product) || 0,
    })),
    top_cards: topCards,
    by_batch: Array.from(batchCounts.entries())
      .map(([batch_name, v]) => ({ batch_name, count: v.count, active_count: v.active_count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    top_cities: Array.from(cityCounts.values()).sort((a, b) => b.count - a.count).slice(0, 20),
    activity_feed: activityItems.slice(0, 15),
  };

  return normalizeAnalyticsPayload(rawPayload, days, 'fallback');
}

async function loadAnalyticsFromDbUncached(
  days: AnalyticsRangeDays
): Promise<{ data: AdminCommandCenterAnalytics; rpcReady: boolean }> {
  const { data: rpcRaw, error: rpcErr } = await supabaseAdmin.rpc(
    'get_admin_command_center_analytics',
    { p_days: days }
  );

  if (!rpcErr && rpcRaw) {
    return {
      data: normalizeAnalyticsPayload(rpcRaw, days, 'rpc'),
      rpcReady: true,
    };
  }

  if (rpcErr && !isMissingSchemaError(rpcErr)) {
    console.warn('get_admin_command_center_analytics RPC warning:', rpcErr.message);
  }

  const fallback = await computeAnalyticsFallbackUncached(days);
  return {
    data: fallback,
    rpcReady: false,
  };
}

const getAnalyticsNextCached = unstable_cache(
  async (days: AnalyticsRangeDays) => loadAnalyticsFromDbUncached(days),
  ['kuwi-admin-command-center-analytics'],
  { revalidate: 60, tags: [ANALYTICS_CACHE_TAG] }
);

async function readAdminAnalyticsCached(
  days: AnalyticsRangeDays,
  bypassCache = false
): Promise<{ data: AdminCommandCenterAnalytics; rpcReady: boolean }> {
  const nowMs = Date.now();
  if (!bypassCache) {
    const mem = analyticsMemCache.get(days);
    if (mem && mem.expiresAt > nowMs) {
      return { data: mem.data, rpcReady: mem.rpcReady };
    }
  }

  const fresh = bypassCache
    ? await loadAnalyticsFromDbUncached(days)
    : await getAnalyticsNextCached(days);

  analyticsMemCache.set(days, {
    data: fresh.data,
    rpcReady: fresh.rpcReady,
    expiresAt: nowMs + ANALYTICS_CACHE_TTL_MS,
  });

  return fresh;
}

export async function getAdminCommandCenterAnalyticsAction(
  rawDays: number = 30,
  options?: { bypassCache?: boolean }
): Promise<{
  success: boolean;
  data?: AdminCommandCenterAnalytics;
  rpcReady?: boolean;
  error?: string;
}> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const days = parseAnalyticsRangeDays(rawDays);
    const result = await readAdminAnalyticsCached(days, Boolean(options?.bypassCache));
    return { success: true, data: result.data, rpcReady: result.rpcReady };
  } catch (err) {
    console.error('getAdminCommandCenterAnalyticsAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تحميل تحليلات مركز القيادة.') };
  }
}

async function enrichPageOwnerEmails(items: AdminCardSummary[]): Promise<AdminCardSummary[]> {
  const uniqueOwnerIds = Array.from(
    new Set(items.map((c) => c.owner_id).filter((id): id is string => Boolean(id)))
  );
  if (uniqueOwnerIds.length === 0) return items;

  const emailById = new Map<string, string>();
  try {
    const { data: usersData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    for (const u of usersData?.users || []) {
      if (u.id && u.email) emailById.set(u.id, u.email);
    }
  } catch (err) {
    console.error('enrichPageOwnerEmails fallback:', err);
  }

  return items.map((c) => ({
    ...c,
    owner_email: c.owner_id ? emailById.get(c.owner_id) || null : null,
  }));
}

async function fetchAdminCardsPageInternal(
  rawParams?: Partial<AdminCardsQueryState>
): Promise<{ pageResult: AdminCardsPageResult; rpcReady: boolean }> {
  const query: AdminCardsQueryState = {
    ...DEFAULT_ADMIN_CARDS_QUERY,
    ...(rawParams || {}),
  };
  const safePage = Math.max(1, Number(query.page) || 1);
  const safePageSize: 25 | 50 | 100 =
    query.pageSize === 50 || query.pageSize === 100 ? query.pageSize : 25;

  const { data: rpcRaw, error: rpcErr } = await supabaseAdmin.rpc('get_admin_cards_page', {
    p_view: query.view,
    p_q: query.q,
    p_status: query.status,
    p_product: query.product,
    p_batch: query.batch,
    p_free_only: Boolean(query.freeOnly),
    p_sort: query.sort,
    p_dir: query.dir,
    p_page: safePage,
    p_page_size: safePageSize,
  });

  if (!rpcErr && rpcRaw && typeof rpcRaw === 'object') {
    const r = rpcRaw as Record<string, unknown>;
    const rawItems = Array.isArray(r.items) ? (r.items as AdminCardSummary[]) : [];
    const totalCount = Math.max(0, Number(r.total_count) || 0);
    const activeTotalCount = Math.max(0, Number(r.active_total_count) || 0);
    const trashedTotalCount = Math.max(0, Number(r.trashed_total_count) || 0);
    const batches = Array.isArray(r.batches)
      ? r.batches.filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
      : [];
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
    const clampedPage = Math.min(safePage, totalPages);
    const enriched = await enrichPageOwnerEmails(rawItems);

    return {
      rpcReady: true,
      pageResult: {
        items: enriched,
        totalCount,
        activeTotalCount,
        trashedTotalCount,
        page: clampedPage,
        pageSize: safePageSize,
        totalPages,
        batches,
      },
    };
  }

  const cardsRes = await supabaseAdmin
    .from('cards')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(5000);
  const allCards = (cardsRes.data || []) as Card[];
  const activePool = allCards.filter((c) => !c.deleted_at);
  const trashedPool = allCards.filter((c) => Boolean(c.deleted_at));
  const pool = query.view === 'trash' ? trashedPool : activePool;

  const bcRes = await supabaseAdmin.from('business_cards').select('*').limit(5000);
  const bcByCard = new Map<string, BusinessCard>();
  for (const bc of (bcRes.data || []) as BusinessCard[]) {
    bcByCard.set(bc.card_id, bc);
  }

  const prepared: AdminCardSummary[] = pool.map((c) => ({
    ...c,
    business_card: bcByCard.get(c.id) || null,
    scan_count: 0,
    leads_count: 0,
  }));

  const sorted = filterAndSortAdminCards(prepared, query);
  const paged = paginateItems(sorted, safePage, safePageSize);
  const pageIds = paged.items.map((c) => c.id);

  if (pageIds.length > 0) {
    const { data: pageScans } = await supabaseAdmin
      .from('scans')
      .select('card_id')
      .in('card_id', pageIds);
    const scanMap = new Map<string, number>();
    for (const s of (pageScans || []) as Array<{ card_id: string }>) {
      scanMap.set(s.card_id, (scanMap.get(s.card_id) || 0) + 1);
    }

    const bcIds = paged.items
      .map((c) => c.business_card?.id)
      .filter((id): id is string => Boolean(id));
    const leadMap = new Map<string, number>();
    if (bcIds.length > 0) {
      const { data: pageLeads } = await supabaseAdmin
        .from('card_leads')
        .select('business_card_id')
        .in('business_card_id', bcIds);
      for (const l of (pageLeads || []) as Array<{ business_card_id: string }>) {
        leadMap.set(l.business_card_id, (leadMap.get(l.business_card_id) || 0) + 1);
      }
    }

    for (const item of paged.items) {
      item.scan_count = scanMap.get(item.id) || 0;
      item.leads_count = item.business_card ? leadMap.get(item.business_card.id) || 0 : 0;
    }
  }

  const enriched = await enrichPageOwnerEmails(paged.items);
  const batches = Array.from(
    new Set(activePool.map((c) => c.batch_name).filter((b): b is string => Boolean(b)))
  ).sort();

  return {
    rpcReady: false,
    pageResult: {
      items: enriched,
      totalCount: paged.totalItems,
      activeTotalCount: activePool.length,
      trashedTotalCount: trashedPool.length,
      page: paged.page,
      pageSize: safePageSize,
      totalPages: paged.totalPages,
      batches,
    },
  };
}

export async function getAdminCardsPageAction(
  rawParams?: Partial<AdminCardsQueryState>
): Promise<{ success: boolean; data?: AdminCardsPageResult; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const { pageResult } = await fetchAdminCardsPageInternal(rawParams);
    return { success: true, data: pageResult };
  } catch (err) {
    console.error('getAdminCardsPageAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تحميل قائمة الكروت.') };
  }
}

function sanitizeCsvCell(raw: string): string {
  const val = raw.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportAdminCardsCsvAction(
  rawParams?: Partial<AdminCardsQueryState>
): Promise<{ success: boolean; csv?: string; count?: number; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const query: AdminCardsQueryState = {
      ...DEFAULT_ADMIN_CARDS_QUERY,
      ...(rawParams || {}),
      page: 1,
      pageSize: 100,
    };

    const { data: rpcRaw, error: rpcErr } = await supabaseAdmin.rpc('get_admin_cards_page', {
      p_view: query.view,
      p_q: query.q,
      p_status: query.status,
      p_product: query.product,
      p_batch: query.batch,
      p_free_only: Boolean(query.freeOnly),
      p_sort: query.sort,
      p_dir: query.dir,
      p_page: 1,
      p_page_size: 100,
    });

    let rows: AdminCardSummary[] = [];
    if (!rpcErr && rpcRaw && typeof rpcRaw === 'object') {
      const firstPage = ((rpcRaw as Record<string, unknown>).items || []) as AdminCardSummary[];
      rows = [...firstPage];
      const total = Math.min(5000, Number((rpcRaw as Record<string, unknown>).total_count) || 0);
      const pagesNeeded = Math.ceil(total / 100);
      for (let p = 2; p <= pagesNeeded; p++) {
        const nextRes = await supabaseAdmin.rpc('get_admin_cards_page', {
          p_view: query.view,
          p_q: query.q,
          p_status: query.status,
          p_product: query.product,
          p_batch: query.batch,
          p_free_only: Boolean(query.freeOnly),
          p_sort: query.sort,
          p_dir: query.dir,
          p_page: p,
          p_page_size: 100,
        });
        if (nextRes.data && typeof nextRes.data === 'object') {
          const nextItems = ((nextRes.data as Record<string, unknown>).items ||
            []) as AdminCardSummary[];
          rows.push(...nextItems);
        }
      }
    } else {
      const { data: cards } = await supabaseAdmin
        .from('cards')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5000);
      const { data: bcs } = await supabaseAdmin.from('business_cards').select('*').limit(5000);
      const bcMap = new Map((bcs || []).map((b) => [b.card_id, b as BusinessCard]));
      const pool = ((cards || []) as Card[])
        .filter((c) => (query.view === 'trash' ? Boolean(c.deleted_at) : !c.deleted_at))
        .map((c) => ({ ...c, business_card: bcMap.get(c.id) || null }));
      rows = filterAndSortAdminCards(pool, query);
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL || 'https://cards-platform.abdallahelzamly2030.workers.dev';
    const headers = ['Code', 'Product', 'Status', 'OwnerOrLabel', 'Batch', 'PublicLink', 'CreatedAt'];
    const csvLines = [
      headers.join(','),
      ...rows.map((c) =>
        [
          c.code,
          c.product,
          c.status,
          c.business_card?.full_name || c.target_url || '',
          c.batch_name || '',
          `${origin}/q/${c.code}`,
          c.created_at,
        ]
          .map((cell) => sanitizeCsvCell(String(cell)))
          .join(',')
      ),
    ];

    return {
      success: true,
      csv: `\uFEFF${csvLines.join('\n')}`,
      count: rows.length,
    };
  } catch (err) {
    console.error('exportAdminCardsCsvAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تصدير ملف CSV.') };
  }
}

export async function softDeleteCardsAction(
  cardIds: string[],
  reason?: string
): Promise<{
  success: boolean;
  error?: string;
  deletedCount?: number;
  deletedIds?: string[];
  codes?: string[];
}> {
  const adminUser = await getAdminUser();
  if (!adminUser || !adminUser.email) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const cleanIds = normalizeCardIds(cardIds);
  if (cleanIds.length === 0) {
    return { success: false, error: 'لم يتم تحديد كروت صالحة للحذف.' };
  }

  try {
    const { data: targetRows, error: lookupErr } = await supabaseAdmin
      .from('cards')
      .select('*')
      .in('id', cleanIds);

    if (lookupErr) throw lookupErr;

    const activeTargets = ((targetRows || []) as Card[]).filter((c) => !c.deleted_at);
    if (activeTargets.length === 0) {
      return { success: false, error: 'الكروت المحددة غير موجودة أو محذوفة بالفعل.' };
    }

    const activeIds = activeTargets.map((c) => c.id);
    const codes = activeTargets.map((c) => c.code);
    const nowIso = new Date().toISOString();

    const { error: updateErr } = await supabaseAdmin
      .from('cards')
      .update({
        deleted_at: nowIso,
        deleted_by: adminUser.id,
      })
      .in('id', activeIds);

    if (updateErr) {
      if (isMissingSchemaError(updateErr)) {
        return {
          success: false,
          error:
            'قاعدة البيانات تحتاج تشغيل ملف الهجرة supabase/migrations/20261202_admin_soft_delete_and_audit.sql لتفعيل سلة المحذوفات وسجل التدقيق.',
        };
      }
      throw updateErr;
    }

    const { data: bcRows } = await supabaseAdmin
      .from('business_cards')
      .select('slug')
      .in('card_id', activeIds);

    await writeAdminAuditLog({
      actorId: adminUser.id,
      actorEmail: adminUser.email,
      action: activeIds.length > 1 ? 'card.bulk_soft_delete' : 'card.soft_delete',
      targetIds: activeIds,
      metadata: {
        codes,
        reason: (reason || '').trim().slice(0, 200) || null,
        had_owners: activeTargets.filter((c) => Boolean(c.owner_id)).length,
      },
    });

    revalidateAdminDashboardRoutes();
    revalidatePath('/dashboard');
    for (const code of codes) {
      revalidatePath(`/q/${code}`);
    }
    for (const bc of (bcRows || []) as Array<{ slug: string }>) {
      if (bc.slug) revalidatePath(`/c/${bc.slug}`);
    }

    return {
      success: true,
      deletedCount: activeIds.length,
      deletedIds: activeIds,
      codes,
    };
  } catch (err: unknown) {
    console.error('softDeleteCardsAction error:', err);
    if (isMissingSchemaError(err)) {
      return {
        success: false,
        error:
          'قاعدة البيانات تحتاج تشغيل ملف الهجرة supabase/migrations/20261202_admin_soft_delete_and_audit.sql أولاً.',
      };
    }
    return { success: false, error: getErrMsg(err, 'تعذر نقل الكروت إلى سلة المحذوفات.') };
  }
}

export async function restoreCardsAction(
  cardIds: string[]
): Promise<{ success: boolean; error?: string; restoredCount?: number }> {
  const adminUser = await getAdminUser();
  if (!adminUser || !adminUser.email) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const cleanIds = normalizeCardIds(cardIds);
  if (cleanIds.length === 0) {
    return { success: false, error: 'لم يتم تحديد كروت صالحة للاستعادة.' };
  }

  try {
    const { data: targetRows, error: lookupErr } = await supabaseAdmin
      .from('cards')
      .select('*')
      .in('id', cleanIds);

    if (lookupErr) throw lookupErr;

    const trashedTargets = ((targetRows || []) as Card[]).filter((c) => Boolean(c.deleted_at));
    if (trashedTargets.length === 0) {
      return { success: false, error: 'لا توجد كروت محذوفة ضمن التحديد للاستعادة.' };
    }

    const restoreIds = trashedTargets.map((c) => c.id);
    const codes = trashedTargets.map((c) => c.code);

    const { error: restoreErr } = await supabaseAdmin
      .from('cards')
      .update({
        deleted_at: null,
        deleted_by: null,
      })
      .in('id', restoreIds);

    if (restoreErr) {
      if (isMissingSchemaError(restoreErr)) {
        return {
          success: false,
          error:
            'قاعدة البيانات تحتاج تشغيل ملف الهجرة supabase/migrations/20261202_admin_soft_delete_and_audit.sql.',
        };
      }
      throw restoreErr;
    }

    const { data: bcRows } = await supabaseAdmin
      .from('business_cards')
      .select('slug')
      .in('card_id', restoreIds);

    await writeAdminAuditLog({
      actorId: adminUser.id,
      actorEmail: adminUser.email,
      action: restoreIds.length > 1 ? 'card.bulk_restore' : 'card.restore',
      targetIds: restoreIds,
      metadata: { codes },
    });

    revalidateAdminDashboardRoutes();
    revalidatePath('/dashboard');
    for (const code of codes) {
      revalidatePath(`/q/${code}`);
    }
    for (const bc of (bcRows || []) as Array<{ slug: string }>) {
      if (bc.slug) revalidatePath(`/c/${bc.slug}`);
    }

    return { success: true, restoredCount: restoreIds.length };
  } catch (err: unknown) {
    console.error('restoreCardsAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر استعادة الكروت.') };
  }
}

export async function permanentlyDeleteCardsAction(
  cardIds: string[]
): Promise<{ success: boolean; error?: string; purgedCount?: number }> {
  const adminUser = await getAdminUser();
  if (!adminUser || !adminUser.email) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  const cleanIds = normalizeCardIds(cardIds);
  if (cleanIds.length === 0) {
    return { success: false, error: 'لم يتم تحديد كروت صالحة للحذف النهائي.' };
  }

  try {
    const { data: trashedRows, error: lookupErr } = await supabaseAdmin
      .from('cards')
      .select('*')
      .in('id', cleanIds)
      .not('deleted_at', 'is', null);

    if (lookupErr) {
      if (isMissingSchemaError(lookupErr)) {
        return {
          success: false,
          error:
            'قاعدة البيانات تحتاج تشغيل ملف الهجرة supabase/migrations/20261202_admin_soft_delete_and_audit.sql.',
        };
      }
      throw lookupErr;
    }

    const purgeTargets = (trashedRows || []) as Card[];
    if (purgeTargets.length === 0) {
      return {
        success: false,
        error: 'الحذف النهائي مسموح فقط للكروت الموجودة في سلة المحذوفات.',
      };
    }

    const purgeIds = purgeTargets.map((c) => c.id);
    const codes = purgeTargets.map((c) => c.code);

    const { data: bcRows } = await supabaseAdmin
      .from('business_cards')
      .select('slug')
      .in('card_id', purgeIds);

    await writeAdminAuditLog({
      actorId: adminUser.id,
      actorEmail: adminUser.email,
      action: purgeIds.length > 1 ? 'card.bulk_permanent_delete' : 'card.permanent_delete',
      targetIds: purgeIds,
      metadata: {
        codes,
        products: purgeTargets.map((c) => c.product),
        had_owners: purgeTargets.filter((c) => Boolean(c.owner_id)).length,
      },
    });

    const { error: deleteErr } = await supabaseAdmin
      .from('cards')
      .delete()
      .in('id', purgeIds)
      .not('deleted_at', 'is', null);

    if (deleteErr) throw deleteErr;

    revalidateAdminDashboardRoutes();
    revalidatePath('/dashboard');
    for (const code of codes) {
      revalidatePath(`/q/${code}`);
    }
    for (const bc of (bcRows || []) as Array<{ slug: string }>) {
      if (bc.slug) revalidatePath(`/c/${bc.slug}`);
    }

    return { success: true, purgedCount: purgeIds.length };
  } catch (err: unknown) {
    console.error('permanentlyDeleteCardsAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر الحذف النهائي للكروت.') };
  }
}

export interface AdminGeoCityStat {
  location: string;
  count: number;
}

export interface AdminDailyScanStat {
  date: string;
  count: number;
}

export interface AdminClientReviewItem {
  cardId: string;
  cardCode: string;
  ownerEmail: string | null;
  placeName: string;
  placeId: string | null;
  totalScans: number;
  scansLast14d: number;
  topCity: string | null;
  bundle: CardReviewsBundle;
}

export interface AdminClientChallengeItem {
  cardId: string;
  cardCode: string;
  ownerEmail: string | null;
  placeName: string;
  bundle: CardChallengeBundle;
}

export async function getAdminDashboardData(
  initialQuery?: Partial<AdminCardsQueryState>
): Promise<{
  isAdmin: boolean;
  adminEmail: string;
  initialCardsPage: AdminCardsPageResult;
  initialAnalytics: AdminCommandCenterAnalytics;
  cards: AdminCardSummary[];
  batches: string[];
  companies: Company[];
  companyCardCounts: Record<string, number>;
  loyaltyPrograms: AdminLoyaltyProgramSummary[];
  auditLogs: AdminAuditLogEntry[];
  schemaReady: AdminSchemaReadiness;
  cardOrderRequests: AdminCardOrderRequestSummary[];
  targetChanges: CardTargetChange[];
  faultReports: CardFaultReport[];
  scanCities: AdminGeoCityStat[];
  dailyScans: AdminDailyScanStat[];
  clientReviews: AdminClientReviewItem[];
  clientChallenges: AdminClientChallengeItem[];
  permissionMatrix: AdminPermissionMatrixBundle;
  stats: AdminPlatformStats;
  loadErrors: string[];
}> {
  const days = parseAnalyticsRangeDays(initialQuery?.days ?? 30);
  const emptyPage: AdminCardsPageResult = {
    items: [],
    totalCount: 0,
    activeTotalCount: 0,
    trashedTotalCount: 0,
    page: 1,
    pageSize: 25,
    totalPages: 1,
    batches: [],
  };
  const defaultSchema: AdminSchemaReadiness = {
    softDelete: false,
    auditLog: false,
    analyticsRpc: false,
  };
  const emptyPermissionMatrix: AdminPermissionMatrixBundle = {
    migrationPending: false,
    templates: [],
    assignments: [],
    overrides: [],
    accounts: [],
    companies: [],
    cards: [],
  };
  const emptyStats: AdminPlatformStats = {
    totalLoyaltyPrograms: 0,
    activeLoyaltyPrograms: 0,
    totalLoyaltyMembers: 0,
    totalLoyaltyVisits: 0,
    todayLoyaltyVisits: 0,
    totalLoyaltyRedemptions: 0,
    totalCompanies: 0,
    totalFleetCards: 0,
    totalIndividualCards: 0,
    totalReviewCards: 0,
    totalLoyaltyCards: 0,
    totalCards: 0,
    totalScans: 0,
    totalLeads: 0,
    freeProfilesCreated: 0,
    cardOrderRequests: 0,
    convertedFreeProfiles: 0,
    freeToCardConversionRate: 0,
    cardOrdersTableReady: true,
    openFaultReports: 0,
    totalTargetChanges: 0,
  };

  const adminUser = await getAdminUser();
  if (!adminUser) {
    return {
      isAdmin: false,
      adminEmail: '',
      initialCardsPage: emptyPage,
      initialAnalytics: buildEmptyAnalytics(days),
      cards: [],
      batches: [],
      companies: [],
      companyCardCounts: {},
      loyaltyPrograms: [],
      auditLogs: [],
      schemaReady: defaultSchema,
      cardOrderRequests: [],
      targetChanges: [],
      faultReports: [],
      scanCities: [],
      dailyScans: [],
      clientReviews: [],
      clientChallenges: [],
      permissionMatrix: emptyPermissionMatrix,
      stats: emptyStats,
      loadErrors: [],
    };
  }

  const loadErrors: string[] = [];

  try {
    const mergedQuery: AdminCardsQueryState = {
      ...DEFAULT_ADMIN_CARDS_QUERY,
      ...(initialQuery || {}),
      days,
    };

    const [
      analyticsResult,
      pageWrap,
      softDeleteProbe,
      auditLogsRes,
      { data: cards, error: cardsErr },
      { data: businessCards, error: bcErr },
      { data: companies, error: companiesErr },
      scansAttempt,
      { data: cardLeads, error: leadsErr },
      { data: rawPrograms, error: progErr },
      { data: loyaltyMembers, error: membersErr },
      { data: loyaltyVisits, error: visitsErr },
      { data: loyaltyVouchers, error: vouchersErr },
    ] = await Promise.all([
      readAdminAnalyticsCached(days),
      fetchAdminCardsPageInternal(mergedQuery),
      supabaseAdmin.from('cards').select('deleted_at').limit(1),
      supabaseAdmin
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30),
      supabaseAdmin.from('cards').select('*').order('created_at', { ascending: false }).limit(500),
      supabaseAdmin.from('business_cards').select('*'),
      supabaseAdmin.from('companies').select('*').order('created_at', { ascending: false }),
      supabaseAdmin.from('scans').select('card_id, scanned_at, city, region, country'),
      supabaseAdmin.from('card_leads').select('business_card_id'),
      supabaseAdmin
        .from('loyalty_programs')
        .select(
          'id, owner_id, slug, business_name, primary_color, stamps_required, min_bill_egp, reward_title, reward_terms, cooldown_hours, daily_pin_display, pin_rotated_at, is_active, created_at'
        )
        .order('created_at', { ascending: false }),
      supabaseAdmin.from('loyalty_members').select('program_id'),
      supabaseAdmin.from('loyalty_visits').select('program_id, created_at'),
      supabaseAdmin.from('loyalty_vouchers').select('program_id, status'),
    ]);

    const schemaReady: AdminSchemaReadiness = {
      softDelete: !softDeleteProbe.error,
      auditLog: !auditLogsRes.error,
      analyticsRpc: analyticsResult.rpcReady,
    };
    const auditLogs = schemaReady.auditLog
      ? ((auditLogsRes.data || []) as AdminAuditLogEntry[])
      : [];

    let scans: Array<{
      card_id: string;
      scanned_at?: string;
      city?: string | null;
      region?: string | null;
      country?: string | null;
    }> = (scansAttempt.data || []) as Array<{
      card_id: string;
      scanned_at?: string;
      city?: string | null;
      region?: string | null;
      country?: string | null;
    }>;
    let scansErr = scansAttempt.error;

    if (
      scansErr &&
      (scansErr.code === '42703' ||
        scansErr.code === 'PGRST204' ||
        scansErr.message?.includes('region'))
    ) {
      const scansFallback = await supabaseAdmin
        .from('scans')
        .select('card_id, scanned_at, city, country');
      scans = (scansFallback.data || []) as typeof scans;
      scansErr = scansFallback.error;
    }

    const queryErrs: Array<[string, { code?: string; message?: string } | null]> = [
      ['cards', cardsErr],
      ['business_cards', bcErr],
      ['companies', companiesErr],
      ['scans', scansErr],
      ['card_leads', leadsErr],
      ['loyalty_programs', progErr],
      ['loyalty_members', membersErr],
      ['loyalty_visits', visitsErr],
      ['loyalty_vouchers', vouchersErr],
    ];
    for (const [table, qErr] of queryErrs) {
      if (qErr) {
        const msg = `${table}:${qErr.code || 'DB_ERROR'}`;
        loadErrors.push(msg);
        console.error(`getAdminDashboardData ${table} error:`, qErr);
      }
    }

    // Fetch full lightweight card set for exact Phase 0 free-profile count (safe if >500 cards or column unmigrated)
    let allFreeCountCards: Array<{ id: string; batch_name: string | null; is_free_profile?: boolean | null }> = [];
    const cardsCountAttempt = await supabaseAdmin
      .from('cards')
      .select('id, batch_name, is_free_profile');
    if (
      cardsCountAttempt.error &&
      (cardsCountAttempt.error.code === '42703' ||
        cardsCountAttempt.error.code === 'PGRST204' ||
        cardsCountAttempt.error.message?.includes('is_free_profile'))
    ) {
      const cardsCountFallback = await supabaseAdmin.from('cards').select('id, batch_name');
      allFreeCountCards = (cardsCountFallback.data || []) as Array<{
        id: string;
        batch_name: string | null;
      }>;
    } else {
      allFreeCountCards = (cardsCountAttempt.data || []) as Array<{
        id: string;
        batch_name: string | null;
        is_free_profile?: boolean | null;
      }>;
    }

    // Fetch card_order_requests safely (graceful fallback if migration pending)
    let cardOrderRequestsList: AdminCardOrderRequestSummary[] = [];
    let cardOrdersTableReady = true;
    try {
      const { data: orderRows, error: orderErr } = await supabaseAdmin
        .from('card_order_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (orderErr) {
        if (
          orderErr.code === '42P01' ||
          orderErr.code === 'PGRST205' ||
          orderErr.message?.includes('card_order_requests')
        ) {
          cardOrdersTableReady = false;
        } else {
          console.error('getAdminDashboardData card_order_requests error:', orderErr);
        }
      } else if (orderRows) {
        cardOrderRequestsList = orderRows as AdminCardOrderRequestSummary[];
      }
    } catch {
      cardOrdersTableReady = false;
    }

    const emailByUserId = new Map<string, string>();
    try {
      const { data: usersData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
      for (const u of usersData?.users || []) {
        if (u.id && u.email) {
          emailByUserId.set(u.id, u.email);
        }
      }
    } catch (usersErr) {
      console.error('getAdminDashboardData listUsers fallback:', usersErr);
    }

    const bcByCardId = new Map<string, BusinessCard>();
    for (const bc of businessCards || []) {
      bcByCardId.set(bc.card_id, bc as BusinessCard);
    }

    const scanCounts = new Map<string, number>();
    for (const s of scans || []) {
      scanCounts.set(s.card_id, (scanCounts.get(s.card_id) || 0) + 1);
    }

    const leadCountsByBcId = new Map<string, number>();
    for (const l of cardLeads || []) {
      leadCountsByBcId.set(l.business_card_id, (leadCountsByBcId.get(l.business_card_id) || 0) + 1);
    }

    const typedCards = (cards || []) as Card[];
    const enrichedCards: AdminCardSummary[] = typedCards.map((c) => {
      const bc = bcByCardId.get(c.id) || null;
      return {
        ...c,
        business_card: bc,
        scan_count: scanCounts.get(c.id) || 0,
        leads_count: bc ? leadCountsByBcId.get(bc.id) || 0 : 0,
        owner_email: c.owner_id ? emailByUserId.get(c.owner_id) || null : null,
      };
    });

    const batches = Array.from(
      new Set(typedCards.map((c) => c.batch_name).filter(Boolean))
    ) as string[];

    const typedCompanies = (companies || []) as Company[];
    const companyBatchSet = new Set(
      typedCompanies.map((c) => c.batch_name).filter(Boolean) as string[]
    );

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTodayMs = startOfToday.getTime();

    const membersByProg = new Map<string, number>();
    for (const m of loyaltyMembers || []) {
      membersByProg.set(m.program_id, (membersByProg.get(m.program_id) || 0) + 1);
    }

    const visitsByProg = new Map<string, number>();
    const todayVisitsByProg = new Map<string, number>();
    let totalTodayVisits = 0;
    for (const v of loyaltyVisits || []) {
      visitsByProg.set(v.program_id, (visitsByProg.get(v.program_id) || 0) + 1);
      if (new Date(v.created_at).getTime() >= startOfTodayMs) {
        todayVisitsByProg.set(v.program_id, (todayVisitsByProg.get(v.program_id) || 0) + 1);
        totalTodayVisits++;
      }
    }

    const redeemedByProg = new Map<string, number>();
    const activeVouchersByProg = new Map<string, number>();
    let totalRedeemed = 0;
    for (const v of loyaltyVouchers || []) {
      if (v.status === 'redeemed') {
        redeemedByProg.set(v.program_id, (redeemedByProg.get(v.program_id) || 0) + 1);
        totalRedeemed++;
      } else if (v.status === 'active') {
        activeVouchersByProg.set(v.program_id, (activeVouchersByProg.get(v.program_id) || 0) + 1);
      }
    }

    type SafeProgramRow = Omit<AdminLoyaltyProgramSummary,
      | 'owner_email'
      | 'members_count'
      | 'visits_count'
      | 'today_visits_count'
      | 'redeemed_vouchers_count'
      | 'active_vouchers_count'
      | 'linked_cards_count'
    >;

    const loyaltyPrograms: AdminLoyaltyProgramSummary[] = ((rawPrograms || []) as SafeProgramRow[]).map(
      (p) => {
        const expectedBatch = `LOYALTY-${p.slug.toUpperCase().slice(0, 20)}`;
        const linkedCardsCount = typedCards.filter(
          (c) =>
            c.product === 'loyalty' &&
            (c.target_url === `/l/${p.slug}` || c.batch_name === expectedBatch)
        ).length;

        return {
          ...p,
          owner_email: emailByUserId.get(p.owner_id) || null,
          members_count: membersByProg.get(p.id) || 0,
          visits_count: visitsByProg.get(p.id) || 0,
          today_visits_count: todayVisitsByProg.get(p.id) || 0,
          redeemed_vouchers_count: redeemedByProg.get(p.id) || 0,
          active_vouchers_count: activeVouchersByProg.get(p.id) || 0,
          linked_cards_count: linkedCardsCount,
        };
      }
    );

    const companyCardCounts: Record<string, number> = {};
    let totalFleetCards = 0;
    let totalIndividualCards = 0;
    let totalReviewCards = 0;
    let totalLoyaltyCards = 0;

    for (const c of typedCards) {
      if (c.batch_name) {
        companyCardCounts[c.batch_name] = (companyCardCounts[c.batch_name] || 0) + 1;
      }
      if (c.product === 'loyalty') {
        totalLoyaltyCards++;
      } else if (c.product === 'review') {
        totalReviewCards++;
      } else if (
        (c.batch_name && companyBatchSet.has(c.batch_name)) ||
        (c.batch_name && (c.batch_name.startsWith('CORP-') || c.batch_name.startsWith('ORG-')))
      ) {
        totalFleetCards++;
      } else {
        totalIndividualCards++;
      }
    }

    const freeConversion = computeFreeProfileConversionMetrics({
      cards: allFreeCountCards.map((c) => ({
        id: c.id,
        batch_name: c.batch_name,
        is_free_profile: c.is_free_profile,
        socialLinks: parseSocialLinks(bcByCardId.get(c.id)?.social_links),
      })),
      orderRequests: cardOrderRequestsList,
    });

    const cardCodeById = new Map<string, string>();
    for (const c of typedCards) {
      cardCodeById.set(c.id, c.code);
    }

    // Best-effort Phase A target changes & fault reports
    let targetChangesList: CardTargetChange[] = [];
    let faultReportsList: CardFaultReport[] = [];
    try {
      const [changesRes, faultsRes] = await Promise.all([
        supabaseAdmin
          .from('card_target_changes')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(150),
        supabaseAdmin
          .from('card_fault_reports')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(150),
      ]);
      if (!changesRes.error && changesRes.data) {
        targetChangesList = (changesRes.data as CardTargetChange[]).map((ch) => ({
          ...ch,
          card_code: cardCodeById.get(ch.card_id) || undefined,
        }));
      }
      if (!faultsRes.error && faultsRes.data) {
        faultReportsList = (faultsRes.data as CardFaultReport[]).map((fr) => ({
          ...fr,
          card_code: cardCodeById.get(fr.card_id) || undefined,
        }));
      }
    } catch {
      // tables pending migration
    }

    // Aggregate platform-wide geo locations & 14-day daily scan series
    const geoMap = new Map<string, number>();
    const dayMap = new Map<string, number>();
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86_400_000);
      dayMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const s of scans || []) {
      const day = s.scanned_at ? s.scanned_at.slice(0, 10) : null;
      if (day && dayMap.has(day)) {
        dayMap.set(day, (dayMap.get(day) || 0) + 1);
      }
      const area = [s.city?.trim(), s.region && s.region.trim() !== s.city?.trim() ? s.region.trim() : '']
        .filter(Boolean)
        .join('، ');
      const loc = area
        ? s.country
          ? `${area} (${s.country})`
          : area
        : s.country?.trim() || '';
      if (loc) {
        geoMap.set(loc, (geoMap.get(loc) || 0) + 1);
      }
    }
    const scanCities: AdminGeoCityStat[] = Array.from(geoMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([location, count]) => ({ location, count }));
    const dailyScans: AdminDailyScanStat[] = Array.from(dayMap.entries()).map(([date, count]) => ({
      date,
      count,
    }));

    // Best-effort Phase B client reviews (baseline + cached Google Places snapshots)
    const baselineByCard = new Map<string, CardReviewBaseline>();
    const cacheByCard = new Map<string, CardPlaceReviewsCache>();
    let phaseBMigrationPending = false;
    try {
      const [baseRes, cacheRes] = await Promise.all([
        supabaseAdmin.from('card_review_baselines').select('*'),
        supabaseAdmin.from('card_place_reviews_cache').select('*'),
      ]);
      if (baseRes.error || cacheRes.error) {
        phaseBMigrationPending = true;
      } else {
        for (const b of (baseRes.data || []) as CardReviewBaseline[]) {
          baselineByCard.set(b.card_id, b);
        }
        for (const rc of (cacheRes.data || []) as CardPlaceReviewsCache[]) {
          cacheByCard.set(rc.card_id, rc);
        }
      }
    } catch {
      phaseBMigrationPending = true;
    }

    const scans14dByCard = new Map<string, number>();
    const topCityMapByCard = new Map<string, Map<string, number>>();
    const cutoff14dMs = Date.now() - 14 * 86_400_000;
    for (const s of scans || []) {
      if (s.scanned_at && new Date(s.scanned_at).getTime() >= cutoff14dMs) {
        scans14dByCard.set(s.card_id, (scans14dByCard.get(s.card_id) || 0) + 1);
      }
      const cName = s.city?.trim();
      if (cName) {
        const m = topCityMapByCard.get(s.card_id) || new Map<string, number>();
        m.set(cName, (m.get(cName) || 0) + 1);
        topCityMapByCard.set(s.card_id, m);
      }
    }

    const clientReviews: AdminClientReviewItem[] = [];
    for (const c of enrichedCards) {
      const socials = parseSocialLinks(c.business_card?.social_links);
      const placeId = c.google_place_id || socials.google_place_id || null;
      const base = baselineByCard.get(c.id) || null;
      const cache = cacheByCard.get(c.id) || null;
      if (c.product !== 'review' && !placeId && !base && !cache) continue;

      const cityMap = topCityMapByCard.get(c.id);
      const topCity = cityMap
        ? Array.from(cityMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null
        : null;

      const bundle = assembleCardReviewsBundle({
        placeId,
        placeName: c.google_place_name || c.business_card?.full_name || null,
        baseline: base,
        cache,
        fromCache: true,
        migrationPending: phaseBMigrationPending,
      });

      clientReviews.push({
        cardId: c.id,
        cardCode: c.code,
        ownerEmail: c.owner_email || null,
        placeName: bundle.placeName || c.business_card?.full_name || c.code,
        placeId: bundle.placeId,
        totalScans: c.scan_count || 0,
        scansLast14d: scans14dByCard.get(c.id) || 0,
        topCity,
        bundle,
      });
    }

    // Best-effort Phase C challenge enrollments & KPI progress
    const reviewBundleByCard = new Map<string, CardReviewsBundle>();
    for (const cr of clientReviews) {
      reviewBundleByCard.set(cr.cardId, cr.bundle);
    }

    const enrollmentByCard = new Map<string, ChallengeEnrollment>();
    const lessonsByCard = new Map<string, CourseLessonProgress[]>();
    const dailyLogsByCard = new Map<string, ChallengeDailyLog[]>();
    const weeklyPhotosByCard = new Map<string, ChallengeWeeklyPhotoLog[]>();
    const returnVideoByCard = new Map<string, ChallengeReturnVideo>();
    let phaseCMigrationPending = false;

    try {
      const [enRes, lesRes, dayRes, wkRes, vidRes] = await Promise.all([
        supabaseAdmin.from('challenge_enrollments').select('*'),
        supabaseAdmin.from('course_lesson_progress').select('*'),
        supabaseAdmin
          .from('challenge_daily_logs')
          .select('*')
          .order('log_date', { ascending: false })
          .limit(2000),
        supabaseAdmin.from('challenge_weekly_photo_logs').select('*'),
        supabaseAdmin.from('challenge_return_videos').select('*'),
      ]);
      if (
        isMissingPhaseCTable(enRes.error) ||
        isMissingPhaseCTable(lesRes.error) ||
        isMissingPhaseCTable(dayRes.error) ||
        isMissingPhaseCTable(wkRes.error) ||
        isMissingPhaseCTable(vidRes.error)
      ) {
        phaseCMigrationPending = true;
      } else {
        for (const en of (enRes.data || []) as ChallengeEnrollment[]) {
          enrollmentByCard.set(en.card_id, en);
        }
        for (const l of (lesRes.data || []) as CourseLessonProgress[]) {
          const arr = lessonsByCard.get(l.card_id) || [];
          arr.push(l);
          lessonsByCard.set(l.card_id, arr);
        }
        for (const d of (dayRes.data || []) as ChallengeDailyLog[]) {
          const arr = dailyLogsByCard.get(d.card_id) || [];
          arr.push(d);
          dailyLogsByCard.set(d.card_id, arr);
        }
        for (const w of (wkRes.data || []) as ChallengeWeeklyPhotoLog[]) {
          const arr = weeklyPhotosByCard.get(w.card_id) || [];
          arr.push(w);
          weeklyPhotosByCard.set(w.card_id, arr);
        }
        for (const v of (vidRes.data || []) as ChallengeReturnVideo[]) {
          returnVideoByCard.set(v.card_id, v);
        }
      }
    } catch {
      phaseCMigrationPending = true;
    }

    const clientChallenges: AdminClientChallengeItem[] = [];
    for (const c of enrichedCards) {
      const hasReview = c.product === 'review' || reviewBundleByCard.has(c.id);
      const hasEnrollment = enrollmentByCard.has(c.id);
      if (!hasReview && !hasEnrollment) continue;

      const chBundle = buildCardChallengeBundle({
        cardCreatedAt: c.created_at,
        enrollment: enrollmentByCard.get(c.id) || null,
        lessonsWatched: lessonsByCard.get(c.id) || [],
        dailyLogs: dailyLogsByCard.get(c.id) || [],
        weeklyPhotoLogs: weeklyPhotosByCard.get(c.id) || [],
        returnVideo: returnVideoByCard.get(c.id) || null,
        reviewsBundle: reviewBundleByCard.get(c.id) || null,
        migrationPending: phaseCMigrationPending,
      });

      clientChallenges.push({
        cardId: c.id,
        cardCode: c.code,
        ownerEmail: c.owner_email || null,
        placeName: c.google_place_name || c.business_card?.full_name || c.code,
        bundle: chBundle,
      });
    }

    const permissionMatrix = await loadAdminPermissionMatrixBundle();

    const stats: AdminPlatformStats = {
      totalLoyaltyPrograms: loyaltyPrograms.length,
      activeLoyaltyPrograms: loyaltyPrograms.filter((p) => p.is_active).length,
      totalLoyaltyMembers: (loyaltyMembers || []).length,
      totalLoyaltyVisits: (loyaltyVisits || []).length,
      todayLoyaltyVisits: totalTodayVisits,
      totalLoyaltyRedemptions: totalRedeemed,
      totalCompanies: typedCompanies.length,
      totalFleetCards,
      totalIndividualCards,
      totalReviewCards,
      totalLoyaltyCards,
      totalCards: typedCards.length,
      totalScans: (scans || []).length,
      totalLeads: (cardLeads || []).length,
      freeProfilesCreated: freeConversion.freeProfilesCreated,
      cardOrderRequests: freeConversion.cardOrderRequests,
      convertedFreeProfiles: freeConversion.convertedFreeProfiles,
      freeToCardConversionRate: freeConversion.conversionRate,
      cardOrdersTableReady,
      openFaultReports: faultReportsList.filter(
        (r) => r.status === 'open' || r.status === 'reviewing'
      ).length,
      totalTargetChanges: targetChangesList.length,
    };

    return {
      isAdmin: true,
      adminEmail: adminUser.email || '',
      initialCardsPage: pageWrap.pageResult,
      initialAnalytics: analyticsResult.data,
      cards: enrichedCards,
      batches: pageWrap.pageResult.batches.length > 0 ? pageWrap.pageResult.batches : batches,
      companies: typedCompanies,
      companyCardCounts,
      loyaltyPrograms,
      auditLogs,
      schemaReady,
      cardOrderRequests: cardOrderRequestsList,
      targetChanges: targetChangesList,
      faultReports: faultReportsList,
      scanCities,
      dailyScans,
      clientReviews,
      clientChallenges,
      permissionMatrix,
      stats,
      loadErrors,
    };
  } catch (err) {
    console.error('getAdminDashboardData error:', err);
    const errCode = err instanceof Error ? err.message : 'ADMIN_LOAD_EXCEPTION';
    return {
      isAdmin: true,
      adminEmail: adminUser.email || '',
      initialCardsPage: emptyPage,
      initialAnalytics: buildEmptyAnalytics(days),
      cards: [],
      batches: [],
      companies: [],
      companyCardCounts: {},
      loyaltyPrograms: [],
      auditLogs: [],
      schemaReady: defaultSchema,
      cardOrderRequests: [],
      targetChanges: [],
      faultReports: [],
      scanCities: [],
      dailyScans: [],
      clientReviews: [],
      clientChallenges: [],
      permissionMatrix: emptyPermissionMatrix,
      stats: emptyStats,
      loadErrors: [...loadErrors, errCode],
    };
  }
}
