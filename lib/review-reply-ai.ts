import { ReviewReplyLanguage, ReviewReplyTone } from '@/types/smart-cards';

export interface ReviewReplyDraftResult {
  draftText: string;
  provider: 'gemini' | 'template';
  requiresOwnerApproval: true;
  autoPostSupported: false;
}

export function buildDeterministicReplyDraft(params: {
  businessName?: string | null;
  reviewerName?: string | null;
  reviewText: string;
  language: ReviewReplyLanguage;
  tone: ReviewReplyTone;
}): ReviewReplyDraftResult {
  const shop = (params.businessName || '').trim() || (params.language === 'ar-EG' ? 'فريقنا' : 'our team');
  const reviewer = (params.reviewerName || '').trim();
  const textLower = (params.reviewText || '').toLowerCase();

  const looksNegative =
    params.tone === 'apologetic' ||
    /(سيء|وحش|مشكلة|تأخير|غالي|زعلان|bad|slow|rude|delay|issue|problem|worst|cold)/i.test(
      textLower
    );

  if (params.language === 'en') {
    const greeting = reviewer ? `Hi ${reviewer},` : 'Hello,';
    if (looksNegative) {
      return {
        draftText: `${greeting}\n\nThank you for sharing your honest feedback with ${shop}. We are truly sorry your experience fell short of expectations. We would appreciate the chance to look into this right away—please reach out to us directly via our contact link so we can make things right.\n\nBest regards,\n${shop}`,
        provider: 'template',
        requiresOwnerApproval: true,
        autoPostSupported: false,
      };
    }

    if (params.tone === 'professional') {
      return {
        draftText: `${greeting}\n\nThank you very much for taking the time to share your review about ${shop}. We truly value your feedback and look forward to welcoming you again soon.\n\nWarm regards,\n${shop}`,
        provider: 'template',
        requiresOwnerApproval: true,
        autoPostSupported: false,
      };
    }

    return {
      draftText: `${greeting}\n\nThank you so much for your kind words! Hearing that you enjoyed your experience with ${shop} means a lot to our entire team. Can't wait to see you again soon!\n\nAll the best,\n${shop}`,
      provider: 'template',
      requiresOwnerApproval: true,
      autoPostSupported: false,
    };
  }

  const greetingAr = reviewer ? `أهلاً بحضرتك يا ${reviewer}،` : 'أهلاً بحضرتك،';

  if (looksNegative) {
    return {
      draftText: `${greetingAr}\nبنشكر حضرتك إنك شاركتنا رأيك بصراحة، وبنعتذر لك جداً لو التجربة مع ${shop} ما كانتش على المستوى اللي تستاهله. رأيك يهمنا جداً ويا ريت تتواصل معانا مباشرة على الرقم الموجود في بروفايلنا عشان نتابع الموضوع ونحله لحضرتك فوراً.`,
      provider: 'template',
      requiresOwnerApproval: true,
      autoPostSupported: false,
    };
  }

  if (params.tone === 'professional') {
    return {
      draftText: `${greetingAr}\nخالص الشكر والتقدير لحضرتك على وقتك وتقييمك الجميل لـ ${shop}. ثقتك فينا هي أكبر دافع لينا نفضل دايماً عند حسن ظنك، وبنتشرف بزيارتك لينا في أي وقت.`,
      provider: 'template',
      requiresOwnerApproval: true,
      autoPostSupported: false,
    };
  }

  return {
    draftText: `${greetingAr}\nنوّرتنا جداً وبجد أسعدتنا بكلامك الحلو عن ${shop}! مبسوطين إن التجربة عجبتك، وفريقنا كله مستني يشوفك تاني قريب إن شاء الله.`,
    provider: 'template',
    requiresOwnerApproval: true,
    autoPostSupported: false,
  };
}

/**
 * Generates an AI review reply draft for owner review & manual copy.
 * NEVER auto-posts to external review platforms.
 */
export async function generateReviewReplyDraft(params: {
  businessName?: string | null;
  reviewerName?: string | null;
  reviewText: string;
  language: ReviewReplyLanguage;
  tone: ReviewReplyTone;
}): Promise<ReviewReplyDraftResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const fallback = buildDeterministicReplyDraft(params);

  if (!apiKey) {
    return fallback;
  }

  const languagePrompt =
    params.language === 'ar-EG'
      ? 'Write the reply in natural, warm, respectful Egyptian colloquial Arabic (العامية المصرية المهذبة).'
      : 'Write the reply in natural, warm, polite English.';

  const tonePrompt =
    params.tone === 'apologetic'
      ? 'Acknowledge the customer concern sincerely without being defensive, and invite direct follow-up.'
      : params.tone === 'professional'
      ? 'Keep the tone polished, concise, and professional.'
      : 'Keep the tone warm, welcoming, and appreciative.';

  const prompt = [
    'You are drafting a suggested customer review reply for a business owner in Egypt.',
    languagePrompt,
    tonePrompt,
    'Rules: Do NOT mention discounts, promotions, coupons, star ratings, or search ranking. Keep it under 90 words. Return ONLY the reply text.',
    `Business Name: ${(params.businessName || 'Our Business').slice(0, 80)}`,
    `Reviewer Name: ${(params.reviewerName || 'Customer').slice(0, 60)}`,
    `Customer Review: ${params.reviewText.slice(0, 600)}`,
  ].join('\n');

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.55,
            maxOutputTokens: 260,
          },
        }),
      }
    );

    if (!response.ok) {
      return fallback;
    }

    const json = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const generated = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!generated || generated.length < 10) {
      return fallback;
    }

    return {
      draftText: generated.slice(0, 1200),
      provider: 'gemini',
      requiresOwnerApproval: true,
      autoPostSupported: false,
    };
  } catch {
    return fallback;
  }
}
