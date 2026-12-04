'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import { checkAccountLevelFeaturePermission } from '@/lib/permissions-service';
import { normalizeEgyptianPhone } from '@/lib/loyalty-crypto';
import { computeLeadScore, sanitizeTagsList } from '@/lib/lead-scoring';
import {
  ParsedBusinessCardContact,
  parseBusinessCardText,
} from '@/lib/ocr-contact-parser';
import { dispatchUserWebhooks } from '@/lib/webhooks';

export async function extractBusinessCardOcrAction(payload: {
  imageBase64?: string;
  mimeType?: string;
  pastedText?: string;
}): Promise<{
  success: boolean;
  error?: string;
  parsed?: ParsedBusinessCardContact;
  mode?: 'gemini_vision' | 'text_parser';
  noticeAr?: string;
}> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const permGate = await checkAccountLevelFeaturePermission({
    userId: user.id,
    userEmail: user.email,
    featureKey: 'ocr_card_scanner',
  });
  if (!permGate.allowed) {
    return {
      success: false,
      error: permGate.reasonAr || 'ماسح الكروت الورقية (OCR) غير مفعّل في باقتك الحالية.',
    };
  }

  const rate = await consumeRateLimit({
    scope: 'ocr_extract_user',
    targetId: user.id,
    maxRequests: 25,
    windowSeconds: 900,
  });
  if (!rate.allowed) {
    return { success: false, error: 'تم إجراء مسوحات كثيرة مؤخراً. انتظر بضع دقائق.' };
  }

  const pastedText = (payload.pastedText || '').trim();
  if (pastedText.length >= 4 && !payload.imageBase64) {
    return {
      success: true,
      parsed: parseBusinessCardText(pastedText),
      mode: 'text_parser',
      noticeAr: 'تم استخراج بيانات الكارت من النص — راجعها قبل الحفظ.',
    };
  }

  const rawB64 = (payload.imageBase64 || '').trim();
  if (!rawB64) {
    return { success: false, error: 'يرجى رفع صورة الكارت أو لصق النص الموجود عليه.' };
  }

  const cleanBase64 = rawB64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
  if (cleanBase64.length > 4_200_000) {
    return { success: false, error: 'حجم الصورة كبير جداً (الحد الأقصى 3 ميجابايت).' };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    if (pastedText) {
      return {
        success: true,
        parsed: parseBusinessCardText(pastedText),
        mode: 'text_parser',
        noticeAr: 'تم تحليل النص مباشرة.',
      };
    }
    return {
      success: false,
      error:
        'استخراج النصوص التلقائي من الصور يحتاج GEMINI_API_KEY في الإعدادات. تقدر تلصق نص الكارت في خانة النص أو تملأ الحقول يدوياً الآن.',
    };
  }

  const mimeType =
    payload.mimeType === 'image/png' || payload.mimeType === 'image/webp'
      ? payload.mimeType
      : 'image/jpeg';

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'Extract the contact details from this business card as plain lines (Full Name, Job Title, Company, Phone, Email). Return ONLY plain lines without markdown.',
                },
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, maxOutputTokens: 250 },
        }),
      }
    );

    if (!resp.ok) {
      return {
        success: false,
        error: 'تعذر قراءة الصورة تلقائياً. أدخل البيانات أو الصق النص يدوياً.',
      };
    }

    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const extractedText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    if (!extractedText) {
      return {
        success: false,
        error: 'لم يتم العثور على نصوص واضحة في الصورة. جرب إضاءة أوضح.',
      };
    }

    return {
      success: true,
      parsed: parseBusinessCardText(extractedText),
      mode: 'gemini_vision',
      noticeAr: 'تمت قراءة صورة الكارت بالذكاء الاصطناعي — راجع البيانات قبل الحفظ.',
    };
  } catch {
    return {
      success: false,
      error: 'تعذر الاتصال بخدمة قراءة الصور حالياً.',
    };
  }
}

export async function createLeadFromOcrAction(
  cardId: string,
  payload: {
    visitorName: string;
    visitorPhone: string;
    visitorEmail?: string;
    visitorNote?: string;
    tags?: string[];
  }
): Promise<{ success: boolean; error?: string; leadId?: string }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const { data: card } = await supabaseAdmin
    .from('cards')
    .select('id, owner_id, batch_name')
    .eq('id', cardId)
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

  if (!card || !authorized) {
    return { success: false, error: 'غير مصرح لك بإضافة عملاء لهذا الكارت.' };
  }

  const visitorName = (payload.visitorName || '').trim().slice(0, 80);
  const rawPhone = (payload.visitorPhone || '').trim();
  const visitorEmail = (payload.visitorEmail || '').trim().slice(0, 120);
  const visitorNote = (payload.visitorNote || '').trim().slice(0, 500);

  if (visitorName.length < 2) {
    return { success: false, error: 'اسم جهة الاتصال مطلوب (حرفين على الأقل).' };
  }

  const canonical = normalizeEgyptianPhone(rawPhone);
  const cleanPhone = canonical
    ? `0${canonical.slice(3)}`
    : rawPhone.replace(/[^\d+]/g, '').slice(0, 20);

  if (cleanPhone.length < 8) {
    return { success: false, error: 'يرجى إدخال رقم موبايل صحيح.' };
  }

  const { data: bc } = await supabaseAdmin
    .from('business_cards')
    .select('id, slug, full_name')
    .eq('card_id', card.id)
    .maybeSingle();

  if (!bc) {
    return { success: false, error: 'احفظ بيانات بطاقتك أولاً قبل إضافة العملاء.' };
  }

  const tags = sanitizeTagsList([...(payload.tags || []), 'OCR']);
  const score = computeLeadScore({
    visitor_phone: cleanPhone,
    visitor_email: visitorEmail || null,
    visitor_note: visitorNote || null,
    source: 'ocr',
    tags,
    stage: 'new',
  });

  const insertAttempt = await supabaseAdmin
    .from('card_leads')
    .insert({
      business_card_id: bc.id,
      visitor_name: visitorName,
      visitor_phone: cleanPhone,
      visitor_email: visitorEmail || null,
      visitor_note: visitorNote || null,
      source: 'ocr',
      tags,
      lead_score: score,
      stage: 'new',
    })
    .select('id')
    .single();

  if (insertAttempt.error) {
    if (
      insertAttempt.error.code === '42703' ||
      insertAttempt.error.code === 'PGRST204'
    ) {
      const fallback = await supabaseAdmin
        .from('card_leads')
        .insert({
          business_card_id: bc.id,
          visitor_name: visitorName,
          visitor_phone: cleanPhone,
          visitor_note: visitorNote || null,
        })
        .select('id')
        .single();
      if (!fallback.error && fallback.data) {
        revalidatePath('/dashboard');
        return { success: true, leadId: fallback.data.id };
      }
    }
    return { success: false, error: 'تعذر حفظ جهة الاتصال في الـ CRM.' };
  }

  if (card.owner_id) {
    await dispatchUserWebhooks(card.owner_id, 'lead.created', {
      card_slug: bc.slug,
      owner_name: bc.full_name,
      visitor_name: visitorName,
      visitor_phone: cleanPhone,
      visitor_email: visitorEmail || null,
      source: 'ocr',
      lead_score: score,
      stage: 'new',
    });
  }

  revalidatePath('/dashboard');
  return { success: true, leadId: insertAttempt.data?.id };
}
