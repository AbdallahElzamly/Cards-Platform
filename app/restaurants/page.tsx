import type { Metadata } from 'next';
import { getIsAuthenticated } from '@/lib/auth-status';
import { getKuwiOrderHref } from '@/lib/brand-config';
import SiteNavbar from '@/components/ui/SiteNavbar';
import NfcTapGuide from '@/components/marketing/NfcTapGuide';
import {
  ArrowUpLeftIcon,
  CheckIcon,
  ShieldIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'نظام ولاء المطاعم والكافيهات + المنيو الذكي من KUWI — رجّع زبونك بدل ما ينساك',
  description:
    'كروت KUWI الذكية للطاولات والكاشير (NFC + QR): جمع أرقام زباينك بموافقتهم، امنحهم أختام ولاء بكود الكاشير اليومي، وحوّلهم تلقائياً للمنيو الرقمي.',
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    siteName: 'KUWI',
    title: 'نظام الولاء والمنيو الذكي للمطاعم والكافيهات | KUWI',
    description:
      'رجّع زبونك 6 مرات بكود الكاشير اليومي وابني قاعدة عملاء مطعمك بدون عمولة تطبيقات توصيل.',
  },
};

export default async function RestaurantsLandingPage() {
  const isAuthenticated = await getIsAuthenticated();

  const orderBranch = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أفعّل نظام ولاء المطاعم + المنيو الذكي لفرع واحد (كروت طاولات مبرمجة + لوحة الكاشير وRetention).',
    'طلب نظام ولاء المطاعم — باقة الفرع الواحد'
  );
  const orderGrowth = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز باقة النمو للمطاعم والكافيهات (20 كارت KUWI للطاولات والكاشير + نظام الولاء والمنيو + 3 كروت تقييمات جوجل هدية).',
    'طلب باقة النمو لولاء المطاعم'
  );

  const steps = [
    {
      num: '01',
      title: 'لمسة على كارت الطاولة أو الكاشير (بدون تطبيق)',
      desc: 'العميل يقرّب موبايله من كارت KUWI المبرمج على الطاولة أو يمسح الـ QR، يسجل رقمه في 5 ثواني مرة واحدة بس.',
    },
    {
      num: '02',
      title: 'ختم بكود الكاشير اليومي + احتفال فوري',
      desc: 'الكاشير يملّيه الكود اليومي المكون من 4 أرقام (اللي بيتغير بضغطة زر عشان محدش يختم من وراك)، فالعميل يشوف باقيله كام زيارة على الوجبة المجانية.',
    },
    {
      num: '03',
      title: 'تحويل أوتوماتيك للمنيو خلال 6 ثواني + حفظ رقمه',
      desc: 'بعد ما يسجل زيارته يتحول تلقائي للمنيو الرقمي بتاع مطعمك يطلب زيادة، ورقمه بيتحفظ في لوحتك تتواصل معاه واتساب وتليفون بعروض البوكسات.',
    },
  ];

  const features = [
    'قاعدة أرقام زباينك ملكك 100% — تكلمهم في أي وقت على الواتساب أو التليفون بعروض الغدا والبوكسات وترجّعهم المحل',
    'أمان كامل ضد الغش: كود كاشير يومي متغير + تقييد محاولات الكود + فترة تهدئة تمنع أي حد يختم لنفسه أكتر من مرة في اليوم',
    'كروت الطاولات والكاشير (NFC + QR) بتوصلك مبرمجة ومؤمّنة بالكامل من فريق KUWI — ما بتشيلش هم أي إعدادات تقنية',
    'تحويل تلقائي لصفحة المنيو الرقمي بعد الختم + تذكّر رقم العميل على موبايله من غير ما يكتبه كل زيارة',
  ];

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <SiteNavbar
        activePath="/restaurants"
        isAuthenticated={isAuthenticated}
        ctaHref="#packages"
        ctaLabel="فعّل النظام لمطعمك"
      />

      <main>
        <section className="pt-12 pb-20 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto text-center flex flex-col items-center gap-5">
            <span className="px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C8FF2E] text-xs font-bold inline-flex items-center gap-1.5">
              <SparklesIcon size={14} />
              <span>بدون تطبيقات • أرقام عملاء حقيقية • تحويل تلقائي للمنيو</span>
            </span>

            <h1 className="max-w-3xl text-3xl sm:text-5xl font-black leading-tight text-white" style={{ textWrap: 'balance' }}>
              بتدفع 25% عمولة لتطبيقات التوصيل… وبتصرف إعلانات على زبون{' '}
              <span className="text-[#C8FF2E]">بيجيلك مرة وما بيرجعش؟</span>
            </h1>

            <p className="max-w-2xl text-base text-[#C8C8D6] leading-relaxed">
              تكلفة إنك تجيب زبون جديد أغلى 5 مرات من إنك ترجّع زبون أكل عندك وانبسط! مع نظام <strong className="text-white">KUWI Loyalty + المنيو الذكي</strong>، كل طاولة بتاخد رقم الزبون بموافقته، تحمّسه يكمّل 6 زيارات على وجبة هدية بكود الكاشير اليومي، وتحوّله فوراً لمنيو مطعمك.
            </p>

            <div className="pt-2">
              <a
                href="#packages"
                className="min-h-[54px] px-8 py-4 kuwi-cta-lime text-base rounded-2xl inline-flex items-center justify-center gap-2"
              >
                <span>شوف باقات المطاعم والهدايا</span>
                <ArrowUpLeftIcon size={18} />
              </a>
            </div>
          </div>
        </section>

        <section className="py-16 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl font-black text-white text-center mb-8">رحلة الزبون جوه مطعمك في 3 خطوات</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
              {steps.map((s) => (
                <div key={s.num} className="kuwi-glass rounded-3xl p-6">
                  <div className="text-2xl font-black font-mono text-[#C8FF2E] mb-2">{s.num}</div>
                  <h3 className="text-base font-black text-white mb-2">{s.title}</h3>
                  <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {features.map((f) => (
                <div key={f} className="p-4 rounded-2xl kuwi-glass flex items-start gap-2.5 text-xs sm:text-sm text-[#C8C8D6]">
                  <CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" />
                  <span>{f}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <NfcTapGuide heading="الزبون يقرّب الكارت من موبايله فين؟" />

        <section id="packages" className="py-20 px-4 sm:px-6 border-t border-white/10">
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="kuwi-glass rounded-3xl p-7 flex flex-col justify-between gap-6">
              <div>
                <span className="inline-block text-[11px] font-bold px-3 py-1 rounded-full bg-[#7C3AED]/25 text-[#C8FF2E] mb-4">
                  بداية سريعة للكافيهات والمطاعم
                </span>
                <h3 className="text-xl font-black text-white mb-2">باقة الفرع الواحد</h3>
                <p className="text-xs text-[#C8C8D6] mb-5">كل ما تحتاجه لتشغيل نظام الولاء والمنيو خلال 24 ساعة</p>
                <ul className="space-y-3 text-xs sm:text-sm text-[#C8C8D6]">
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>5 كروت KUWI الذكية (NFC + QR) للطاولات والكاشير مبرمجة ومؤمّنة</span></li>
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>لوحة التاجر والكاشير بالكود اليومي + قاعدة أرقام عملاء Retention</span></li>
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>هدية الربط الذكي: تحويل أوتوماتيك للمنيو الرقمي بعد تسجيل الزيارة</span></li>
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>ضمان استبدال واسترداد 365 يوم</span></li>
                </ul>
              </div>
              <a
                href={orderBranch}
                className="w-full min-h-[52px] py-3.5 px-5 kuwi-cta-violet text-sm rounded-2xl flex items-center justify-center gap-2"
              >
                <span>اطلب باقة الفرع الواحد</span>
                <ArrowUpLeftIcon size={16} />
              </a>
            </div>

            <div className="kuwi-glass border-[#C8FF2E] rounded-3xl p-7 flex flex-col justify-between gap-6">
              <div>
                <span className="inline-block text-[11px] font-bold px-3 py-1 rounded-full bg-[#C8FF2E] text-[#0B0B0F] mb-4">
                  الأكثر اختياراً • أعلى قيمة لمطعمك
                </span>
                <h3 className="text-xl font-black text-white mb-2">باقة النمو والـ Retention</h3>
                <p className="text-xs text-[#C8C8D6] mb-5">تغطية كاملة للطاولات + تقييمات جوجل مجاناً</p>
                <ul className="space-y-3 text-xs sm:text-sm text-[#C8C8D6]">
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>20 كارت KUWI الذكي (NFC + QR) للطاولات والكاشير مطبوعين بشعار مطعمك</span></li>
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>هدية 3 كروت تقييمات جوجل الذكية للكاشير مجاناً</span></li>
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>هدية سكريبت الـ Retention: رسائل واتساب جاهزة ترجّع العميل اللي غاب</span></li>
                  <li className="flex items-start gap-2"><CheckIcon size={16} className="text-[#C8FF2E] shrink-0 mt-0.5" /><span>تدريب كامل للكاشير + تحويل أوتوماتيك للمنيو + ضمان 365 يوم</span></li>
                </ul>
              </div>
              <a
                href={orderGrowth}
                className="w-full min-h-[52px] py-3.5 px-5 kuwi-cta-lime text-sm rounded-2xl flex items-center justify-center gap-2"
              >
                <span>اطلب باقة النمو الآن</span>
                <ArrowUpLeftIcon size={16} />
              </a>
            </div>
          </div>

          <div className="max-w-4xl mx-auto mt-8 p-5 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-[#C8C8D6] text-center">
            <ShieldIcon size={18} className="text-[#C8FF2E] shrink-0" />
            <span>تشغيل كامل خلال 24 ساعة مع تدريب الكاشير وضمان استرداد 365 يوم</span>
          </div>
        </section>
      </main>
    </div>
  );
}
