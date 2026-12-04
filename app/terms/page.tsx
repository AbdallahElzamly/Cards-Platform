import type { Metadata } from 'next';
import Link from 'next/link';
import { getIsAuthenticated } from '@/lib/auth-status';
import SiteNavbar from '@/components/ui/SiteNavbar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'الشروط والأحكام | KUWI',
  description: 'الشروط والأحكام المنظمة لاستخدام كروت KUWI الذكية (NFC + QR) والمنصة الرقمية في مصر.',
};

export default async function TermsPage() {
  const isAuthenticated = await getIsAuthenticated();

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar activePath="/terms" isAuthenticated={isAuthenticated} />

      <main className="px-4 sm:px-6 py-10 sm:py-16">
        <article className="max-w-3xl mx-auto kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-6">
          <header className="border-b border-white/10 pb-5">
            <span className="inline-block px-3 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold mb-3">
              آخر تحديث: 29 نوفمبر 2026
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white">الشروط والأحكام</h1>
            <p className="text-xs sm:text-sm text-[#C8C8D6] mt-2 leading-relaxed">
              باستخدامك موقع ومنصة <strong className="text-white">KUWI</strong> أو طلبك لأي من كروت KUWI الذكية (NFC + QR)، فأنت بتوافق على الشروط المكتوبة هنا.
            </p>
          </header>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">1. طبيعة المنتج والخدمة</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              تقدم KUWI (مقرها جمهورية مصر العربية) كروت ذكية مطبوعة بتقنية NFC + QR للأفراد والشركات وفرق المبيعات وتقييمات الأنشطة التجارية، بالإضافة للوحة تحكم رقمية لتعديل الروابط والبيانات وإعدادات الخصوصية وإحصائيات المسح التقريبية (المدينة/المنطقة بدون GPS).
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">2. حسابك واستخدامك المشروع</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              أنت مسؤول عن صحة البيانات والأرقام والروابط اللي بتضيفها على كارتك، وعن الحفاظ على كلمة سر حسابك. ممنوع استخدام الكارت أو المنصة في انتحال صفة، أو إرسال سبام، أو نشر روابط ضارة أو مخالفة للقانون المصري أو سياسات المنصات التابع لها الرابط. يحق لـ KUWI إيقاف أي كارت يخالف الشروط أو يُبلَّغ عنه كبطاقة مسروقة أو مفقودة لحماية أصحاب الحسابات.
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">3. المنصات الخارجية والتقييمات</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              منصة KUWI غير تابعة لشركة Google أو Meta أو WhatsApp أو Apple. في حالة كروت تقييمات جوجل، يفتح الكارت نموذج التقييم الرسمي مباشرة بدون فلترة أو اختيار مسبق للنجوم، ويلتزم العميل بسياسات المنصة المستهدفة دون أي وعود بترتيب محدد في نتائج البحث.
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">4. الأسعار والضمان والاسترجاع</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              تُدفع قيمة الكارت مرة واحدة وفق الباقة المختارة دون اشتراك سنوي إجباري للميزات الأساسية المعلنة. تخضع كل الطلبات لضمان KUWI لمدة 365 يوم حسب المكتوب تفصيلياً في{' '}
              <Link href="/refund" className="text-[#C8FF2E] underline font-bold">
                سياسة الاستبدال والاسترجاع
              </Link>
              .
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">5. حدود المسؤولية والقانون المطبق</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              نبذل أقصى جهد لاستقرار المنصة، ولا نتحمل مسؤولية أعطال شبكات الاتصالات أو تغيّر سياسات طرف ثالث. وفي جميع الأحوال لا تتجاوز مسؤولية KUWI المباشرة قيمة الطلب المدفوع من العميل. تخضع هذه الشروط لقوانين جمهورية مصر العربية، وتوضح{' '}
              <Link href="/privacy" className="text-[#C8FF2E] underline font-bold">
                سياسة الخصوصية
              </Link>{' '}
              كيفية تعاملنا مع البيانات، كما يمكنك مراسلتنا عبر{' '}
              <Link href="/contact" className="text-[#C8FF2E] underline font-bold">
                صفحة التواصل
              </Link>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
