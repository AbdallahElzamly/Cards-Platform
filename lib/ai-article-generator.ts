export interface GeneratedArabicArticleDraft {
  title: string;
  excerpt: string;
  contentMarkdown: string;
  category: string;
  slugSuggestion: string;
  status: 'draft';
  requiresOwnerApproval: true;
  provider: 'gemini' | 'template';
}

const FORBIDDEN_MARKETING_CLAIMS =
  /(خصم|تخفيض|ترتيب جوجل|صدارة خرائط جوجل|تتصدر نتائج البحث|يشتغل على أي موبايل|works on any phone|5 نجوم|خمس نجوم|★★★★★|أكريليك|ستاند|استيكر|كارت معدن|metal card)/gi;

export function sanitizeGeneratedArticleText(raw: string): string {
  return (raw || '').replace(FORBIDDEN_MARKETING_CLAIMS, '').replace(/\s{2,}/g, ' ').trim();
}

export function buildArticleSlugSuggestion(topic: string, cardSlug?: string): string {
  const ascii = (topic || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 32);
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const base = ascii || (cardSlug ? cardSlug.replace(/[^a-z0-9-]/gi, '').slice(0, 20) : 'kuwi-post');
  return `${base || 'kuwi-post'}-${suffix}`;
}

export function buildDeterministicEgyptianArabicArticle(params: {
  topic: string;
  shopName: string;
  audience?: string;
  cardSlug?: string;
}): GeneratedArabicArticleDraft {
  const topic = sanitizeGeneratedArticleText(params.topic) || 'تجربة مميزة لعملائنا';
  const shop = sanitizeGeneratedArticleText(params.shopName) || 'مكاننا';
  const audience = sanitizeGeneratedArticleText(params.audience || 'عملائنا في مصر');

  const title = `${topic} — دليلك العملي من ${shop}`;
  const excerpt = `اعرف إزاي ${shop} بيهتم بكل تفصيلة عشان يقدم لـ ${audience} خدمة واضحة وتواصل أسهل.`;
  const contentMarkdown = [
    `## أهلاً بكم في ${shop}`,
    `لما بنتكلم عن ${topic}، بنحط راحة ${audience} ووضوح المعلومة في المقام الأول. هدفنا إن كل زيارة أو تعامل معانا يكون بسيط ومباشر من أول خطوة.`,
    `## أهم نقاط اللي بيميز تجربتك مع ${shop}`,
    `- اهتمام بالتفاصيل وجودة الخدمة اليومية بدون تعقيد.\n- سهولة حفظ بيانات التواصل والرجوع لينا في أي وقت من خلال البروفايل الرقمي.\n- متابعة مستمرة لمقترحات العملاء وآرائهم بكل شفافية.`,
    `## خطوتك الجاية`,
    `تقدر تحفظ رقم ${shop} أو تتواصل معانا مباشرة من أزرار البروفايل، ولو زرتنا قريب يسعدنا تشاركنا تجربتك بكل حرية على منصة التقييم اللي تريحك.`,
  ].join('\n\n');

  return {
    title,
    excerpt,
    contentMarkdown,
    category: 'مقالات الأنشطة',
    slugSuggestion: buildArticleSlugSuggestion(topic, params.cardSlug),
    status: 'draft',
    requiresOwnerApproval: true,
    provider: 'template',
  };
}

/**
 * Generates an Egyptian Arabic shop/profile blog article ALWAYS in `draft` state.
 * Owner must explicitly edit & approve before publishing.
 */
export async function generateEgyptianArabicArticleDraft(params: {
  topic: string;
  shopName: string;
  audience?: string;
  keywords?: string;
  cardSlug?: string;
}): Promise<GeneratedArabicArticleDraft> {
  const fallback = buildDeterministicEgyptianArabicArticle(params);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return fallback;
  }

  const prompt = [
    'Write a helpful blog article in natural, warm, respectful Egyptian colloquial Arabic (العامية المصرية).',
    'Output valid JSON ONLY with keys: title, excerpt, contentMarkdown, category.',
    'Rules: Do NOT include discounts, coupons, star ratings, search ranking promises, physical stands/stickers, or universal phone compatibility claims. Keep content practical and 180-260 words.',
    `Shop / Profile Name: ${params.shopName.slice(0, 80)}`,
    `Topic: ${params.topic.slice(0, 140)}`,
    params.audience ? `Target Audience: ${params.audience.slice(0, 100)}` : '',
    params.keywords ? `Keywords: ${params.keywords.slice(0, 120)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.65,
            maxOutputTokens: 700,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!resp.ok) return fallback;
    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!rawText) return fallback;

    const parsed = JSON.parse(rawText) as {
      title?: string;
      excerpt?: string;
      contentMarkdown?: string;
      category?: string;
    };
    if (!parsed.title || !parsed.contentMarkdown) return fallback;

    return {
      title: sanitizeGeneratedArticleText(parsed.title).slice(0, 140) || fallback.title,
      excerpt: sanitizeGeneratedArticleText(parsed.excerpt || fallback.excerpt).slice(0, 260),
      contentMarkdown: sanitizeGeneratedArticleText(parsed.contentMarkdown).slice(0, 4000),
      category: sanitizeGeneratedArticleText(parsed.category || 'مقالات الأنشطة').slice(0, 40),
      slugSuggestion: fallback.slugSuggestion,
      status: 'draft',
      requiresOwnerApproval: true,
      provider: 'gemini',
    };
  } catch {
    return fallback;
  }
}
