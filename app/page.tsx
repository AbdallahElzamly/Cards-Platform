import type { Metadata } from 'next';
import Link from 'next/link';
import { getIsAuthenticated } from '@/lib/auth-status';
import SiteNavbar from '@/components/ui/SiteNavbar';
import KuwiCardMockup from '@/components/marketing/KuwiCardMockup';
import TaglineReveal from '@/components/landing/TaglineReveal';
import {
  ArrowUpLeftIcon,
  BuildingIcon,
  CheckIcon,
  CreditCardIcon,
  DownloadIcon,
  InstagramIcon,
  LinkedInIcon,
  PhoneIcon,
  QrCodeIcon,
  ShieldIcon,
  SparklesIcon,
  StarIcon,
  UsersIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'KUWI | كروت NFC + QR الذكية للأفراد والشركات وتقييمات جوجل في مصر',
  description:
    'كروت KUWI الذكية تشتغل بلمسة NFC أو مسحة QR: افتح صفحة تقييم جوجل لمكانك، احفظ رقمك في ثانية، أو أدر فريق مبيعاتك من مكان واحد بدون اشتراك سنوي.',
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    siteName: 'KUWI',
    title: 'KUWI | كروت NFC + QR الذكية في مصر',
    description:
      'من كروت الأفراد لأسطول الشركات وتقييمات جوجل للكافيهات والمطاعم والعيادات — بتدفع مرة واحدة وبضمان 365 يوم.',
  },
};

export default async function Home() {
  const isAuthenticated = await getIsAuthenticated();

  const heroCtaHref = isAuthenticated ? '/dashboard' : '/auth/login?mode=signup';
  const heroCtaLabel = isAuthenticated ? 'افتح لوحة التحكم' : 'ابدأ بطاقتك مجاناً';

  const audienceSolutions = [
    {
      href: '/individuals',
      badge: 'للأفراد والمهنيين',
      title: 'كارت الأعمال الذكي',
      pain: 'رقمك بيتحفظ في ثانية على آيفون وأندرويد من غير ما الكارت الورقي يترمي، ومعاه فورم يلملك أرقام عملائك.',
      cta: 'شوف باقات الأفراد',
      icon: <CreditCardIcon size={20} />,
    },
    {
      href: '/business',
      badge: 'لأسطول الشركات',
      title: 'إدارة كروت المبيعات',
      pain: 'لو مندوب ساب الشغل، انقل عهدة الكارت لموظف جديد في 5 ثواني من غير إعادة طباعة واحتفظ بكل عملاء الشركة.',
      cta: 'شوف حلول الشركات',
      icon: <BuildingIcon size={20} />,
    },
    {
      href: '/restaurants',
      badge: 'للمطاعم والكافيهات',
      title: 'نظام الولاء والمنيو',
      pain: 'رجّع زبونك 6 مرات بكود الكاشير اليومي، واحفظ رقمه للـ WhatsApp Retention، وحوّله أوتوماتيك على المنيو.',
      cta: 'شوف نظام المطاعم',
      icon: <SparklesIcon size={20} />,
    },
    {
      href: '/google-reviews',
      badge: 'لتقييمات خرائط جوجل',
      title: 'كارت تقييمات جوجل',
      pain: 'افتح لعميلك نموذج التقييم الرسمي على جوجل ماب في 3 ثواني بلمسة NFC أو مسحة QR — بدون اختيار مسبق للنجوم أو فلترة.',
      cta: 'شوف كارت التقييمات',
      icon: <StarIcon size={20} />,
    },
  ];

  const faqItems = [
    {
      q: 'العميل اللي هيمسح الكارت محتاج يحمّل تطبيق؟',
      a: 'لأ خالص. مجرد ما يقرّب الكارت من ضهر الموبايل (NFC) أو يصور رمز الـ QR اللي على الضهر، بطاقتك بتفتح في المتصفح في أقل من ثانية.',
    },
    {
      q: 'لو موظف في شركتي ساب الشغل ومعاه الكارت؟',
      a: 'من بوابة الشركة بتنقل عهدة الكارت لموظف جديد بضغطة واحدة، وتحتفظ بكل أرقام العملاء اللي اتجمعوا من غير ما تطبع كارت جديد.',
    },
    {
      q: 'إيه اللي هقدر أضيفه على كارت KUWI الشخصي؟',
      a: 'رقمين موبايل، واتساب مباشر، حفظ جهة الاتصال (.vcf)، لينكدإن، إنستجرام، فيسبوك، تيك توك، موقعك على الخريطة، انستاباي وفودافون كاش، ورابط تقييمات جوجل.',
    },
    {
      q: 'طيب لو الكارت ضاع مني في يوم؟',
      a: 'من لوحة التحكم بتفعّل وضع الكارت المفقود في ثانية، فأي حد يمسح الكارت هيطلعله رسالة تنبيه واضحة برقمك عشان يرجعهولك.',
    },
    {
      q: 'أقدر أغيّر رقمي أو مسمايا الوظيفي بعد ما أستلم الكارت؟',
      a: 'أكيد. بتعدل أي رقم أو رابط أو تخفي حسابات معينة بضغطة زر في وضع الخصوصية، والتعديل بيظهر فوراً للناس.',
    },
    {
      q: 'يعني إيه ضمان 365 يوم؟',
      a: 'معاك سنة كاملة تجربة حقيقية؛ لو الكارت وقف أو ما فرقش معاك، ليك استبدال فوري أو استرداد كامل للمبلغ لأي سبب.',
    },
  ];

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar
        activePath="/"
        isAuthenticated={isAuthenticated}
        ctaHref={heroCtaHref}
        ctaLabel={heroCtaLabel}
      />

      <main>
        {/* Above-the-Fold Hero: One Clear Promise + Real KUWI Card Mockup + ONE Dominant CTA */}
        <section className="pt-10 pb-16 sm:pt-16 sm:pb-24 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col items-start text-right gap-5">
              <span className="px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold">
                كروت KUWI الذكية • NFC + QR بدون اشتراك سنوي
              </span>

              <h1
                className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.2] text-white"
                style={{ textWrap: 'balance' }}
              >
                كارت واحد في جيبك أو على الكاشير…{' '}
                <span className="text-[#C8FF2E]">يحفظ رقمك أو يفتح تقييم جوجل في 3 ثواني!</span>
              </h1>

              <p
                className="text-base sm:text-lg text-[#C8C8D6] leading-relaxed max-w-[54ch]"
                style={{ textWrap: 'pretty' }}
              >
                بلمسة NFC على iPhone XR+ وأجهزة أندرويد الداعمة، أو بمسحة QR بكاميرا الموبايل من الضهر — عميلك يلاقي رقمك أو صفحة التقييم الرسمية فوراً من غير تطبيقات.
              </p>

              {/* ONE Main CTA */}
              <div className="w-full sm:w-auto pt-1 flex flex-col items-start gap-3">
                <Link
                  href={heroCtaHref}
                  className="w-full sm:w-auto min-h-[54px] py-3.5 px-7 kuwi-cta-lime text-base rounded-2xl inline-flex items-center justify-center gap-2.5"
                >
                  <span>{heroCtaLabel}</span>
                  <ArrowUpLeftIcon size={18} />
                </Link>
                <p className="text-xs text-[#9A9AB0]">
                  NFC للحديث + QR لكاميرا الموبايلات التانية • ضمان استبدال واسترداد 365 يوم
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <KuwiCardMockup />
            </div>
          </div>
        </section>

        {/* Audience Solutions Section (Each segment with 1 clear pain & 1 CTA) */}
        <section id="solutions" className="py-16 sm:py-20 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-4xl font-black text-white mb-2" style={{ textWrap: 'balance' }}>
                اختار الحل اللي يناسب شغلك بالظبط
              </h2>
              <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
                كل باقة مبنية على كروت KUWI الذكية (NFC + QR) ومعاها لوحة تحكم سريعة تشتغل من موبايلك.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {audienceSolutions.map((item) => (
                <article
                  key={item.href}
                  className="kuwi-glass-interactive rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <span className="px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-xs font-bold text-[#C8FF2E]">
                        {item.badge}
                      </span>
                      <span className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#C8FF2E]">
                        {item.icon}
                      </span>
                    </div>
                    <h3 className="text-xl font-black text-white mb-2">{item.title}</h3>
                    <p className="text-sm text-[#C8C8D6] leading-relaxed">{item.pain}</p>
                  </div>

                  <Link
                    href={item.href}
                    className="min-h-[48px] px-5 py-3 kuwi-cta-violet text-sm rounded-2xl inline-flex items-center justify-center gap-2 self-start"
                  >
                    <span>{item.cta}</span>
                    <ArrowUpLeftIcon size={16} />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Demo Preview Section (Explicitly labeled as Demo) */}
        <section className="py-16 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/35 text-[#C8FF2E] text-xs font-bold mb-2">
                  معاينة تفاعلية (Demo)
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-white">
                  شكل بطاقتك ولوحة شركتك على الطبيعة
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-right">
              {/* Demo Individual Smart Card */}
              <div className="lg:col-span-5 kuwi-glass rounded-3xl p-6 flex flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-xs text-[#C8FF2E] font-bold">
                    نموذج تجريبي • Demo
                  </span>
                  <QrCodeIcon size={18} className="text-[#C8C8D6]" />
                </div>

                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/50 mx-auto mb-3 flex items-center justify-center text-xl font-black text-white">
                    م
                  </div>
                  <div className="text-lg font-black text-white">محمد طارق (مثال توضيحي)</div>
                  <div className="text-xs text-[#C8C8D6] mt-0.5">مدير تطوير الأعمال</div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="min-h-[44px] py-2.5 px-4 bg-[#C8FF2E] text-[#0B0B0F] rounded-xl text-xs font-bold flex items-center justify-center gap-2">
                    <DownloadIcon size={15} />
                    <span>حفظ جهة الاتصال (.vcf)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center justify-between text-[#C8C8D6]">
                      <span>اتصال 1 و 2</span>
                      <PhoneIcon size={14} className="text-[#C8FF2E]" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center justify-between text-[#C8C8D6]">
                      <span>واتساب</span>
                      <WhatsAppIcon size={14} className="text-emerald-400" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center justify-between text-[#C8C8D6]">
                      <span>LinkedIn</span>
                      <LinkedInIcon size={14} className="text-[#A78BFA]" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center justify-between text-[#C8C8D6]">
                      <span>Instagram</span>
                      <InstagramIcon size={14} className="text-[#A78BFA]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Demo Company Fleet Console */}
              <div className="lg:col-span-7 kuwi-glass rounded-3xl p-6 flex flex-col justify-between gap-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-[#C8C8D6] font-bold">
                      أرقام توضيحية للمعاينة (Demo)
                    </span>
                    <h3 className="text-xl font-black text-white mt-3">
                      تحكم مركزي في كروت فريق المبيعات
                    </h3>
                  </div>
                  <UsersIcon size={22} className="text-[#A78BFA] shrink-0" />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-xs text-[#C8C8D6] mb-1">كروت الفريق (مثال)</div>
                    <div className="text-2xl font-black font-mono text-white">24</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-xs text-[#C8C8D6] mb-1">مسحات تجريبية</div>
                    <div className="text-2xl font-black font-mono text-white">1,482</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-xs text-[#C8C8D6] mb-1">عملاء مسجلون</div>
                    <div className="text-2xl font-black font-mono text-[#C8FF2E]">319</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/35 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">نقل عهدة الموظفين بدون إعادة طباعة</span>
                    <span className="text-[#C8FF2E] font-bold">تحديث لحظي</span>
                  </div>
                  <p className="text-xs text-[#C8C8D6] leading-relaxed">
                    كل شركة بتاخد بوابة مستقلة لإضافة موظفيها، تعديل صلاحياتهم، وتصدير بيانات العملاء اللي اتواصلوا مع فريق المبيعات لملف Excel بضغطة واحدة.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <TaglineReveal
          lines={[
            'اطبع الكارت مرة واحدة بس',
            'وعدّل بياناتك أو انقل عهدة موظفيك في ثواني من موبايلك',
          ]}
        />

        {/* 3-Step How It Works + Why KUWI Story */}
        <section className="py-14 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-5xl mx-auto flex flex-col gap-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="kuwi-glass rounded-3xl p-6">
                <div className="text-2xl font-black font-mono text-[#C8FF2E] mb-2">01</div>
                <h3 className="text-base font-black text-white mb-1.5">اطلب وجهّز صفحتك</h3>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                  بنبرمج كارتك برقمك أو رابط تقييم جوجل لمكانك قبل الشحن — وتقدر تعدّله في أي وقت.
                </p>
              </div>
              <div className="kuwi-glass rounded-3xl p-6">
                <div className="text-2xl font-black font-mono text-[#C8FF2E] mb-2">02</div>
                <h3 className="text-base font-black text-white mb-1.5">لمسة NFC أو مسحة QR</h3>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                  قرّب الكارت من ضهر الموبايل أو صوّر الـ QR بكاميرا التليفون — بدون تحميل أي برامج.
                </p>
              </div>
              <div className="kuwi-glass rounded-3xl p-6">
                <div className="text-2xl font-black font-mono text-[#C8FF2E] mb-2">03</div>
                <h3 className="text-base font-black text-white mb-1.5">النتيجة في 3 ثواني</h3>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                  عميلك يحفظ رقمك بضغطة أو يشارك تقييمه الحقيقي على جوجل ماب قبل ما يخرج من الباب.
                </p>
              </div>
            </div>

            <div className="kuwi-glass border-[#7C3AED]/45 rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-black text-[#C8FF2E]">ليه KUWI؟</span>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed max-w-3xl">
                  عملنا KUWI في مصر عشان نخلّصك من كروت الورق اللي بتضيع، ومن اشتراكات البرامج السنوية بالدولار، ومن زباين راضيين بيمشوا من غير ما يلاقوا رابط تقييم مكانك بسهولة.
                </p>
              </div>
              <Link
                href="/blog"
                className="min-h-[44px] px-5 py-2.5 kuwi-cta-violet rounded-xl text-xs inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <span>اقرأ الأدلة في مدونة KUWI</span>
                <ArrowUpLeftIcon size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* Value-Stacked Pricing (Zero discounts, Zero crossed-out prices, Zero acrylic stands) */}
        <section id="pricing" className="py-16 sm:py-20 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-5xl mx-auto">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-4xl font-black text-white mb-2">
                بتدفع مرة واحدة بس — وقيمة كارتك مكملة معاك
              </h2>
              <p className="text-sm sm:text-base text-[#C8C8D6]">
                بدون اشتراكات شهرية إجبارية، ومعاك ضمان KUWI الذهبي 365 يوم استبدال أو استرداد كامل.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="kuwi-glass rounded-3xl p-7 flex flex-col justify-between gap-6 border-[#C8FF2E]/45">
                <div>
                  <div className="text-sm font-bold text-[#C8FF2E] mb-2">كارت الأفراد الذكي (NFC + QR)</div>
                  <div className="flex items-baseline gap-2 mb-4">
                    <span className="text-4xl font-black font-mono text-white">300</span>
                    <span className="text-sm text-[#C8C8D6]">ج.م دفعة واحدة للأبد</span>
                  </div>
                  <ul className="flex flex-col gap-3 text-sm text-[#C8C8D6]">
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>كارت KUWI الذكي (شريحة NFC + رمز QR على الضهر)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>هدية التفعيل الفوري: بطاقتك الرقمية شغالة أونلاين قبل ما يوصلك الشحن</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>أوضاع خصوصية فورية (عمل / اجتماعي) وتعديل البيانات بلا حدود</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>ضمان استبدال أو استرداد كامل المبلغ لمدة 365 يوم</span>
                    </li>
                  </ul>
                </div>

                <Link
                  href="/individuals"
                  className="min-h-[50px] py-3 px-5 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2"
                >
                  <span>شوف باقات وهدايا الأفراد</span>
                  <ArrowUpLeftIcon size={16} />
                </Link>
              </div>

              <div className="kuwi-glass rounded-3xl p-7 flex flex-col justify-between gap-6">
                <div>
                  <div className="text-sm font-bold text-[#A78BFA] mb-2">باقات الشركات والمطاعم</div>
                  <div className="flex items-baseline gap-2 mb-4">
                    <span className="text-2xl font-black text-white">تأسيس مخصص حسب عدد الكروت</span>
                  </div>
                  <ul className="flex flex-col gap-3 text-sm text-[#C8C8D6]">
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>بوابة إدارة أسطول الموظفين ونقل العهدة في 5 ثواني</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>تجميع وتصدير Leads مناديب المبيعات لشيت Excel</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>نظام ولاء المطاعم بكود الكاشير اليومي والتحويل التلقائي للمنيو</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckIcon size={16} className="text-[#C8FF2E] shrink-0" />
                      <span>هدية التأسيس الكامل من فريق KUWI + ضمان 365 يوم</span>
                    </li>
                  </ul>
                </div>

                <Link
                  href="/business"
                  className="min-h-[50px] py-3 px-5 kuwi-cta-violet rounded-2xl text-sm flex items-center justify-center gap-2"
                >
                  <span>شوف باقات الشركات والمطاعم</span>
                  <ArrowUpLeftIcon size={16} />
                </Link>
              </div>
            </div>

            <div className="mt-6 p-4 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-[#C8C8D6] text-center">
              <ShieldIcon size={18} className="text-[#C8FF2E] shrink-0" />
              <span>ضمان KUWI الذهبي: 365 يوم كاملة تجربة حقيقية — استبدال أو استرداد كامل لأي سبب</span>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-16 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-8">أسئلة بتيجي في بالك قبل ما تبدأ</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {faqItems.map((item) => (
                <div key={item.q} className="kuwi-glass rounded-2xl p-6 flex flex-col gap-2">
                  <h3 className="text-sm font-black text-[#C8FF2E]">{item.q}</h3>
                  <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-16 px-4 sm:px-6 border-t border-white/10 text-center">
          <div className="max-w-[680px] mx-auto flex flex-col items-center gap-6">
            <h2 className="text-2xl sm:text-4xl font-black text-white" style={{ textWrap: 'balance' }}>
              جاهز تبدأ بطاقتك الرقمية في دقيقة؟
            </h2>
            <Link
              href={heroCtaHref}
              className="min-h-[54px] py-3.5 px-8 kuwi-cta-lime text-base rounded-2xl inline-flex items-center gap-2"
            >
              <span>{heroCtaLabel}</span>
              <ArrowUpLeftIcon size={18} />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
