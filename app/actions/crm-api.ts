'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  clampLeadScore,
  computeLeadScore,
  sanitizeTagsList,
} from '@/lib/lead-scoring';
import { generateApiKey } from '@/lib/api-keys';
import {
  deliverWebhookRequest,
  generateWebhookSecret,
  validateWebhookTargetUrl,
} from '@/lib/webhooks';
import { ApiKeySummary, LeadStage, UserWebhook } from '@/types/smart-cards';

async function getAuthedUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function updateLeadCrmAction(
  leadId: string,
  payload: {
    tags?: string[];
    crmNotes?: string;
    stage?: LeadStage;
    manualScore?: number | null;
  }
): Promise<{ success: boolean; error?: string; leadScore?: number; tags?: string[]; stage?: LeadStage }> {
  const user = await getAuthedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  try {
    const { data: lead } = await supabaseAdmin
      .from('card_leads')
      .select('id, business_card_id, visitor_phone, visitor_email, visitor_note, source, created_at')
      .eq('id', leadId)
      .maybeSingle();

    if (!lead) {
      return { success: false, error: 'العميل غير موجود.' };
    }

    const { data: bc } = await supabaseAdmin
      .from('business_cards')
      .select('card_id')
      .eq('id', lead.business_card_id)
      .maybeSingle();

    if (!bc) {
      return { success: false, error: 'البطاقة غير موجودة.' };
    }

    const { data: card } = await supabaseAdmin
      .from('cards')
      .select('id, owner_id, batch_name')
      .eq('id', bc.card_id)
      .maybeSingle();

    let authorized = Boolean(
      card && ((card.owner_id && card.owner_id === user.id) || isSuperAdminEmail(user.email))
    );

    if (!authorized && user.email && card?.batch_name && card.batch_name !== 'SELF_INDIVIDUAL') {
      const { data: company } = await supabaseAdmin
        .from('companies')
        .select('id')
        .eq('batch_name', card.batch_name)
        .ilike('contact_email', user.email.trim())
        .maybeSingle();
      if (company) authorized = true;
    }

    if (!authorized) {
      return { success: false, error: 'غير مصرح لك بتعديل هذا العميل.' };
    }

    const stage: LeadStage =
      payload.stage === 'contacted' ||
      payload.stage === 'qualified' ||
      payload.stage === 'won' ||
      payload.stage === 'archived'
        ? payload.stage
        : 'new';

    const tags = sanitizeTagsList(payload.tags);
    const crmNotes = (payload.crmNotes || '').trim().slice(0, 1000) || null;
    const autoScore = computeLeadScore({
      visitor_phone: lead.visitor_phone,
      visitor_email: (lead as { visitor_email?: string | null }).visitor_email,
      visitor_note: lead.visitor_note,
      source: lead.source,
      tags,
      stage,
      created_at: lead.created_at,
    });
    const finalScore =
      typeof payload.manualScore === 'number' && Number.isFinite(payload.manualScore)
        ? clampLeadScore(payload.manualScore)
        : autoScore;

    const upRes = await supabaseAdmin
      .from('card_leads')
      .update({
        tags,
        crm_notes: crmNotes,
        stage,
        lead_score: finalScore,
        updated_at: new Date().toISOString(),
      })
      .eq('id', leadId);

    if (upRes.error) {
      if (upRes.error.code === '42703' || upRes.error.code === 'PGRST204') {
        return {
          success: false,
          error: 'يرجى تشغيل تحديث قاعدة البيانات (Phase 3 Migration) لتفعيل حقول الـ CRM.',
        };
      }
      throw upRes.error;
    }

    revalidatePath('/dashboard');
    return { success: true, leadScore: finalScore, tags, stage };
  } catch {
    return { success: false, error: 'تعذر حفظ بيانات الـ CRM حالياً.' };
  }
}

export async function listIntegrationsAction(): Promise<{
  success: boolean;
  webhooks: UserWebhook[];
  apiKeys: ApiKeySummary[];
}> {
  const user = await getAuthedUser();
  if (!user) {
    return { success: false, webhooks: [], apiKeys: [] };
  }

  let webhooks: UserWebhook[] = [];
  let apiKeys: ApiKeySummary[] = [];

  try {
    const [whRes, keyRes] = await Promise.all([
      supabaseAdmin
        .from('user_webhooks')
        .select('id, name, target_url, events, is_active, last_status_code, last_triggered_at, created_at')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10),
      supabaseAdmin
        .from('api_keys')
        .select('id, name, key_prefix, scopes, last_used_at, revoked_at, created_at')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    if (!whRes.error && whRes.data) webhooks = whRes.data as UserWebhook[];
    if (!keyRes.error && keyRes.data) apiKeys = keyRes.data as ApiKeySummary[];
  } catch {
    // Graceful fallback before migration
  }

  return { success: true, webhooks, apiKeys };
}

export async function createWebhookAction(payload: {
  name: string;
  targetUrl: string;
}): Promise<{
  success: boolean;
  error?: string;
  webhook?: UserWebhook;
  signingSecret?: string;
}> {
  const user = await getAuthedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const rate = await consumeRateLimit({
    scope: 'create_webhook_user',
    targetId: user.id,
    maxRequests: 15,
    windowSeconds: 3600,
  });
  if (!rate.allowed) {
    return { success: false, error: 'وصلت للحد الأقصى للطلبات. حاول لاحقاً.' };
  }

  const urlCheck = validateWebhookTargetUrl(payload.targetUrl);
  if (!urlCheck.ok) {
    return { success: false, error: urlCheck.error };
  }

  const name = (payload.name || '').trim().slice(0, 60) || 'Zapier Webhook';
  const signingSecret = generateWebhookSecret();

  try {
    const res = await supabaseAdmin
      .from('user_webhooks')
      .insert({
        owner_id: user.id,
        name,
        target_url: urlCheck.url,
        signing_secret: signingSecret,
        events: ['lead.created', 'lead.updated'],
        is_active: true,
      })
      .select('id, name, target_url, events, is_active, last_status_code, last_triggered_at, created_at')
      .single();

    if (res.error || !res.data) {
      return {
        success: false,
        error: 'تعذر حفظ الـ Webhook. تأكد من تطبيق تحديث قاعدة البيانات (Phase 3 Migration).',
      };
    }

    revalidatePath('/dashboard');
    return {
      success: true,
      webhook: res.data as UserWebhook,
      signingSecret,
    };
  } catch {
    return { success: false, error: 'تعذر إنشاء الـ Webhook.' };
  }
}

export async function testWebhookAction(webhookId: string): Promise<{
  success: boolean;
  statusCode?: number | null;
  error?: string;
}> {
  const user = await getAuthedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const rate = await consumeRateLimit({
    scope: 'test_webhook_user',
    targetId: user.id,
    maxRequests: 20,
    windowSeconds: 900,
  });
  if (!rate.allowed) {
    return { success: false, error: 'تم إرسال اختبارات كثيرة مؤخراً. انتظر قليلاً.' };
  }

  try {
    const { data: hook } = await supabaseAdmin
      .from('user_webhooks')
      .select('id, owner_id, target_url, signing_secret')
      .eq('id', webhookId)
      .eq('owner_id', user.id)
      .maybeSingle();

    if (!hook) {
      return { success: false, error: 'الـ Webhook غير موجود.' };
    }

    const result = await deliverWebhookRequest({
      targetUrl: hook.target_url,
      signingSecret: hook.signing_secret,
      event: 'lead.created',
      payload: {
        test: true,
        visitor_name: 'عميل تجريبي - KUWI',
        visitor_phone: '01000000000',
        visitor_email: 'demo@kuwi.eg',
        lead_score: 85,
        stage: 'new',
      },
    });

    await supabaseAdmin
      .from('user_webhooks')
      .update({
        last_status_code: result.statusCode,
        last_triggered_at: new Date().toISOString(),
      })
      .eq('id', hook.id);

    return {
      success: result.ok,
      statusCode: result.statusCode,
      error: result.ok ? undefined : `تعذر استلام استجابة ناجحة (HTTP ${result.statusCode ?? 'Timeout'}).`,
    };
  } catch {
    return { success: false, error: 'تعذر اختبار الـ Webhook.' };
  }
}

export async function deleteWebhookAction(webhookId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  const user = await getAuthedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  await supabaseAdmin
    .from('user_webhooks')
    .delete()
    .eq('id', webhookId)
    .eq('owner_id', user.id);

  revalidatePath('/dashboard');
  return { success: true };
}

export async function createApiKeyAction(payload: {
  name: string;
}): Promise<{
  success: boolean;
  error?: string;
  apiKey?: ApiKeySummary;
  plaintextKey?: string;
}> {
  const user = await getAuthedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const rate = await consumeRateLimit({
    scope: 'create_apikey_user',
    targetId: user.id,
    maxRequests: 10,
    windowSeconds: 3600,
  });
  if (!rate.allowed) {
    return { success: false, error: 'تم إنشاء مفاتيح كثيرة مؤخراً. انتظر ساعة.' };
  }

  const name = (payload.name || '').trim().slice(0, 60) || 'Zapier Integration';
  const generated = generateApiKey();
  const scopes = ['cards:read', 'leads:read', 'leads:write', 'analytics:read'];

  try {
    const res = await supabaseAdmin
      .from('api_keys')
      .insert({
        owner_id: user.id,
        name,
        key_prefix: generated.prefix,
        key_hash: generated.hash,
        scopes,
      })
      .select('id, name, key_prefix, scopes, last_used_at, revoked_at, created_at')
      .single();

    if (res.error || !res.data) {
      return {
        success: false,
        error: 'تعذر حفظ مفتاح الـ API. تأكد من تطبيق تحديث قاعدة البيانات (Phase 3 Migration).',
      };
    }

    revalidatePath('/dashboard');
    return {
      success: true,
      apiKey: res.data as ApiKeySummary,
      plaintextKey: generated.plaintext,
    };
  } catch {
    return { success: false, error: 'تعذر إنشاء مفتاح الـ API.' };
  }
}

export async function revokeApiKeyAction(keyId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  const user = await getAuthedUser();
  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  await supabaseAdmin
    .from('api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', keyId)
    .eq('owner_id', user.id);

  revalidatePath('/dashboard');
  return { success: true };
}
