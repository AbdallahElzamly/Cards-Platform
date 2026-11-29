import type { Metadata } from 'next';
import Link from 'next/link';
import SiteNavbar from '@/components/ui/SiteNavbar';
import SiteFooter from '@/components/ui/SiteFooter';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { STATIC_BLOG_ARTICLES } from '@/lib/blog-content';
import { BlogPostRecord } from '@/types/smart-cards';
import { ArrowUpLeftIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'مدونة KUWI | نصائح الشغل والبطاقات الذكية',
  description:
    'مقالات وأدلة عملية بالعامية المصرية عن إدارة العلاقات مع العملاء، استخدام NFC و QR، وتجربة العملاء.',
};

export default async function BlogIndexPage() {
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
    ...STATIC_BLOG_ARTICLES,
  ];

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased flex flex-col" dir="rtl">
      <SiteNavbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-8">
        <header className="flex flex-col gap-3 max-w-3xl">
          <span className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-xs font-bold text-[#C8FF2E]">
            مدونة KUWI • بالعامية المصرية
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            أفكار وأدلة عملية لنجاح شغلك وتواصلك الرقمي
          </h1>
          <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
            محتوى عربي عملي يركز على تحويل كل مقابلة لفرصة شغل حقيقية وتنظيم متابعة عملاءك بسهولة.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                <h2 className="text-lg font-black text-white group-hover:text-[#C8FF2E] transition leading-snug">
                  {post.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed line-clamp-3">
                  {post.excerpt}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs font-bold text-[#C8FF2E] pt-2 border-t border-white/10">
                <span>اقرأ المقال</span>
                <ArrowUpLeftIcon size={15} />
              </div>
            </Link>
          ))}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
