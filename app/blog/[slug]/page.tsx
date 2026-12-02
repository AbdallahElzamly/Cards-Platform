import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getIsAuthenticated } from '@/lib/auth-status';
import SiteNavbar from '@/components/ui/SiteNavbar';
import { BLOG_ARTICLES, getBlogArticleBySlug } from '@/lib/blog-articles';
import { ArrowUpLeftIcon, CheckIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return BLOG_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) {
    return {
      title: 'المقال غير موجود | مدونة KUWI',
    };
  }
  return {
    title: article.metaTitle,
    description: article.metaDescription,
    openGraph: {
      type: 'article',
      locale: 'ar_EG',
      siteName: 'KUWI',
      title: article.metaTitle,
      description: article.metaDescription,
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  const isAuthenticated = await getIsAuthenticated();

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar
        activePath="/blog"
        isAuthenticated={isAuthenticated}
        ctaHref={article.ctaHref}
        ctaLabel="شوف باقات KUWI"
      />

      <main className="px-4 sm:px-6 py-10 sm:py-16">
        <article className="max-w-3xl mx-auto flex flex-col gap-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9AB0]">
            <Link href="/blog" className="text-[#C8FF2E] font-bold hover:underline min-h-[44px] inline-flex items-center">
              ← كل مقالات المدونة
            </Link>
            <span>/</span>
            <span>{article.audience}</span>
            <span>•</span>
            <span>{article.readTimeMinutes} دقائق قراءة</span>
          </div>

          <header className="flex flex-col gap-4 border-b border-white/10 pb-6">
            <h1 className="text-2xl sm:text-4xl font-black text-white leading-snug" style={{ textWrap: 'balance' }}>
              {article.title}
            </h1>
            <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
              {article.intro}
            </p>
          </header>

          <div className="flex flex-col gap-7">
            {article.sections.map((section) => (
              <section key={section.heading} className="kuwi-glass rounded-3xl p-5 sm:p-7 flex flex-col gap-3.5">
                <h2 className="text-lg sm:text-xl font-black text-[#C8FF2E]">
                  {section.heading}
                </h2>
                {section.paragraphs.map((p) => (
                  <p key={p} className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                    {p}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="space-y-2.5 pt-1">
                    {section.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5 text-xs sm:text-sm text-white leading-relaxed">
                        <CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.callout && (
                  <div className="mt-2 p-4 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/45 text-xs text-[#C8C8D6] leading-relaxed">
                    {section.callout}
                  </div>
                )}
              </section>
            ))}
          </div>

          <footer className="kuwi-glass border-[#C8FF2E]/45 rounded-3xl p-6 sm:p-8 flex flex-col gap-4">
            <h2 className="text-lg sm:text-2xl font-black text-white">{article.ctaTitle}</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">{article.ctaBody}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href={article.ctaHref}
                className="min-h-[48px] px-6 py-3 kuwi-cta-lime rounded-2xl text-sm inline-flex items-center justify-center gap-2"
              >
                <span>{article.ctaLabel}</span>
                <ArrowUpLeftIcon size={16} />
              </Link>
              <Link
                href="/blog"
                className="min-h-[48px] px-5 py-3 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] hover:text-white inline-flex items-center justify-center"
              >
                العودة للمدونة
              </Link>
            </div>
          </footer>
        </article>
      </main>
    </div>
  );
}
