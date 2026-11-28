import type { Metadata } from 'next';
import Link from 'next/link';
import { getIsAuthenticated } from '@/lib/auth-status';
import { getKuwiOrderHref, getKuwiWhatsAppDigits, KUWI_FOUNDER_EMAIL } from '@/lib/brand-config';
import SiteNavbar from '@/components/ui/SiteNavbar';
import { WhatsAppIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'تواصل معنا | KUWI',
  description: 'تواصل مع فريق KUWI في مصر لطلبات الكروت الذكية، دعم التجار، الضمان والاسترجاع، أو طلبات حذف البيانات.',
};

export default async function ContactPage() {
  const isAuthenticated = await getIsAuthenticated();
  const whatsappDigits = getKuwiWhatsAppDigits();
  const supportWhatsapp = getKuwiOrderHref(
    'أهلاً فريق KUWI، محتاج مساعدة بخصوص منصة KUWI.',
    'استفسار عبر صفحة تواصل معنا — KUWI'
  );

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar activePath="/contact" isAuthenticated={isAuthenticated} />

      <main className="px-4 sm:px-6 py-10 sm:py-16">
        <div className="max-w-3xl mx-auto flex flex-col gap-6">
          <div className="kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-4">
            <span className="inline-block self-start px-3 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold">
              KUWI — جمهورية مصر العربية
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white">تواصل مع فريق KUWI</h1>
            <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
              سواء عندك استفسار قبل الطلب، محتاج تفعيل حساب شركة أو مطعم، عايز تستخدم ضمان الـ 365 يوم، أو عايز تطلب حذف بيانات شخصية — تقدر تكلمنا مباشرة على القنوات الرسمية تحت.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-[#C8FF2E] mb-1">واتساب الطلبات والدعم السريع</h2>
                <p className="text-xs text-[#C8C8D6] leading-relaxed mb-3">
                  مواعيد الرد: يومياً من 10 صباحاً حتى 10 مساءً بتوقيت القاهرة.
                </p>
                {whatsappDigits && (
                  <p className="text-xs font-mono text-white" dir="ltr">
                    +{whatsappDigits}
                  </p>
                )}
              </div>
              <a
                href={supportWhatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-4 py-3 kuwi-cta-lime rounded-2xl text-xs sm:text-sm inline-flex items-center justify-center gap-2"
              >
                <WhatsAppIcon size={17} />
                <span>تواصل عبر واتساب</span>
              </a>
            </div>

            <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-[#C8FF2E] mb-1">البريد الإلكتروني الرسمي</h2>
                <p className="text-xs text-[#C8C8D6] leading-relaxed mb-3">
                  للشراكات، عقود الشركات، استفسارات الفواتير، وطلبات الخصوصية وحذف البيانات:
                </p>
                <p className="text-xs font-mono text-white break-all" dir="ltr">
                  {KUWI_FOUNDER_EMAIL}
                </p>
              </div>
              <a
                href={`mailto:${KUWI_FOUNDER_EMAIL}?subject=${encodeURIComponent('تواصل مع KUWI')}`}
                className="min-h-[48px] px-4 py-3 kuwi-cta-violet rounded-2xl text-xs sm:text-sm inline-flex items-center justify-center"
              >
                إرسال رسالة بريد إلكتروني
              </a>
            </div>
          </div>

          <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-3">
            <h2 className="text-sm font-black text-white">روابط مهمة قبل التواصل</h2>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/refund"
                className="min-h-[44px] px-4 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8FF2E] inline-flex items-center"
              >
                شروط ضمان 365 يوم والاسترجاع
              </Link>
              <Link
                href="/privacy"
                className="min-h-[44px] px-4 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8C8D6] inline-flex items-center"
              >
                طلب حذف بيانات أو الخصوصية
              </Link>
              <Link
                href="/terms"
                className="min-h-[44px] px-4 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8C8D6] inline-flex items-center"
              >
                الشروط والأحكام
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
