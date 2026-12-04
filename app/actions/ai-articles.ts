'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  generateEgyptianArabicArticleDraft,
  sanitizeGeneratedArticleText,
} from '@/lib/ai-article-generator';
import { checkCardFeaturePermission } from '@/lib/permissions-service';
import { BlogPostRecord } from '@/types/smart-cards';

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
    return { error: 'غير مصرح لك بالوصول لهذه البطاقة.' as const, user: null, card: null };
  }

  return { error: null, user, card };
}

export async function listOwnerArticlesAction(cardId: string): Promise<{
  success: boolean;
  articles: BlogPostRecord[];
  migrationPending: boolean;
}> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return { success: false, articles: [], migrationPending: false };
  }

  try {
    const res = await supabaseAdmin
      .from('blog_posts')
      .select('*')
      .eq('card_id', cardId)
      .order('created_at', { ascending: false })
      .limit(15);

    if (res.error) {
      return {
        success: true,
        articles: [],
        migrationPending: res.error.code === '42P01' || res.error.code === 'PGRST205',
      };
    }

    return {
      success: true,
      articles: (res.data || []) as BlogPostRecord[],
      migrationPending: false,
    };
  } catch {
    return { success: true, articles: [], migrationPending: true };
  }
}

export async function generateShopArticleDraftAction(
  cardId: string,
  payload: {
    topic: string;
    shopName?: string;
    audience?: string;
    keywords?: string;
  }
): Promise<{
  success: boolean;
  error?: string;
  article?: BlogPostRecord;
}> {
  const auth = await getAuthorizedCard(cardId);
  if (auth.error || !auth.user) {
    return { success: false, error: auth.error || 'غير مصرح.' };
  }

  const permGate = await checkCardFeaturePermission({
    cardId,
    featureKey: 'ai_article_studio',
    userId: auth.user.id,
    userEmail: auth.user.email,
  });
  if (!permGate.allowed) {
    return { success: false, error: permGate.reasonAr || 'استوديو المقالات غير مفعّل في باقتك الحالية.' };
  }

  const rate = await consumeRateLimit({
    scope: 'ai_article_user',
    targetId: auth.user.id,
    maxRequests: 15,
    windowSeconds: 3600,
  });
  if (!rate.allowed) {
    return { success: false, error: 'تم توليد مسودات مقالات كثيرة مؤخراً. حاول لاحقاً.' };
  }

  const topic = (payload.topic || '').trim();
  if (topic.length < 3 || topic.length > 160) {
    return { success: false, error: 'يرجى كتابة موضوع المقال (من 3 إلى 160 حرفاً).' };
  }

  const { data: bc } = await supabaseAdmin
    .from('business_cards')
    .select('slug, company, full_name')
    .eq('card_id', cardId)
    .maybeSingle();

  const shopName =
    (payload.shopName || '').trim() || bc?.company || bc?.full_name || 'نشاطنا التجاري';

  const generated = await generateEgyptianArabicArticleDraft({
    topic,
    shopName,
    audience: payload.audience,
    keywords: payload.keywords,
    cardSlug: bc?.slug,
  });

  // Strictly ALWAYS draft before owner approval
  const draftRecord: BlogPostRecord = {
    id: `temp-post-${Date.now()}`,
    owner_id: auth.user.id,
    card_id: cardId,
    slug: generated.slugSuggestion,
    title: generated.title,
    excerpt: generated.excerpt,
    content_markdown: generated.contentMarkdown,
    category: generated.category,
    status: 'draft',
    published_at: null,
    created_at: new Date().toISOString(),
  };

  try {
    const insertRes = await supabaseAdmin
      .from('blog_posts')
      .insert({
        owner_id: auth.user.id,
        card_id: cardId,
        slug: generated.slugSuggestion,
        title: generated.title,
        excerpt: generated.excerpt,
        content_markdown: generated.contentMarkdown,
        category: generated.category,
        status: 'draft',
        published_at: null,
      })
      .select('*')
      .single();

    if (!insertRes.error && insertRes.data) {
      return { success: true, article: insertRes.data as BlogPostRecord };
    }
  } catch {
    // Graceful fallback before blog_posts migration
  }

  return { success: true, article: draftRecord };
}

export async function publishOwnerArticleAction(
  articleId: string,
  edited: {
    title: string;
    excerpt: string;
    contentMarkdown: string;
  }
): Promise<{ success: boolean; error?: string; article?: BlogPostRecord }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const title = sanitizeGeneratedArticleText(edited.title).slice(0, 140);
  const excerpt = sanitizeGeneratedArticleText(edited.excerpt).slice(0, 260);
  const contentMarkdown = sanitizeGeneratedArticleText(edited.contentMarkdown).slice(0, 5000);

  if (title.length < 4 || contentMarkdown.length < 30) {
    return { success: false, error: 'يرجى التأكد من عنوان ومحتوى المقال قبل النشر.' };
  }

  if (articleId.startsWith('temp-post-')) {
    return {
      success: false,
      error: 'يرجى تطبيق تحديثات قاعدة البيانات (Phase 3/4 Migrations) لحفظ ونشر المقالات.',
    };
  }

  try {
    const { data: existing } = await supabaseAdmin
      .from('blog_posts')
      .select('id, owner_id, card_id, slug')
      .eq('id', articleId)
      .maybeSingle();

    if (!existing) {
      return { success: false, error: 'المقال غير موجود.' };
    }
    if (existing.owner_id !== user.id && !isSuperAdminEmail(user.email)) {
      return { success: false, error: 'غير مصرح لك بنشر هذا المقال.' };
    }

    const upRes = await supabaseAdmin
      .from('blog_posts')
      .update({
        title,
        excerpt,
        content_markdown: contentMarkdown,
        status: 'published',
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', articleId)
      .select('*')
      .single();

    if (upRes.error || !upRes.data) {
      return { success: false, error: 'تعذر نشر المقال حالياً.' };
    }

    if (existing.card_id) {
      const { data: bc } = await supabaseAdmin
        .from('business_cards')
        .select('slug')
        .eq('card_id', existing.card_id)
        .maybeSingle();
      if (bc?.slug) revalidatePath(`/c/${bc.slug}`);
    }

    revalidatePath('/blog');
    revalidatePath(`/blog/${existing.slug}`);
    revalidatePath('/dashboard');
    return { success: true, article: upRes.data as BlogPostRecord };
  } catch {
    return { success: false, error: 'تعذر نشر المقال.' };
  }
}

export async function unpublishOrDeleteArticleAction(
  articleId: string,
  mode: 'draft' | 'delete'
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  if (articleId.startsWith('temp-post-')) {
    return { success: true };
  }

  try {
    const { data: existing } = await supabaseAdmin
      .from('blog_posts')
      .select('id, owner_id, slug')
      .eq('id', articleId)
      .maybeSingle();

    if (!existing) return { success: true };
    if (existing.owner_id !== user.id && !isSuperAdminEmail(user.email)) {
      return { success: false, error: 'غير مصرح لك بتعديل هذا المقال.' };
    }

    if (mode === 'delete') {
      await supabaseAdmin.from('blog_posts').delete().eq('id', articleId);
    } else {
      await supabaseAdmin
        .from('blog_posts')
        .update({ status: 'draft', updated_at: new Date().toISOString() })
        .eq('id', articleId);
    }

    revalidatePath('/blog');
    revalidatePath(`/blog/${existing.slug}`);
    revalidatePath('/dashboard');
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر تحديث حالة المقال.' };
  }
}
