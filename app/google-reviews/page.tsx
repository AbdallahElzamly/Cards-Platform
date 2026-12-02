import type { Metadata } from 'next';
import { getIsAuthenticated } from '@/lib/auth-status';
import { getKuwiOrderHref } from '@/lib/brand-config';
import SiteNavbar from '@/components/ui/SiteNavbar';
import NfcTapGuide from '@/components/marketing/NfcTapGuide';
import {
  ArrowUpLeftIcon,
  CheckIcon,
  QrCodeIcon,
  ShieldIcon,
  SparklesIcon,
  StarIcon,
} from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'كارت تقييمات جوجل الذكي من KUWI — خلّي العميل يقيّمك في 3 ثواني',
  description:
    'عميلك خرج مبسوط من مكانك من غير ما يقيّمك؟ خلّي العميل يقيّمك في 3 ثواني بكارت KUWI الذكي (NFC + QR). بيفتح نموذج التقييم الرسمي مباشرة بدون فلترة وبضمان 365 يوم.',
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    siteName: 'KUWI',
    title: 'كارت تقييمات جوجل الذكي من KUWI | خلّي العميل يقيّمك في 3 ثواني',
    description:
      'لمسة NFC أو مسحة QR عند الكاشير تفتح صفحة تقييم جوجل الرسمية في 3 ثواني — بدون اشتراك سنوي وبضمان 365 يوم.',
  },
};

export default async function GoogleReviewsLandingPage() {
  const isAuthenticated = await getIsAuthenticated();

  const orderCashier = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أطلب باقة الكاشير لتقييمات جوجل (كارت KUWI الذكي NFC + QR + هدايا التأسيس والضمان — 300 ج.م).',
    'طلب باقة الكاشير — كارت تقييمات جوجل'
  );
  const orderTeam = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أطلب باقة الفريق لتقييمات جوجل (3 كروت KUWI الذكية + فحص جوجل ماب وسكريبت الموظفين وقوالب الردود — 890 ج.م).',
    'طلب باقة الفريق — كروت تقييمات جوجل'
  );
  const orderBranches = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أطلب باقة الفروع لتقييمات جوجل (10 كروت KUWI الذكية + كارت بيزنس هدية وتراكينج لكل فرع — 2,500 ج.م).',
    'طلب باقة الفروع — كروت تقييمات جوجل'
  );

  const marketPains = [
    {
      tag: 'مشكلة كل صاحب مكان',
      title: 'الزبون بيقرأ آخر تقييمات قبل ما يتحركلك',
      desc: 'العميل اللي بيدوّر على جوجل ماب ما بيبصّش على جودة شغلك في الحقيقة، بيبص على آخر 5 تقييمات اتكتبوا الشهر ده. لو منافسك عنده تقييمات أحدث منك، الزبون بيروحله هو تلقائي.',
    },
    {
      tag: 'NFC للحديث • QR للباقي',
      title: 'مفيش زبون هيقف يدوّر على اسمك أو يحمّل تطبيق',
      desc: 'كارت KUWI بيجمع تقنية NFC على iPhone XR+ وأجهزة أندرويد الداعمة، مع رمز QR مطبوع على الضهر لكاميرا الموبايلات التانية. لمسة واحدة عند الكاشير بتفتح نموذج التقييم الرسمي على جوجل ماب مباشرة بدون فلترة.',
    },
    {
      tag: 'التزام بسياسات جوجل',
      title: 'بنمشي وفق سياسات جوجل + دليل المسموح والممنوع',
      desc: 'بنلتزم بسياسات جوجل للتقييمات (بدون فلترة مخالفة أو اختيار مسبق للنجوم)، وبنبعتلك مع الكارت دليل «المسموح والممنوع» عشان فريقك يطلب تقييمات حقيقية من زباينك جوه المكان بشكل سليم.',
    },
  ];

  const planSteps = [
    {
      num: '01',
      title: 'تبعتلنا رابط مكانك على جوجل ماب',
      desc: 'فريق KUWI بيبرمج الكارت ويربطه مباشرة بصفحة التقييمات الخاصة بنشاطك قبل الشحن، وتقدر تعدّله في أي وقت بعد الطباعة.',
    },
    {
      num: '02',
      title: 'تستلم كارتك جاهز خلال 48 ساعة',
      desc: 'كارت شيك وعالي التباين يوصلك لحد باب محلك أو مطعمك ومختبر وجاهز يشتغل في نفس الدقيقة.',
    },
    {
      num: '03',
      title: 'لمسة عند الكاشير ← نموذج التقييم الرسمي في 3 ثواني',
      desc: 'العميل يقرّب موبايله عند الدفع، يفتحله نموذج التقييم العادي على جوجل ماب مباشرة عشان يكتب رأيه الحقيقي بكل سهولة.',
    },
  ];

  const slabs = [
    {
      name: 'باقة الكاشير',
      badge: 'بداية سريعة للأفراد والمحلات',
      price: '300',
      unit: 'ج.م دفعة واحدة للأبد',
      featured: false,
      href: orderCashier,
      items: [
        '1 كارت KUWI الذكي (NFC + QR مطبوع على الضهر) مقاوم للماء والخدش',
        'هدية التأسيس: برمجة وربط الكارت بصفحتك على جوجل ماب قبل الشحن',
        'هدية الأمان: ورقة «المسموح والممنوع في سياسة جوجل» عشان تقييماتك متتمسحش',
        'هدية المرونة: تعديل رابط فرعك أونلاين في أي وقت بدون إعادة طباعة',
        'ضمان KUWI الذهبي: 365 يوم استبدال أو استرداد كامل للمبلغ',
      ],
    },
    {
      name: 'باقة الفريق',
      badge: 'الأكثر اختياراً • أعلى قيمة',
      price: '890',
      unit: 'ج.م دفعة واحدة للأبد',
      featured: true,
      href: orderTeam,
      items: [
        '3 كروت KUWI الذكية (كارت للكاشير + كارتين للويتر أو الاستقبال عشان التقييم يتم في لحظتها)',
        'هدية فحص Google Business Profile: مراجعة سريعة لملف نشاطك وتوصيات عملية لتحسين اكتمال صفحتك ووضوح بياناتك',
        'هدية سكريبت الـ 10 ثواني للموظفين: إزاي يطلب التقييم بشياكة ومن غير إحراج',
        'هدية قوالب الردود الجاهزة بالمصري: ردود جاهزة على التقييمات والشكاوى توفر وقتك كل يوم',
        'هدية ورقة سياسة جوجل + تعديل الرابط مدى الحياة بدون اشتراك',
        'ضمان KUWI الذهبي: 365 يوم استبدال أو استرداد كامل للمبلغ',
      ],
    },
    {
      name: 'باقة الفروع',
      badge: 'للمطاعم والعيادات متعددة الفروع',
      price: '2,500',
      unit: 'ج.م دفعة واحدة للأبد',
      featured: false,
      href: orderBranches,
      items: [
        '10 كروت KUWI الذكية متوزعة على كل فروعك وكاشيراتك',
        'هدية التتبع لكل فرع: ربط منفصل لكل فرع عشان تعرف عدد المسحات الفعلي في كل مكان',
        'هدية كارت بيزنس ذكي لصاحب البراند بأرقامك وحساباتك مجاناً',
        'شاملة كل هدايا باقة الفريق (فحص الفروع + سكريبت الموظفين + قوالب الرد + ورقة السياسة)',
        'أولوية دعم واتساب وضمان استبدال فوري لمدة 365 يوم',
      ],
    },
  ];

  const faqs = [
    {
      q: 'هل العميل محتاج يحمّل تطبيق أو يعمل بحث عن المحل؟',
      a: 'لا خالص. مجرد ما يقرّب موبايله من الكارت أو يمسح الـ QR اللي على الضهر، صفحة التقييم على جوجل ماب بتفتح في ثانية من غير أي تطبيق أو خطوات زيادة.',
    },
    {
      q: 'طيب لو عميل معاه موبايل قديم ومفيهوش NFC؟',
      a: 'ولا يهمك — على ضهر كل كارت رمز QR احتياطي بيفتح نموذج التقييم الرسمي بكاميرا الموبايل في ثانية من غير ما تحتاج تطبيقات أو بحث.',
    },
    {
      q: 'هل في اشتراك شهري أو سنوي بعد ما أشتري الكارت؟',
      a: 'أبداً. بتدفع تمن الكارت مرة واحدة بس، والربط والصفحة وتعديل اللينك مستقبلاً مجاني مدى الحياة من غير أي مصاريف مخفية.',
    },
    {
      q: 'هل الكارت متوافق مع سياسة تقييمات جوجل؟',
      a: 'نعم، بنلتزم بسياسات جوجل للتقييمات؛ الكارت بيفتح نموذج التقييم الرسمي مباشرة بدون اختيار مسبق للنجوم أو فلترة، وبنبعتلك مع الكارت دليل «المسموح والممنوع» عشان فريقك يطلب التقييم بشكل سليم من زباينك في المكان.',
    },
    {
      q: 'يعني إيه ضمان 365 يوم؟',
      a: 'معاك سنة كاملة تجربة حقيقية على الكاشير؛ لو الكارت وقف أو ما شوفتش زيادة حقيقية في تقييماتك، تستبدله أو تسترد فلوسك كاملة من غير لف ودوران.',
    },
  ];

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar
        activePath="/google-reviews"
        isAuthenticated={isAuthenticated}
        ctaHref="#pricing"
        ctaLabel="اختر باقتك الآن"
      />

      <main>
        <section className="pt-12 pb-16 sm:pt-16 sm:pb-24 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col gap-5 text-right">
              <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C8FF2E] text-xs font-bold">
                <StarIcon size={14} />
                <span>بدون اشتراك سنوي • بدون تطبيقات • NFC + QR على نفس الكارت</span>
              </div>

              <h1
                className="text-3xl sm:text-5xl font-black leading-[1.25] text-white"
                style={{ textWrap: 'balance' }}
              >
                عميلك خرج مبسوط من مكانك من غير ما يقيّمك؟{' '}
                <span className="text-[#C8FF2E]">وبس العملاء اللي مش راضيين بيعملوا تقييمات؟</span>
              </h1>

              <div className="text-xl sm:text-2xl font-black text-white">
                خلّي العميل يقيّمك في 3 ثواني!
              </div>

              <p className="text-base text-[#C8C8D6] leading-relaxed">
                بكارت <strong className="text-white">KUWI الذكي</strong> (NFC على iPhone XR+ وأندرويد الداعم + QR على الضهر لكاميرا الموبايلات التانية)، لمسة واحدة عند الكاشير تفتح صفحة التقييم الرسمية على جوجل ماب مباشرة — بدون تطبيقات ولا فلترة.
              </p>

              {/* ONE Dominant Hero CTA */}
              <div className="pt-2">
                <a
                  href="#pricing"
                  className="min-h-[54px] px-8 py-3.5 kuwi-cta-lime text-base rounded-2xl inline-flex items-center justify-center gap-2"
                >
                  <span>اختار باقتك وابدأ</span>
                  <ArrowUpLeftIcon size={18} />
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#C8C8D6] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <CheckIcon size={14} className="text-[#C8FF2E]" />
                  NFC للحديث + QR لكاميرا الموبايلات التانية
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckIcon size={14} className="text-[#C8FF2E]" />
                  تأسيس وبرمجة كاملة من KUWI
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckIcon size={14} className="text-[#C8FF2E]" />
                  ضمان استبدال واسترداد 365 يوم
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-[#7C3AED]/45 bg-[#7C3AED]/15 p-4 sm:p-5 flex flex-col gap-4">
                <div
                  className="relative w-full aspect-[1.586/1] rounded-[24px] p-5 sm:p-6 border border-white/15 flex flex-col justify-between text-right shadow-[0_24px_50px_-18px_rgba(124,58,237,0.5)]"
                  style={{
                    background:
                      'radial-gradient(110% 100% at 15% 0%, rgba(124,58,237,0.38) 0%, rgba(19,19,26,0.98) 55%, #0B0B0F 100%)',
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-base flex items-center justify-center">
                        K
                      </span>
                      <div>
                        <span className="text-sm font-black tracking-tight text-white block leading-none">
                          KUWI
                        </span>
                        <span className="text-[10px] font-bold text-[#C8FF2E] tracking-wider">
                          REVIEW CARD • NFC + QR
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#C8FF2E]" aria-label="تقنية NFC">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                        <path d="M6.5 8.5a6 6 0 0 1 0 7" />
                        <path d="M10 6a9.5 9.5 0 0 1 0 12" />
                        <path d="M13.5 3.5a13 13 0 0 1 0 17" />
                      </svg>
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-[#C8FF2E] mb-1">
                        للكافيهات • المطاعم • العيادات • الصالونات
                      </div>
                      <div className="text-base sm:text-xl font-black text-white leading-snug">
                        قرّب موبايلك أو امسح الكود — وشارك رأيك على جوجل
                      </div>
                    </div>
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white p-2 text-[#0B0B0F] flex items-center justify-center shrink-0">
                      <QrCodeIcon size={52} strokeWidth={1.6} />
                    </div>
                  </div>
                </div>

                <div className="bg-[#0B0B0F]/90 border border-white/15 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                  <div className="text-right">
                    <div className="text-xs font-bold text-[#C8FF2E]">كارت KUWI الذكي (NFC + QR على الضهر)</div>
                    <div className="text-[11px] sm:text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
                      بيفتح نموذج التقييم الرسمي على جوجل مباشرة في 3 ثواني بدون اختيار مسبق للنجوم أو فلترة.
                    </div>
                  </div>
                  <QrCodeIcon size={20} className="text-[#C8FF2E] shrink-0" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-14 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-5">
            {marketPains.map((pain) => (
              <div key={pain.title} className="kuwi-glass rounded-3xl p-6">
                <div className="text-[11px] font-bold text-[#C8FF2E] mb-2">{pain.tag}</div>
                <h2 className="text-base font-black text-white mb-2">{pain.title}</h2>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">{pain.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="py-14 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl font-black text-white text-center mb-8">
              إزاي بتشتغل معانا في <span className="text-[#C8FF2E]">3 خطوات بسيطة؟</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {planSteps.map((s) => (
                <div key={s.num} className="kuwi-glass rounded-3xl p-6">
                  <div className="text-2xl font-black font-mono text-[#C8FF2E] mb-2">{s.num}</div>
                  <h3 className="text-base font-black text-white mb-1.5">{s.title}</h3>
                  <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <NfcTapGuide heading="الزبون يقرّب الكارت فين بالظبط؟" />

        {/* Why KUWI story + Approved Dose proof + 3 core objections */}
        <section className="py-14 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-5xl mx-auto flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="kuwi-glass rounded-3xl p-6 flex flex-col gap-2.5">
                <span className="text-[11px] font-bold text-[#C8FF2E]">ليه عملنا KUWI؟</span>
                <h2 className="text-lg font-black text-white">عشان تعبك على الأرض يبان على جوجل ماب</h2>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                  شفنا أماكن أكلها وخدمتها ممتازة، بس صفحتها على جوجل ساكتة لإن الزبون المبسوط بيكسل يفتح الخريطة ويكتب الاسم. صممنا كارت KUWI (NFC + QR) يختصر المشوار في لمسة واحدة وقت الحساب بدون اشتراك سنوي.
                </p>
              </div>
              <div className="kuwi-glass border-[#7C3AED]/45 rounded-3xl p-6 flex flex-col gap-2.5">
                <span className="text-[11px] font-bold text-[#C8FF2E]">قصة نجاح حقيقية • مطعم Dose — الزقازيق</span>
                <h2 className="text-lg font-black text-white">من 3 تقييمات لأكتر من 24 تقييم على جوجل في حوالي شهر</h2>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                  مطعم Dose في الزقازيق حط كروت KUWI (NFC + QR) عند الكاشير والطاولات وطلب من الزباين رأيهم الصادق وقت الدفع — فزادت تقييماته من 3 تقييمات لـ +24 تقييم في شهر واحد تقريباً بدون إعلانات زيادة.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="kuwi-glass rounded-2xl p-5">
                <div className="text-xs font-black text-[#C8FF2E] mb-1.5">السعر vs القيمة</div>
                <p className="text-xs text-[#C8C8D6] leading-relaxed">
                  الكارت بـ 300 ج.م دفعة واحدة للأبد من غير أي اشتراك شهري أو رسوم تجديد سنوية.
                </p>
              </div>
              <div className="kuwi-glass rounded-2xl p-5">
                <div className="text-xs font-black text-[#C8FF2E] mb-1.5">الموبايلات المدعومة</div>
                <p className="text-xs text-[#C8C8D6] leading-relaxed">
                  الـ NFC شغال على iPhone XR فأحدث وأندرويد الداعم للـ NFC، والـ QR على الضهر بيشتغل بكاميرا الموبايلات التانية.
                </p>
              </div>
              <div className="kuwi-glass rounded-2xl p-5">
                <div className="text-xs font-black text-[#C8FF2E] mb-1.5">مسموح من جوجل 100%</div>
                <p className="text-xs text-[#C8C8D6] leading-relaxed">
                  تسهيل فتح صفحة التقييم الرسمية مباشرة بدون فلترة أو اختيار مسبق للنجوم متوافق تماماً مع سياسة جوجل.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="py-20 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#7C3AED]/25 text-[#C8FF2E] text-xs font-bold mb-3">
                <SparklesIcon size={14} />
                <span>باقات مكدّسة بالهدايا التشغيلية — دفعة واحدة للأبد</span>
              </span>
              <h2 className="text-2xl sm:text-4xl font-black text-white mb-2">
                اختار الباقة اللي تكبّر تقييمات مكانك أسرع
              </h2>
              <p className="text-sm text-[#C8C8D6]">
                كل باقة بتوصلك مبرمجة وجاهزة للشغل مع كل هدايا التأسيس والتشغيل — وعميلين بس من جوجل ماب يغطوا تمنها طول العمر
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {slabs.map((slab) => (
                <div
                  key={slab.name}
                  className={`kuwi-glass rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 ${
                    slab.featured ? 'border-[#C8FF2E] ring-1 ring-[#C8FF2E]/40' : ''
                  }`}
                >
                  <div>
                    <span
                      className={`inline-block text-[11px] font-bold px-3 py-1 rounded-full mb-4 ${
                        slab.featured
                          ? 'bg-[#C8FF2E] text-[#0B0B0F]'
                          : 'bg-[#7C3AED]/25 text-[#C8FF2E]'
                      }`}
                    >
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
                    <span>اطلب {slab.name} الآن</span>
                    <ArrowUpLeftIcon size={16} />
                  </a>
                </div>
              ))}
            </div>

            <div className="mt-8 p-5 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-[#C8C8D6] text-center">
              <ShieldIcon size={18} className="text-[#C8FF2E] shrink-0" />
              <span>ضمان KUWI الذهبي: 365 يوم كاملة تجربة حقيقية أو استرداد كامل — شحن سريع لجميع المحافظات</span>
            </div>
          </div>
        </section>

        <section className="py-16 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-black text-white text-center mb-8">أسئلة بتيجي في بالك قبل ما تطلب</h2>
            <div className="space-y-3">
              {faqs.map((item) => (
                <div key={item.q} className="kuwi-glass rounded-2xl p-5">
                  <h3 className="text-sm font-black text-[#C8FF2E] mb-1.5">{item.q}</h3>
                  <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
