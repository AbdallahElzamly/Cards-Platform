import type { Metadata } from 'next';
import Link from 'next/link';
import { getIsAuthenticated } from '@/lib/auth-status';
import { KUWI_FOUNDER_EMAIL } from '@/lib/brand-config';
import SiteNavbar from '@/components/ui/SiteNavbar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'سياسة الخصوصية | KUWI',
  description: 'سياسة الخصوصية وحماية البيانات لمنصة كروت KUWI الذكية في مصر، وتفاصيل نموذج التواصل وطلب الحذف.',
};

export default async function PrivacyPage() {
  const isAuthenticated = await getIsAuthenticated();

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar activePath="/privacy" isAuthenticated={isAuthenticated} />

      <main className="px-4 sm:px-6 py-10 sm:py-16">
        <article className="max-w-3xl mx-auto kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-6">
          <header className="border-b border-white/10 pb-5">
            <span className="inline-block px-3 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold mb-3">
              آخر تحديث: 29 نوفمبر 2026
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white">سياسة الخصوصية</h1>
            <p className="text-xs sm:text-sm text-[#C8C8D6] mt-2 leading-relaxed">
              بنوضحلك هنا بكل شفافية إيه البيانات اللي بتتجمع على منصة <strong className="text-white">KUWI</strong>، وليه، ومدة الاحتفاظ بيها، وإزاي تقدر تطلب حذفها في أي وقت.
            </p>
          </header>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex flex-col gap-2">
            <div className="text-xs font-black text-[#C8FF2E]">ملخص سريع بالبلدي</div>
            <ul className="space-y-1.5 text-xs text-[#C8C8D6] list-disc pr-4 leading-relaxed">
              <li>إحنا مش بنبيع بياناتك ولا بنشاركها مع شركات إعلانات أبداً.</li>
              <li>لما زائر يكتب رقمه في كارتك، الرقم بيوصلك إنت لوحدك عشان ترد عليه.</li>
              <li>في أي وقت تحب تمسح بياناتك أو تقفل حسابك، بننفذ طلبك خلال 7–14 يوم عمل بالكتير.</li>
            </ul>
          </div>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">1. المتحكم في البيانات (Data Controller)</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              المتحكم المسؤول عن معالجة البيانات على هذه المنصة هو: <strong className="text-white">KUWI — جمهورية مصر العربية</strong>. للتواصل المباشر بخصوص الخصوصية على البريد:
              <br />
              <a
                href={`mailto:${KUWI_FOUNDER_EMAIL}`}
                dir="ltr"
                className="inline-block mt-1 font-mono text-[#C8FF2E] underline break-words"
              >
                {KUWI_FOUNDER_EMAIL}
              </a>
              .
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">2. البيانات التي يجمعها نموذج التواصل على البطاقة (Lead Form)</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              لما زائر يفتح بطاقة شخص أو شركة على KUWI ويختار يسيب بياناته في نموذج «سيب رقمك»، إحنا بنجمع فقط:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-[#C8C8D6] list-disc pr-5">
              <li>
                <strong className="text-white">الاسم ورقم الموبايل</strong> (وحقل ملاحظة اختياري لو الزائر كتبه بنفسه).
              </li>
              <li>بيانات تقنية مؤقتة لمنع الإزعاج والسبام (مثل حماية معدل الإرسال بدون تتبع إعلاني خارجي).</li>
            </ul>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">3. سبب جمع البيانات واستخدامها</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              تُجمع بيانات الاسم ورقم الموبايل لغرض واحد محدد: <strong className="text-white">توصيلها لصاحب البطاقة الذي تواصلت معه عشان يقدر يرد عليك ويتواصل معاك مباشرة</strong>، بالإضافة لحماية المنصة من الرسائل الآلية المزعجة. KUWI لا تبيع بياناتك ولا تشاركها مع معلنين أو وسطاء بيانات أبداً.
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">4. مدة الاحتفاظ بالبيانات (Retention)</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              تظل بيانات نموذج التواصل محفوظة في لوحة تحكم صاحب البطاقة طالما البطاقة وحساب صاحبها نشطين، أو لحد ما صاحب البطاقة يحذفها أو لحد ما يوصّلنا طلب حذف منك. سجلات الحماية من السبام بتتمسح تلقائياً بعد فترة زمنية قصيرة.
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">5. كيفية طلب حذف بياناتك (Deletion Request)</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              يحق لك في أي وقت تطلب الاطلاع على بياناتك أو تصحيحها أو حذفها نهائياً. ابعتلنا رسالة فيها رقم موبايلك ورابط البطاقة عبر{' '}
              <a
                href={`mailto:${KUWI_FOUNDER_EMAIL}?subject=${encodeURIComponent('طلب حذف بيانات شخصية - KUWI')}`}
                className="text-[#C8FF2E] underline font-bold"
              >
                البريد الإلكتروني
              </a>{' '}
              أو من خلال{' '}
              <Link href="/contact" className="text-[#C8FF2E] underline font-bold">
                صفحة تواصل معنا
              </Link>
              ، وهيتم تنفيذ الحذف والتأكيد عليك خلال 7 إلى 14 يوم عمل كحد أقصى.
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">6. بيانات الحسابات وملفات التخزين المحلية</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              لأصحاب الكروت المسجلين: بنحفظ البريد الإلكتروني وبيانات البطاقة اللي بتختار تعرضها، وبنستخدم كوكيز أساسية لتسجيل الدخول وحفظ حالة الكارت للفتح بدون إنترنت (PWA) على متصفحك.
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#C8FF2E]">7. إحصائيات المسح والموقع التقريبي (Scan Geo-Analytics)</h2>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              عند لمس أو مسح أي كارت KUWI (شخصي، أعمال، فرق مبيعات، أو تقييمات)، بنسجّل فقط وقت المسح، نوع الجهاز، مصدر المسح (NFC أو QR)، والموقع التقريبي (المدينة والمنطقة والدولة) من ترويسات الشبكة (Cloudflare) لإظهار إحصائيات التفاعل لصاحب الكارت. <strong className="text-white">لا نطلب إذن الموقع (GPS) ولا نجمع موقعك الدقيق ولا نخزّن عنوان IP الخام أبداً.</strong>
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
