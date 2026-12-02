import type { Metadata } from 'next';
import Link from 'next/link';
import SiteNavbar from '@/components/ui/SiteNavbar';
import SiteFooter from '@/components/ui/SiteFooter';
import { getIsAuthenticated } from '@/lib/auth-status';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { STATIC_BLOG_ARTICLES } from '@/lib/blog-content';
import { BLOG_ARTICLES, BLOG_TOPICS_ROADMAP } from '@/lib/blog-articles';
import { BlogPostRecord } from '@/types/smart-cards';
import { ArrowUpLeftIcon, CheckIcon, SparklesIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'مدونة KUWI | أدلة عملية لكروت التقييمات والـ NFC في مصر',
  description:
    'مقالات وأدلة عملية بالمصري لأصحاب الكافيهات والمطاعم والعيادات والصالونات عن كروت NFC + QR وسياسات تقييمات جوجل.',
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    siteName: 'KUWI',
    title: 'مدونة KUWI | أدلة عملية لأصحاب الكافيهات والمطاعم والعيادات',
    description:
      'افهم الفرق بين NFC وQR، وقواعد تقييمات جوجل الرسمية، وأفضل جمل الكاشير لجمع تقييمات حقيقية.',
  },
};

export default async function BlogIndexPage() {
  const isAuthenticated = await getIsAuthenticated();
  const upcomingTopics = BLOG_TOPICS_ROADMAP.filter((t) => !t.slug);

  let publishedDbPosts: BlogPostRecord[] = [];
  try {
    const { data, error } = await supabaseAdmin
      .from('blog_posts')
      .select('id, slug, title, excerpt, content_markdown, category, status, published_at, created_at')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(24);
    if (!error && data) {
      publishedDbPosts = data as BlogPostRecord[];
    }
  } catch {
    // Graceful fallback before blog_posts migration is applied
  }

  const combined = [
    ...publishedDbPosts.map((p) => ({
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      category: p.category,
      publishedAt: (p.published_at || p.created_at).slice(0, 10),
      readTimeAr: 'مقال منشور',
    })),
    ...BLOG_ARTICLES.map((a) => ({
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt,
      category: a.audience,
      publishedAt: a.publishedAt,
      readTimeAr: `${a.readTimeMinutes} دقائق قراءة`,
    })),
    ...STATIC_BLOG_ARTICLES,
  ];

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased flex flex-col" dir="rtl">
      <SiteNavbar
        activePath="/blog"
        isAuthenticated={isAuthenticated}
        ctaHref="/start"
        ctaLabel="أنشئ بروفايلك مجاناً"
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-10">
        <header className="flex flex-col gap-3 max-w-3xl">
          <span className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-xs font-bold text-[#C8FF2E]">
            <SparklesIcon size={14} />
            <span>مدونة KUWI • أدلة عملية بالعامية المصرية</span>
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            كلام عملي يزوّد ثقة عملاء مكانك{' '}
            <span className="text-[#C8FF2E]">من غير تعقيد</span>
          </h1>
          <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
            مقالات مكتوبة لأصحاب الكافيهات والمطاعم والعيادات والصالونات وفرق المبيعات في مصر: إزاي تستخدم كروت NFC + QR بذكاء وتلتزم بكل السياسات.
          </p>
        </header>

        <section aria-labelledby="published-articles-heading" className="flex flex-col gap-5">
          <h2 id="published-articles-heading" className="text-xl sm:text-2xl font-black text-white">
            أدلة كاملة تقدر تطبقها النهاردة
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {combined.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${encodeURIComponent(post.slug)}`}
                className="kuwi-glass-interactive rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 group"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED]/25 text-[#C8FF2E]">
                      {post.category}
                    </span>
                    <span className="text-[#9A9AB0]">{post.readTimeAr}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-white group-hover:text-[#C8FF2E] transition leading-snug">
                    {post.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed line-clamp-3">
                    {post.excerpt}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs font-bold text-[#C8FF2E] pt-2 border-t border-white/10">
                  <span>اقرأ المقال كامل</span>
                  <ArrowUpLeftIcon size={15} />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="roadmap-heading" className="flex flex-col gap-5 border-t border-white/10 pt-10">
          <div className="max-w-2xl">
            <h2 id="roadmap-heading" className="text-xl sm:text-2xl font-black text-white mb-1">
              خطة الموضوعات القادمة ({upcomingTopics.length} دليل متخصص)
            </h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6]">
              بننشر تباعاً أدلة مخصصة لكل نشاط — من سكريبت الكاشير لإدارة عهدة مناديب المبيعات.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {upcomingTopics.map((topic) => (
              <div
                key={topic.number}
                className="kuwi-glass rounded-2xl p-4 sm:p-5 flex items-start gap-3"
              >
                <span className="w-7 h-7 rounded-lg bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] font-mono text-xs font-black flex items-center justify-center shrink-0">
                  {topic.number}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-bold text-white leading-snug mb-1">
                    {topic.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9A9AB0]">
                    <span className="text-[#C8FF2E]">{topic.audience}</span>
                    <span>•</span>
                    <span>{topic.outline.slice(0, 2).join(' — ')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="kuwi-glass border-[#C8FF2E]/40 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex flex-col gap-2">
            <h2 className="text-lg sm:text-2xl font-black text-white">
              عايز تبدأ في مكانك بأسهل خطوة؟
            </h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] flex items-center gap-2">
              <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
              <span>ابدأ بروفايلك الرقمي مجاناً في 30 ثانية أو اطلب كارت KUWI NFC + QR.</span>
            </p>
          </div>
          <Link
            href="/start"
            className="min-h-[48px] px-6 py-3 kuwi-cta-lime rounded-2xl text-sm inline-flex items-center justify-center gap-2 shrink-0"
          >
            <span>أنشئ بروفايلك مجاناً</span>
            <ArrowUpLeftIcon size={16} />
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
