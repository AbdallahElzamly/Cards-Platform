import type { Metadata } from 'next';
import Link from 'next/link';
import { getIsAuthenticated } from '@/lib/auth-status';
import SiteNavbar from '@/components/ui/SiteNavbar';
import { BLOG_ARTICLES, BLOG_TOPICS_ROADMAP } from '@/lib/blog-articles';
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

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar
        activePath="/blog"
        isAuthenticated={isAuthenticated}
        ctaHref="/google-reviews"
        ctaLabel="شوف باقات الكروت"
      />

      <main className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-5xl mx-auto flex flex-col gap-12">
          <header className="max-w-3xl flex flex-col gap-4">
            <span className="self-start inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold">
              <SparklesIcon size={14} />
              <span>مدونة KUWI • أدلة عملية لأصحاب المشاريع في مصر</span>
            </span>
            <h1 className="text-3xl sm:text-5xl font-black leading-tight text-white" style={{ textWrap: 'balance' }}>
              كلام عملي يزوّد ثقة عملاء مكانك{' '}
              <span className="text-[#C8FF2E]">من غير تعقيد</span>
            </h1>
            <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
              مقالات مكتوبة لأصحاب الكافيهات والمطاعم والعيادات والصالونات في مصر: إزاي تستخدم كروت NFC + QR بذكاء، وتجمع تقييمات صادقة على جوجل ماب مع التزام كامل بالسياسات.
            </p>
          </header>

          {/* Published Full Articles */}
          <section aria-labelledby="published-articles-heading" className="flex flex-col gap-5">
            <h2 id="published-articles-heading" className="text-xl sm:text-2xl font-black text-white">
              أدلة كاملة تقدر تطبقها النهاردة
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {BLOG_ARTICLES.map((article) => (
                <article
                  key={article.slug}
                  className="kuwi-glass-interactive rounded-3xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/25 text-[#C8FF2E]">
                        {article.audience}
                      </span>
                      <span className="text-[#9A9AB0]">{article.readTimeMinutes} دقائق قراءة</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-white leading-snug">
                      {article.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>

                  <Link
                    href={`/blog/${article.slug}`}
                    className="min-h-[44px] px-4 py-2.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-1.5 self-start"
                  >
                    <span>اقرأ المقال كامل</span>
                    <ArrowUpLeftIcon size={15} />
                  </Link>
                </article>
              ))}
            </div>
          </section>

          {/* Upcoming 17 Roadmap Topics */}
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
                <span>كارت KUWI NFC + QR بيوصلك مبرمج ومربوط بصفحتك بضمان 365 يوم.</span>
              </p>
            </div>
            <Link
              href="/google-reviews"
              className="min-h-[48px] px-6 py-3 kuwi-cta-lime rounded-2xl text-sm inline-flex items-center justify-center gap-2 shrink-0"
            >
              <span>استكشف كارت تقييمات جوجل</span>
              <ArrowUpLeftIcon size={16} />
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
