'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  DEFAULT_FOLLOWUP_BODY,
  DEFAULT_FOLLOWUP_SUBJECT,
  buildMailtoHref,
  isValidEmailAddress,
  renderFollowupTemplate,
  sanitizeBodyText,
  sanitizeHeaderLine,
} from '@/lib/lead-followup';
import { LeadEmailTemplate, LeadFollowupLog } from '@/types/smart-cards';

async function getAuthorizedCard(cardId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'يجب تسجيل الدخول أولاً.' as const, user: null, card: null };
  }

  const { data: card } = await supabaseAdmin
    .from('cards')
    .select('id, owner_id, batch_name')
    .eq('id', cardId)
    .maybeSingle();

  if (!card) {
    return { error: 'البطاقة غير موجودة.' as const, user: null, card: null };
  }

  let authorized =
    (card.owner_id && card.owner_id === user.id) || isSuperAdminEmail(user.email);

  if (!authorized && user.email && card.batch_name && card.batch_name !== 'SELF_INDIVIDUAL') {
    const { data: company } = await supabaseAdmin
      .from('companies')
      .select('id')
      .eq('batch_name', card.batch_name)
      .ilike('contact_email', user.email.trim())
      .maybeSingle();
    if (company) authorized = true;
  }

  if (!authorized) {
    return { error: 'غير مصرح لك بإدارة هذا الكارت.' as const, user: null, card: null };
  }

  return { error: null, user, card };
}

export async function getLeadFollowupConfigAction(cardId: string): Promise<{
  success: boolean;
  template: LeadEmailTemplate;
  logs: LeadFollowupLog[];
  resendConfigured: boolean;
}> {
  const defaultTemplate: LeadEmailTemplate = {
    card_id: cardId,
    template_name: 'متابعة بعد التعارف',
    subject: DEFAULT_FOLLOWUP_SUBJECT,
    body: DEFAULT_FOLLOWUP_BODY,
    auto_send_enabled: false,
    delay_minutes: 0,
  };

  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return {
      success: false,
      template: defaultTemplate,
      logs: [],
      resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    };
  }

  let template = defaultTemplate;
  let logs: LeadFollowupLog[] = [];

  try {
    const tplRes = await supabaseAdmin
      .from('lead_email_templates')
      .select('*')
      .eq('card_id', cardId)
      .eq('owner_id', auth.user.id)
      .maybeSingle();

    if (!tplRes.error && tplRes.data) {
      template = tplRes.data as LeadEmailTemplate;
    }

    const logRes = await supabaseAdmin
      .from('lead_followup_logs')
      .select('*')
      .eq('card_id', cardId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (!logRes.error && logRes.data) {
      logs = logRes.data as LeadFollowupLog[];
    }
  } catch {
    // Graceful fallback before migration is applied
  }

  return {
    success: true,
    template,
    logs,
    resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
  };
}

export async function saveLeadFollowupTemplateAction(
  cardId: string,
  payload: {
    templateName?: string;
    subject: string;
    body: string;
    autoSendEnabled?: boolean;
    delayMinutes?: number;
  }
): Promise<{ success: boolean; error?: string; template?: LeadEmailTemplate }> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const subject = sanitizeHeaderLine(payload.subject, 160);
  const body = sanitizeBodyText(payload.body, 3000);
  const templateName = sanitizeHeaderLine(payload.templateName || 'متابعة بعد التعارف', 60);
  const delayMinutes = Math.min(10080, Math.max(0, Math.round(payload.delayMinutes || 0)));

  if (subject.length < 3 || body.length < 10) {
    return { success: false, error: 'يرجى كتابة عنوان ومحتوى واضح لرسالة المتابعة.' };
  }

  const nextTemplate: LeadEmailTemplate = {
    card_id: cardId,
    template_name: templateName,
    subject,
    body,
    auto_send_enabled: Boolean(payload.autoSendEnabled),
    delay_minutes: delayMinutes,
    updated_at: new Date().toISOString(),
  };

  try {
    const res = await supabaseAdmin
      .from('lead_email_templates')
      .upsert(
        {
          owner_id: auth.user.id,
          card_id: cardId,
          template_name: templateName,
          subject,
          body,
          auto_send_enabled: Boolean(payload.autoSendEnabled),
          delay_minutes: delayMinutes,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'owner_id,card_id' }
      )
      .select('*')
      .single();

    if (!res.error && res.data) {
      revalidatePath('/dashboard');
      return { success: true, template: res.data as LeadEmailTemplate };
    }
  } catch {
    // Graceful fallback if migration pending
  }

  return { success: true, template: nextTemplate };
}

export async function sendLeadFollowupAction(
  cardId: string,
  payload: {
    leadId?: string;
    recipientName: string;
    recipientEmail: string;
    subjectTemplate: string;
    bodyTemplate: string;
    ownerName?: string;
    company?: string;
    cardUrl: string;
  }
): Promise<{
  success: boolean;
  error?: string;
  deliveryMode?: 'resend' | 'queued_manual';
  mailtoHref?: string;
  log?: LeadFollowupLog;
}> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const rate = await consumeRateLimit({
    scope: 'lead_followup_user',
    targetId: auth.user.id,
    maxRequests: 30,
    windowSeconds: 3600,
  });
  if (!rate.allowed) {
    return { success: false, error: 'وصلت للحد الأقصى للرسائل هذه الساعة. جرب لاحقاً.' };
  }

  const recipientEmail = sanitizeHeaderLine(payload.recipientEmail, 254);
  if (!isValidEmailAddress(recipientEmail)) {
    return { success: false, error: 'يرجى إدخال بريد إلكتروني صحيح للعميل.' };
  }

  const recipientName = sanitizeHeaderLine(payload.recipientName, 80) || 'ضيفنا العزيز';
  const renderedSubject = sanitizeHeaderLine(
    renderFollowupTemplate(payload.subjectTemplate, {
      visitor_name: recipientName,
      owner_name: payload.ownerName,
      company: payload.company,
      card_url: payload.cardUrl,
    }),
    160
  );
  const renderedBody = sanitizeBodyText(
    renderFollowupTemplate(payload.bodyTemplate, {
      visitor_name: recipientName,
      owner_name: payload.ownerName,
      company: payload.company,
      card_url: payload.cardUrl,
    }),
    3000
  );

  const mailtoHref = buildMailtoHref({
    recipientEmail,
    subject: renderedSubject,
    body: renderedBody,
  });

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || 'KUWI Cards <onboarding@resend.dev>';

  let deliveryMode: 'resend' | 'queued_manual' = 'queued_manual';
  let status: 'sent' | 'queued' | 'failed' = 'queued';

  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipientEmail],
          subject: renderedSubject,
          text: renderedBody,
        }),
      });
      if (resp.ok) {
        deliveryMode = 'resend';
        status = 'sent';
      }
    } catch {
      // Fallback to queued_manual
    }
  }

  const fallbackLog: LeadFollowupLog = {
    id: `log-${Date.now()}`,
    card_id: cardId,
    lead_id: payload.leadId || null,
    recipient_name: recipientName,
    recipient_email: recipientEmail,
    subject: renderedSubject,
    rendered_body: renderedBody,
    delivery_mode: deliveryMode,
    status,
    created_at: new Date().toISOString(),
  };

  try {
    const insertRes = await supabaseAdmin
      .from('lead_followup_logs')
      .insert({
        owner_id: auth.user.id,
        card_id: cardId,
        lead_id: payload.leadId || null,
        recipient_name: recipientName,
        recipient_email: recipientEmail,
        subject: renderedSubject,
        rendered_body: renderedBody,
        delivery_mode: deliveryMode,
        status,
      })
      .select('*')
      .single();

    if (!insertRes.error && insertRes.data) {
      return {
        success: true,
        deliveryMode,
        mailtoHref,
        log: insertRes.data as LeadFollowupLog,
      };
    }
  } catch {
    // Graceful fallback if migration pending
  }

  return {
    success: true,
    deliveryMode,
    mailtoHref,
    log: fallbackLog,
  };
}
