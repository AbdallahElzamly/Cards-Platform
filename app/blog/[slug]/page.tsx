import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteNavbar from '@/components/ui/SiteNavbar';
import SiteFooter from '@/components/ui/SiteFooter';
import { getIsAuthenticated } from '@/lib/auth-status';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getBlogArticleBySlug as getStaticBlogArticleBySlug } from '@/lib/blog-content';
import {
  BLOG_ARTICLES,
  getBlogArticleBySlug as getRichBlogArticleBySlug,
} from '@/lib/blog-articles';
import { BlogPostRecord } from '@/types/smart-cards';
import { ArrowUpLeftIcon, CheckIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return BLOG_ARTICLES.map((article) => ({ slug: article.slug }));
}

interface ResolvedArticle {
  title: string;
  excerpt: string;
  category: string;
  publishedAt: string;
  readTimeLabel?: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
    callout?: string;
  }>;
  paragraphs: string[];
  ctaHref: string;
  ctaLabel: string;
}

async function resolveArticle(slug: string): Promise<ResolvedArticle | null> {
  const richPost = getRichBlogArticleBySlug(slug);
  if (richPost) {
    return {
      title: richPost.title,
      excerpt: richPost.intro,
      category: richPost.audience,
      publishedAt: richPost.publishedAt,
      readTimeLabel: `${richPost.readTimeMinutes} دقائق قراءة`,
      sections: richPost.sections,
      paragraphs: [],
      ctaHref: richPost.ctaHref,
      ctaLabel: richPost.ctaLabel,
    };
  }

  const staticPost = getStaticBlogArticleBySlug(slug);
  if (staticPost) {
    return {
      title: staticPost.title,
      excerpt: staticPost.excerpt,
      category: staticPost.category,
      publishedAt: staticPost.publishedAt,
      sections: staticPost.sections,
      paragraphs: [],
      ctaHref: '/start',
      ctaLabel: 'أنشئ بروفايلك في 30 ثانية',
    };
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('blog_posts')
      .select('id, slug, title, excerpt, content_markdown, category, status, published_at, created_at')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (!error && data) {
      const post = data as BlogPostRecord;
      return {
        title: post.title,
        excerpt: post.excerpt,
        category: post.category,
        publishedAt: (post.published_at || post.created_at).slice(0, 10),
        sections: [],
        paragraphs: post.content_markdown
          .split(/\n{2,}/)
          .map((p) => p.replace(/^#+\s*/, '').trim())
          .filter(Boolean),
        ctaHref: '/start',
        ctaLabel: 'أنشئ بروفايلك في 30 ثانية',
      };
    }
  } catch {
    // Graceful fallback before blog_posts migration
  }

  return null;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const rich = getRichBlogArticleBySlug(slug);
  if (rich) {
    return {
      title: rich.metaTitle,
      description: rich.metaDescription,
      openGraph: {
        type: 'article',
        locale: 'ar_EG',
        siteName: 'KUWI',
        title: rich.metaTitle,
        description: rich.metaDescription,
      },
    };
  }
  const article = await resolveArticle(slug);
  if (!article) return { title: 'المقال غير موجود | KUWI' };
  return {
    title: `${article.title} | مدونة KUWI`,
    description: article.excerpt,
  };
}

export default async function BlogArticlePage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const [article, isAuthenticated] = await Promise.all([
    resolveArticle(slug),
    getIsAuthenticated(),
  ]);
  if (!article) notFound();

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased flex flex-col" dir="rtl">
      <SiteNavbar
        activePath="/blog"
        isAuthenticated={isAuthenticated}
        ctaHref={article.ctaHref}
        ctaLabel={article.ctaLabel}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-7">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9AB0]">
          <Link href="/blog" className="hover:text-[#C8FF2E] font-bold min-h-[44px] inline-flex items-center">
            المدونة
          </Link>
          <span>/</span>
          <span className="text-[#C8FF2E] font-bold">{article.category}</span>
          {article.readTimeLabel && (
            <>
              <span>•</span>
              <span>{article.readTimeLabel}</span>
            </>
          )}
        </div>

        <article className="kuwi-glass rounded-3xl p-6 sm:p-9 flex flex-col gap-6">
          <header className="flex flex-col gap-3 border-b border-white/10 pb-5">
            <h1 className="text-2xl sm:text-3xl font-black text-white leading-snug">
              {article.title}
            </h1>
            <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
              {article.excerpt}
            </p>
            <div className="text-xs font-mono text-[#9A9AB0]" dir="ltr">
              {article.publishedAt}
            </div>
          </header>

          {article.sections.length > 0 ? (
            <div className="flex flex-col gap-6">
              {article.sections.map((sec) => (
                <section key={sec.heading} className="flex flex-col gap-2.5">
                  <h2 className="text-lg font-black text-[#C8FF2E]">{sec.heading}</h2>
                  {sec.paragraphs.map((p, i) => (
                    <p key={i} className="text-sm sm:text-base text-[#E2E4EC] leading-loose">
                      {p}
                    </p>
                  ))}
                  {sec.bullets && (
                    <ul className="space-y-2 pt-1">
                      {sec.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2.5 text-sm text-white leading-relaxed">
                          <CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-1" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {sec.callout && (
                    <div className="mt-2 p-4 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/45 text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                      {sec.callout}
                    </div>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {article.paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm sm:text-base text-[#E2E4EC] leading-loose">
                  {p}
                </p>
              ))}
            </div>
          )}

          <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/blog"
              className="min-h-[44px] px-4 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-white inline-flex items-center"
            >
              رجوع لكل المقالات
            </Link>
            <Link
              href={article.ctaHref}
              className="min-h-[44px] px-5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <span>{article.ctaLabel}</span>
              <ArrowUpLeftIcon size={14} />
            </Link>
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
