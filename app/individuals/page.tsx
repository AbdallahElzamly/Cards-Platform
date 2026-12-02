import type { Metadata } from 'next';
import Link from 'next/link';
import { getIsAuthenticated } from '@/lib/auth-status';
import { getKuwiOrderHref } from '@/lib/brand-config';
import SiteNavbar from '@/components/ui/SiteNavbar';
import NfcTapGuide from '@/components/marketing/NfcTapGuide';
import {
  ArrowUpLeftIcon,
  CheckIcon,
  DownloadIcon,
  InstagramIcon,
  LinkedInIcon,
  PhoneIcon,
  ShieldIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'كارت الأعمال الذكي للأفراد من KUWI — رقمك بيتحفظ في ثانية بلمسة NFC أو QR',
  description:
    'استبدل الكروت الورقية بكارت KUWI الذكي (NFC + QR): شغال بـ NFC على iPhone XR+ وأندرويد الداعم، ومعاه QR لكاميرا الموبايلات التانية بدون اشتراك سنوي، وضمان 365 يوم.',
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    siteName: 'KUWI',
    title: 'كارت KUWI الشخصي الذكي للأفراد والمهنيين في مصر',
    description:
      'شارك رقمك وواتسابك وحساباتك في ثانية بلمسة واحدة — بتدفع 300 ج.م مرة واحدة بس وبضمان سنة كاملة.',
  },
};

export default async function IndividualsLandingPage() {
  const isAuthenticated = await getIsAuthenticated();

  const orderSingle = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أطلب الكارت الشخصي الذكي للأفراد + هدية التفعيل الفوري (300 ج.م).',
    'طلب الكارت الشخصي للأفراد'
  );
  const orderVip = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أطلب باقة المحترفين VIP (كارتين KUWI NFC + QR + تصميم مخصص وتجهيز البروفايل بالكامل — 600 ج.م).',
    'طلب باقة المحترفين VIP للأفراد'
  );

  const perfectFor = [
    'المهندسين والاستشاريين',
    'الأطباء وأصحاب العيادات',
    'مستشاري العقارات والمبيعات',
    'أصحاب الشركات والمديرين',
    'المحامين والمحاسبين',
    'صنّاع المحتوى والمستقلين',
  ];

  const slabs = [
    {
      name: 'الكارت الشخصي الذكي',
      badge: 'بداية قوية للأبد',
      price: '300',
      unit: 'ج.م دفعة واحدة للأبد',
      featured: false,
      href: orderSingle,
      items: [
        '1 كارت KUWI الذكي (NFC + QR على الضهر) مطبوع باسمك',
        'صفحة ويب سريعة بزر حفظ جهة الاتصال (.vcf) تشتغل على آيفون وأندرويد',
        'رقمين موبايل + واتساب + كل حساباتك + انستاباي وفودافون كاش',
        'هدية التفعيل الفوري: بروفايلك شغال بالرابط وQR من قبل الشحن ما يوصلك',
        'أوضاع خصوصية بضغطة زر (عمل / اجتماعي) + وضع استرداد الكارت المفقود',
        'ضمان KUWI الذهبي: 365 يوم استبدال أو استرداد كامل',
      ],
    },
    {
      name: 'باقة المحترفين VIP',
      badge: 'الأكثر اختياراً • قيمة مضاعفة',
      price: '600',
      unit: 'ج.م دفعة واحدة للأبد',
      featured: true,
      href: orderVip,
      items: [
        '2 كارت KUWI الذكية (كارت في محفظتك + كارت احتياطي في العربية أو المكتب مربوطين ببعض)',
        'هدية التصميم المخصص: فريقنا بيصمم الكارت بشعارك وهويتك الخاصة مجاناً',
        'هدية التجهيز الكامل (Done-For-You): بنملى كل أرقامك وروابطك وبورتفوليوك عنك بالكامل',
        'هدية اصطياد العملاء: فورم على بطاقتك، اللي بيقابلك يسيب رقمه وانت تلاقيه في لوحتك وتنزّله Excel',
        'بنفعّل بطاقتك بنفسنا بعد تأكيد الطلب + تعديل بياناتك مدى الحياة بدون اشتراك',
        'ضمان KUWI الذهبي: 365 يوم استبدال أو استرداد كامل',
      ],
    },
  ];

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar
        activePath="/individuals"
        isAuthenticated={isAuthenticated}
        ctaHref={isAuthenticated ? '/dashboard' : '/auth/login?mode=signup'}
        ctaLabel={isAuthenticated ? 'لوحة التحكم' : 'ابدأ بطاقتك مجاناً'}
      />

      <main>
        <section className="pt-12 pb-20 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 flex flex-col gap-5">
              <span className="self-start px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C8FF2E] text-xs font-bold">
                أغلب الكروت الورقية بتضيع في أول أسبوع — كارت واحد يكفيك للأبد
              </span>
              <h1 className="text-3xl sm:text-5xl font-black leading-tight text-white" style={{ textWrap: 'balance' }}>
                انطباعك الأول في الشغل يستاهل كارت{' '}
                <span className="text-[#C8FF2E]">يحفظ رقمك في ثانيتين</span>
              </h1>
              <p className="text-base text-[#C8C8D6] leading-relaxed">
                مع <strong className="text-white">كارت KUWI الشخصي (NFC + QR)</strong>، عميلك يقرّب الكارت من موبايله أو يصوّر الـ QR، فصفحتك تفتح فوراً بزر حفظ جهة الاتصال بدون ما يحمّل تطبيقات وبدون ما تدفع اشتراك سنوي.
              </p>

              {/* ONE Dominant Hero CTA */}
              <div className="pt-2">
                <a
                  href="#pricing"
                  className="min-h-[54px] px-8 py-3.5 kuwi-cta-lime text-base rounded-2xl inline-flex items-center justify-center gap-2"
                >
                  <span>شوف الباقات واطلب كارتك</span>
                  <ArrowUpLeftIcon size={18} />
                </a>
              </div>
            </div>

            {/* Demo Executive Card */}
            <div className="lg:col-span-5 kuwi-glass border-[#7C3AED]/45 rounded-3xl p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between text-xs text-[#C8C8D6]">
                <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/25 text-[#C8FF2E] font-bold">
                  نموذج تجريبي (Demo)
                </span>
                <Link href="/auth/login?mode=signup" className="text-[#C8FF2E] underline font-bold min-h-[44px] inline-flex items-center">
                  جرّب تصمّم بطاقتك مجاناً ↗
                </Link>
              </div>
              <div className="text-center py-2">
                <div className="w-16 h-16 rounded-full bg-[#7C3AED] text-white font-black text-xl mx-auto mb-3 flex items-center justify-center">
                  م
                </div>
                <div className="text-lg font-black text-white">محمد طارق (مثال)</div>
                <div className="text-xs text-[#C8C8D6]">مستشار تطوير أعمال</div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="min-h-[44px] py-3 px-4 bg-[#C8FF2E] text-[#0B0B0F] rounded-xl text-xs font-bold flex items-center justify-center gap-2">
                  <DownloadIcon size={15} />
                  <span>حفظ جهة الاتصال (.vcf)</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#C8C8D6]">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <span>اتصال 1 و 2</span>
                    <PhoneIcon size={14} className="text-[#C8FF2E]" />
                  </div>
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <span>واتساب</span>
                    <WhatsAppIcon size={14} className="text-emerald-400" />
                  </div>
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <span>LinkedIn</span>
                    <LinkedInIcon size={14} className="text-[#A78BFA]" />
                  </div>
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <span>Instagram</span>
                    <InstagramIcon size={14} className="text-[#A78BFA]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-5xl mx-auto text-center">
            <h2 className="text-lg font-black text-white mb-5">مصممة للناس اللي أول انطباع ليهم بيفرق في شغلهم</h2>
            <div className="flex flex-wrap justify-center gap-2.5">
              {perfectFor.map((role) => (
                <span
                  key={role}
                  className="px-4 py-2 rounded-full kuwi-glass text-xs sm:text-sm font-medium text-[#C8C8D6]"
                >
                  ✓ {role}
                </span>
              ))}
            </div>
          </div>
        </section>

        <NfcTapGuide heading="تقرّب الكارت من موبايل اللي قدامك إزاي؟" />

        <section id="pricing" className="py-20 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl sm:text-4xl font-black text-white text-center mb-10">
              بتدفع مرة واحدة بس — وقيمة كارتك <span className="text-[#C8FF2E]">بتشتغل معاك طول العمر</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {slabs.map((slab) => (
                <div
                  key={slab.name}
                  className={`kuwi-glass rounded-3xl p-7 flex flex-col justify-between gap-6 ${
                    slab.featured ? 'border-[#C8FF2E]' : ''
                  }`}
                >
                  <div>
                    <span className={`inline-block text-[11px] font-bold px-3 py-1 rounded-full mb-4 ${slab.featured ? 'bg-[#C8FF2E] text-[#0B0B0F]' : 'bg-[#7C3AED]/25 text-[#C8FF2E]'}`}>
                      {slab.badge}
                    </span>
                    <h3 className="text-xl font-black text-white mb-2">{slab.name}</h3>
                    <div className="flex items-baseline gap-2 mb-5">
                      <span className="text-4xl font-black font-mono text-[#C8FF2E]">{slab.price}</span>
                      <span className="text-xs text-[#C8C8D6]">{slab.unit}</span>
                    </div>
                    <ul className="space-y-3 text-xs sm:text-sm text-[#C8C8D6]">
                      {slab.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <a
                    href={slab.href}
                    className={`w-full min-h-[52px] py-3.5 px-5 rounded-2xl text-sm flex items-center justify-center gap-2 ${
                      slab.featured ? 'kuwi-cta-lime' : 'kuwi-cta-violet'
                    }`}
                  >
                    <span>اطلب {slab.name}</span>
                    <ArrowUpLeftIcon size={16} />
                  </a>
                </div>
              ))}
            </div>
            <div className="mt-8 p-5 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-[#C8C8D6] text-center">
              <ShieldIcon size={18} className="text-[#C8FF2E] shrink-0" />
              <span>ضمان استبدال واسترداد 365 يوم كاملة — بدون اشتراك سنوي أو مصاريف مخفية</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
