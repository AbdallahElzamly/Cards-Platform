'use server';

import { supabaseAdmin } from '@/lib/supabase-admin';
import { normalizeEgyptianPhone } from '@/lib/loyalty-crypto';
import { consumeRateLimit } from '@/lib/rate-limit';
import { computeLeadScore } from '@/lib/lead-scoring';
import { dispatchUserWebhooks } from '@/lib/webhooks';

export async function submitCardLeadAction(formData: FormData): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. Silent honeypot check against bots
    const honeypot = formData.get('b_check')?.toString()?.trim();
    if (honeypot) {
      return { success: true };
    }

    const businessCardId = formData.get('business_card_id')?.toString()?.trim() || '';
    const visitorName = formData.get('visitor_name')?.toString()?.trim() || '';
    const visitorPhoneRaw = formData.get('visitor_phone')?.toString()?.trim() || '';
    const visitorEmailRaw = formData.get('visitor_email')?.toString()?.trim() || '';
    const visitorNoteRaw = formData.get('visitor_note')?.toString()?.trim() || '';
    const consentRaw = formData.get('consent_given')?.toString()?.trim() || '';
    const consentGiven = consentRaw === '1' || consentRaw === 'true' || consentRaw === 'on';
    const consentTextRaw =
      formData.get('consent_text')?.toString()?.trim().slice(0, 300) || null;
    const rawSource = formData.get('source')?.toString()?.trim() || 'direct';
    const source =
      rawSource === 'nfc' || rawSource === 'qr' || rawSource === 'share' ? rawSource : 'direct';

    if (!businessCardId || !visitorName || (!visitorPhoneRaw && !visitorEmailRaw)) {
      return {
        success: false,
        error: 'اكتب اسمك ورقم موبايلك أو بريدك الإلكتروني (أو اضغط تخطي للحفظ مباشرة).',
      };
    }

    // 2. Strict field length caps
    if (visitorName.length < 2 || visitorName.length > 80) {
      return { success: false, error: 'يرجى إدخال اسم صحيح (من 2 إلى 80 حرفاً).' };
    }

    if (visitorPhoneRaw.length > 25) {
      return { success: false, error: 'رقم الموبايل طويل جداً.' };
    }

    if (visitorEmailRaw) {
      if (visitorEmailRaw.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(visitorEmailRaw)) {
        return { success: false, error: 'صيغة الإيميل غير صحيحة.' };
      }
    }

    if (visitorNoteRaw.length > 500) {
      return { success: false, error: 'الملاحظة طويلة جداً (الحد الأقصى 500 حرف).' };
    }

    // 3. Validate Egyptian mobile format when phone is provided (+201xxxxxxxxx -> normalized 01xxxxxxxxx)
    let cleanPhone: string | null = null;
    if (visitorPhoneRaw) {
      const canonicalPhone = normalizeEgyptianPhone(visitorPhoneRaw);
      if (!canonicalPhone) {
        return {
          success: false,
          error: 'يرجى إدخال رقم موبايل مصري صحيح (مثال: 01012345678).',
        };
      }
      cleanPhone = `0${canonicalPhone.slice(3)}`;
    }

    // 4. Rate limit per-card & per-IP (15 minutes window)
    const [cardLimit, ipLimit] = await Promise.all([
      consumeRateLimit({
        scope: 'lead_card',
        targetId: businessCardId,
        maxRequests: 5,
        windowSeconds: 900,
      }),
      consumeRateLimit({
        scope: 'lead_ip',
        targetId: 'global',
        maxRequests: 15,
        windowSeconds: 900,
      }),
    ]);

    if (!cardLimit.allowed || !ipLimit.allowed) {
      return {
        success: false,
        error: 'تم إرسال طلبات كثيرة مؤخراً. يرجى الانتظار بضع دقائق والمحاولة مرة أخرى.',
      };
    }

    // 5. Verify target business card exists and is active
    const { data: bc, error: bcErr } = await supabaseAdmin
      .from('business_cards')
      .select('id, card_id, slug, full_name')
      .eq('id', businessCardId)
      .eq('is_active', true)
      .maybeSingle();

    if (bcErr || !bc) {
      return { success: false, error: 'كارت الأعمال غير موجود أو غير نشط.' };
    }

    const initialScore = computeLeadScore({
      visitor_phone: cleanPhone || '',
      visitor_email: visitorEmailRaw || null,
      visitor_note: visitorNoteRaw || null,
      source,
      stage: 'new',
    });

    const { error: insertErr } = await supabaseAdmin.from('card_leads').insert({
      business_card_id: businessCardId,
      visitor_name: visitorName,
      visitor_phone: cleanPhone,
      visitor_email: visitorEmailRaw || null,
      visitor_note: visitorNoteRaw || null,
      source,
      stage: 'new',
      lead_score: initialScore,
      consent_given: consentGiven,
      consent_text: consentTextRaw,
    });

    if (insertErr) {
      // Fallback if consent/source/visitor_email/CRM columns haven't been migrated yet
      if (
        insertErr.code === '42703' ||
        insertErr.code === 'PGRST204' ||
        insertErr.code === '23502' ||
        insertErr.message?.includes('consent_') ||
        insertErr.message?.includes('source') ||
        insertErr.message?.includes('visitor_email') ||
        insertErr.message?.includes('lead_score') ||
        insertErr.message?.includes('stage')
      ) {
        const { error: fallbackErr } = await supabaseAdmin.from('card_leads').insert({
          business_card_id: businessCardId,
          visitor_name: visitorName,
          visitor_phone: cleanPhone || visitorEmailRaw || '',
          visitor_note: visitorNoteRaw || null,
        });
        if (!fallbackErr) {
          return { success: true };
        }
      }
      console.error('Lead insert error details:', insertErr);
      return { success: false, error: 'تعذر حفظ البيانات حالياً. يرجى المحاولة لاحقاً.' };
    }

    if (bc.card_id) {
      const { data: parentCard } = await supabaseAdmin
        .from('cards')
        .select('owner_id')
        .eq('id', bc.card_id)
        .maybeSingle();
      if (parentCard?.owner_id) {
        await dispatchUserWebhooks(parentCard.owner_id, 'lead.created', {
          card_slug: bc.slug,
          owner_name: bc.full_name,
          visitor_name: visitorName,
          visitor_phone: cleanPhone,
          visitor_email: visitorEmailRaw || null,
          visitor_note: visitorNoteRaw || null,
          source,
          lead_score: initialScore,
          stage: 'new',
        });
      }
    }

    return { success: true };
  } catch (err: unknown) {
    console.error('submitCardLeadAction unexpected error:', err);
    return { success: false, error: 'حدث خطأ أثناء إرسال البيانات. يرجى المحاولة مرة أخرى.' };
  }
}
