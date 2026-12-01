'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { generateRandomPin, hashDailyPin } from '@/lib/loyalty-crypto';
import { encodeRewardTermsAndMenu } from '@/lib/loyalty-menu';
import { computeFreeProfileConversionMetrics } from '@/lib/free-profile';
import {
  BusinessCard,
  Card,
  CardOrderRequest,
  CardOrderStatus,
  CardProduct,
  CardSocialLinks,
  CardStatus,
  CardSurfaceTheme,
  CardWithDetails,
  Company,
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
}

export type AdminCardOrderRequestSummary = CardOrderRequest;

export interface AdminCardSummary extends CardWithDetails {
  owner_email?: string | null;
  leads_count?: number;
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
  } catch (err: any) {
    console.error(`[AuthLookup] Thrown exception during lookup:`, err?.message || 'unknown');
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

    const socialLinks: CardSocialLinks = {
      phone2,
      linkedin: normalizeUrl(formData.get('linkedin')?.toString()),
      facebook: normalizeUrl(formData.get('facebook')?.toString()),
      instagram: normalizeUrl(formData.get('instagram')?.toString()),
      tiktok: normalizeUrl(formData.get('tiktok')?.toString()),
      telegram: normalizeUrl(formData.get('telegram')?.toString()),
      location_url: normalizeUrl(formData.get('location_url')?.toString()),
      surface_theme: surfaceTheme,
      admin_provisioned: true,
    };

    const { data: createdCard, error: cardErr } = await supabaseAdmin
      .from('cards')
      .insert({
        code,
        owner_id: adminUser.id,
        product: 'business',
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
      theme_color: '#181818',
      social_links: socialLinks,
      is_active: true,
    });

    if (bcErr) throw bcErr;

    revalidatePath('/admin');
    revalidatePath('/dashboard');
    revalidatePath(`/c/${slug}`);

    return { success: true, code, slug };
  } catch (err: unknown) {
    console.error('provisionIndividualClientCardAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تجهيز كارت العميل.') };
  }
}

export async function generateBatchAction(
  formData: FormData
): Promise<{ success: boolean; error?: string; count?: number }> {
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
    for (let i = 0; i < quantity; i++) {
      const code = generateUnambiguousCode(existingCodes);
      rowsToInsert.push({
        code,
        owner_id: resolvedOwnerId,
        product,
        status: resolvedStatus,
        batch_name: batchName,
        target_url: resolvedTargetUrl,
      });
    }

    const { error: insertErr } = await supabaseAdmin.from('cards').insert(rowsToInsert);
    if (insertErr) throw insertErr;

    revalidatePath('/admin');
    return { success: true, count: quantity };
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
  recipientEmail: string
): Promise<{ success: boolean; error?: string }> {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return { success: false, error: 'غير مصرح بالدخول (مشرف النظام فقط).' };
  }

  try {
    const cleanEmail = recipientEmail.trim().toLowerCase();
    if (!cleanEmail) {
      return { success: false, error: 'يرجى إدخال البريد الإلكتروني للمالك الجديد.' };
    }

    const recipientRes = await findAuthUserByEmail(cleanEmail);
    if (recipientRes.status === 'lookup_error') {
      return { success: false, error: 'تعذر التحقق من حساب المستخدم بسبب خطأ مؤقت في النظام، يرجى المحاولة لاحقاً.' };
    }
    if (recipientRes.status === 'not_found') {
      return {
        success: false,
        error: `لا يوجد حساب مسجل بالبريد (${cleanEmail}) بعد. يمكن للعميل التسجيل أولاً أو استخدام رابط التفعيل.`,
      };
    }
    const recipient = recipientRes.user;

    const { error: upErr } = await supabaseAdmin
      .from('cards')
      .update({ owner_id: recipient.id })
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
    return { success: true };
  } catch (err: unknown) {
    console.error('adminTransferCardOwnerAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر نقل ملكية الكارت.') };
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

    revalidatePath('/admin');
    return { success: true };
  } catch (err: unknown) {
    console.error('updateCardOrderStatusAction error:', err);
    return { success: false, error: getErrMsg(err, 'تعذر تحديث حالة طلب الكارت.') };
  }
}

export async function getAdminDashboardData(): Promise<{
  isAdmin: boolean;
  adminEmail: string;
  cards: AdminCardSummary[];
  batches: string[];
  companies: Company[];
  loyaltyPrograms: AdminLoyaltyProgramSummary[];
  cardOrderRequests: AdminCardOrderRequestSummary[];
  stats: AdminPlatformStats;
}> {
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
  };

  const adminUser = await getAdminUser();
  if (!adminUser) {
    return {
      isAdmin: false,
      adminEmail: '',
      cards: [],
      batches: [],
      companies: [],
      loyaltyPrograms: [],
      cardOrderRequests: [],
      stats: emptyStats,
    };
  }

  try {
    const [
      { data: cards },
      { data: businessCards },
      { data: companies },
      { data: scans },
      { data: cardLeads },
      { data: rawPrograms },
      { data: loyaltyMembers },
      { data: loyaltyVisits },
      { data: loyaltyVouchers },
    ] = await Promise.all([
      supabaseAdmin.from('cards').select('*').order('created_at', { ascending: false }).limit(500),
      supabaseAdmin.from('business_cards').select('*'),
      supabaseAdmin.from('companies').select('*').order('created_at', { ascending: false }),
      supabaseAdmin.from('scans').select('card_id'),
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

    let totalFleetCards = 0;
    let totalIndividualCards = 0;
    let totalReviewCards = 0;
    let totalLoyaltyCards = 0;

    for (const c of typedCards) {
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
    };

    return {
      isAdmin: true,
      adminEmail: adminUser.email || '',
      cards: enrichedCards,
      batches,
      companies: typedCompanies,
      loyaltyPrograms,
      cardOrderRequests: cardOrderRequestsList,
      stats,
    };
  } catch (err) {
    console.error('getAdminDashboardData error:', err);
    return {
      isAdmin: true,
      adminEmail: adminUser.email || '',
      cards: [],
      batches: [],
      companies: [],
      loyaltyPrograms: [],
      cardOrderRequests: [],
      stats: emptyStats,
    };
  }
}
