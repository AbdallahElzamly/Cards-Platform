import type { Metadata } from 'next';
import Link from 'next/link';
import { getIsAuthenticated } from '@/lib/auth-status';
import { getKuwiOrderHref } from '@/lib/brand-config';
import SiteNavbar from '@/components/ui/SiteNavbar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'سياسة الاستبدال والاسترجاع — ضمان 365 يوم | KUWI',
  description: 'شروط ضمان KUWI المكتوبة لمدة 365 يوم، الاستبدال، الاسترجاع، وتحديد الطرف المتحمل لمصاريف شحن الإرجاع.',
};

export default async function RefundPage() {
  const isAuthenticated = await getIsAuthenticated();
  const refundWhatsApp = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أقدم طلب استبدال أو استرجاع ضمن ضمان 365 يوم.',
    'طلب استرجاع أو استبدال — ضمان 365 يوم'
  );

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar activePath="/refund" isAuthenticated={isAuthenticated} />

      <main className="px-4 sm:px-6 py-10 sm:py-16">
        <article className="max-w-3xl mx-auto kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-6">
          <header className="border-b border-white/10 pb-5">
            <span className="inline-block px-3 py-1 rounded-full bg-[#C8FF2E] text-[#0B0B0F] text-xs font-black mb-3">
              ضمان KUWI المكتوب • 365 يوم
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white">سياسة الاستبدال والاسترجاع</h1>
            <p className="text-xs sm:text-sm text-[#C8C8D6] mt-2 leading-relaxed">
              كل شروط ضمان الـ 365 يوم مكتوبة بوضوح هنا عشان حقك يكون مضمون قبل ما تشتري ومن غير أي شروط مخفية.
            </p>
          </header>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">1. مدة الضمان وشروط الاستفادة</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              يسري ضمان KUWI لمدة <strong className="text-white">365 يوماً ميلادياً</strong> تبدأ من تاريخ استلامك الفعلي للطلب داخل مصر. يشمل الضمان حقك في استبدال الكارت أو استرداد قيمته وفق الحالات الموضحة أدناه، بشرط وجود بيانات الطلب (رقم الموبايل أو كود الكارت).
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">2. مين بيدفع مصاريف شحن الرجوع؟ (مكتوب بوضوح)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="p-4 rounded-2xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/35">
                <h3 className="text-sm font-black text-[#C8FF2E] mb-1.5">أولاً: عيب صناعة أو تلف تقني</h3>
                <p className="text-xs text-[#E4E4EE] leading-relaxed">
                  لو الكارت فيه عيب تصنيع، أو شريحة الـ NFC توقفت عن الاستجابة، أو رمز الـ QR غير مقروء، أو وصلك منتج مختلف عن طلبك: <strong className="text-white">شركة KUWI تتحمل مصاريف شحن الإرجاع وإرسال البديل بالكامل</strong>.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/15">
                <h3 className="text-sm font-black text-white mb-1.5">ثانياً: استرجاع بدون عيب صناعة</h3>
                <p className="text-xs text-[#C8C8D6] leading-relaxed">
                  لو الكارت شغال تمام والعميل حابب يرجّعه لأي سبب تاني خلال مدة الـ 365 يوم: <strong className="text-white">العميل هو اللي يتحمل تكلفة شحن الرجوع لشركة الشحن</strong>، وبيتم استرداد ثمن المنتج بعد استلامه ومطابقته.
                </p>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">3. طريقة ومدة رد المبلغ</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              بعد استلام الكارت المرتجع وفحصه (في حالة الاسترجاع)، بيتم تحويل قيمة الكارت كاملة خلال <strong className="text-white">5 إلى 10 أيام عمل</strong> عبر InstaPay أو فودافون كاش أو التحويل البنكي حسب وسيلة الدفع المناسبة لك. عند الاسترجاع، يتم إيقاف رابط الكارت القديم من لوحة النظام.
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">4. الاستثناءات</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              لا يشمل الاستبدال المجاني حالات الكسر المتعمد أو الحرق أو تعريض الكارت لمواد كيميائية تتلف البلاستيك، وإن أمكن توفير كارت بديل بسعر رمزي.
            </p>
          </section>

          <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row gap-3">
            <a
              href={refundWhatsApp}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-6 py-3 kuwi-cta-lime rounded-2xl text-sm inline-flex items-center justify-center"
            >
              تقديم طلب استرجاع أو استبدال
            </a>
            <Link
              href="/contact"
              className="min-h-[48px] px-6 py-3 kuwi-glass-interactive rounded-2xl text-sm font-bold text-white inline-flex items-center justify-center"
            >
              بيانات التواصل كاملة
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
