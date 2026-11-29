import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteNavbar from '@/components/ui/SiteNavbar';
import SiteFooter from '@/components/ui/SiteFooter';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getBlogArticleBySlug } from '@/lib/blog-content';
import { BlogPostRecord } from '@/types/smart-cards';
import { ArrowUpLeftIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

async function resolveArticle(slug: string) {
  const staticPost = getBlogArticleBySlug(slug);
  if (staticPost) {
    return {
      title: staticPost.title,
      excerpt: staticPost.excerpt,
      category: staticPost.category,
      publishedAt: staticPost.publishedAt,
      sections: staticPost.sections,
      paragraphs: [] as string[],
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
        sections: [] as Array<{ heading: string; paragraphs: string[] }>,
        paragraphs: post.content_markdown
          .split(/\n{2,}/)
          .map((p) => p.replace(/^#+\s*/, '').trim())
          .filter(Boolean),
      };
    }
  } catch {
    // Graceful fallback before blog_posts migration
  }

  return null;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await resolveArticle(slug);
  if (!article) return { title: 'المقال غير موجود | KUWI' };
  return {
    title: `${article.title} | مدونة KUWI`,
    description: article.excerpt,
  };
}

export default async function BlogArticlePage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const article = await resolveArticle(slug);
  if (!article) notFound();

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased flex flex-col" dir="rtl">
      <SiteNavbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-7">
        <div className="flex items-center gap-2 text-xs text-[#9A9AB0]">
          <Link href="/blog" className="hover:text-[#C8FF2E] font-bold">
            المدونة
          </Link>
          <span>/</span>
          <span className="text-[#C8FF2E] font-bold">{article.category}</span>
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
              href="/start"
              className="min-h-[44px] px-5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <span>أنشئ بروفايلك في 30 ثانية</span>
              <ArrowUpLeftIcon size={14} />
            </Link>
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
