import type { Metadata } from 'next';
import Link from 'next/link';
import SiteNavbar from '@/components/ui/SiteNavbar';
import SiteFooter from '@/components/ui/SiteFooter';
import { ArrowUpLeftIcon, CheckIcon, QrCodeIcon } from '@/components/ui/Icons';

export const metadata: Metadata = {
  title: 'توافق الموبايلات مع NFC و QR | دليل KUWI الرسمي',
  description:
    'تعرف بدقة على الموبايلات الداعمة لقراءة NFC تلقائياً (iPhone XS فأحدث وأجهزة Android المزودة بشريحة NFC) وطريقة استخدام رمز QR كبديل موثوق.',
};

const DEVICE_GROUPS = [
  {
    title: 'أجهزة iPhone (قراءة تلقائية من الخلفية)',
    badge: 'مدعوم تلقائياً',
    models: [
      'iPhone XS, XS Max, XR',
      'سلسلة iPhone 11 / 12 / 13 / 14 / 15 / 16 وأحدث',
      'iPhone SE (الجيل الثاني 2020 والجيل الثالث 2022 فأحدث)',
    ],
    note: 'قرّب الكارت من الحافة العلوية في ضهر الموبايل والشاشة منورة — الإشعار بيظهر لوحده بدون تطبيقات.',
  },
  {
    title: 'أجهزة iPhone الأقدم (iPhone 7 / 8 / X)',
    badge: 'يحتاج تفعيل قارئ NFC',
    models: [
      'iPhone X (iOS 14+)',
      'iPhone 8 / 8 Plus (iOS 14+)',
      'iPhone 7 / 7 Plus (iOS 14+)',
    ],
    note: 'الأجهزة دي فيها قارئ NFC بس مش تلقائي؛ لازم تفتح قارئ NFC من مركز التحكم (Control Center) قبل التقريب، أو تمسح رمز الـ QR بالكاميرا مباشرة.',
  },
  {
    title: 'أجهزة Android الداعمة لـ NFC',
    badge: 'Samsung / Xiaomi / Oppo / Pixel / Huawei',
    models: [
      'معظم أجهزة Samsung Galaxy الفئة المتوسطة والعليا (A/S/Note/Z)',
      'أجهزة Google Pixel وOnePlus وNothing',
      'موديلات Xiaomi وRedmi وOppo وRealme المزودة بشريحة NFC في الإعدادات',
    ],
    note: 'اتأكد إن خيار NFC مفتوح من إعدادات الشبكة والاتصال، وقرّب الكارت من منتصف ضهر الموبايل (أو أسفل الكاميرا حسب الموديل).',
  },
  {
    title: 'موبايلات بدون NFC أو عند إيقاف الشريحة',
    badge: 'بديل QR الفوري',
    models: [
      'بعض الموبايلات الاقتصادية لا تحتوي على شريحة NFC داخلية',
      'أو الموبايلات التي تم إغلاق NFC فيها مؤقتاً لتوفير البطارية',
      'iPhone 6 / 6s وأقدم لا تدعم قراءة بطاقات NFC الخارجية',
    ],
    note: 'في الحالات دي افتح كاميرا الموبايل العادية وامسح رمز الـ QR الموجود على الكارت أو في البروفايل — بيفتح نفس الصفحة والبيانات في ثانية.',
  },
];

export default function NfcCompatibilityPage() {
  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased flex flex-col" dir="rtl">
      <SiteNavbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-8">
        <header className="flex flex-col gap-3 max-w-3xl">
          <span className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-xs font-bold text-[#C8FF2E]">
            دليل التوافق الدقيق • KUWI
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            توافق الموبايلات مع NFC ورمز QR
          </h1>
          <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
            بدل الوعود العامة غير الدقيقة، دي القائمة الواضحة لطريقة قراءة كروت NFC على موبايلات Apple وAndroid، مع الاعتماد على رمز QR للأجهزة التي لا تدعم NFC.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {DEVICE_GROUPS.map((group) => (
            <article
              key={group.title}
              className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-black text-white leading-snug">{group.title}</h2>
                  <span className="px-2.5 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/35 text-[11px] font-bold text-[#C8FF2E] shrink-0">
                    {group.badge}
                  </span>
                </div>

                <ul className="flex flex-col gap-2 text-xs sm:text-sm text-[#C8C8D6]">
                  {group.models.map((m) => (
                    <li key={m} className="flex items-start gap-2">
                      <CheckIcon size={15} className="text-[#C8FF2E] shrink-0 mt-0.5" />
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-xs text-[#9A9AB0] bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 leading-relaxed">
                {group.note}
              </p>
            </article>
          ))}
        </section>

        <section className="kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] flex items-center justify-center shrink-0">
              <QrCodeIcon size={20} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                عايز تجرب البروفايل الرقمي وتنزّل QR دلوقتي؟
              </h2>
              <p className="text-xs sm:text-sm text-[#C8C8D6] mt-1">
                أنشئ بروفايلك المجاني في أقل من 30 ثانية وجرّب رابطك ورمز الـ QR على موبايلك مباشرة.
              </p>
            </div>
          </div>

          <Link
            href="/start"
            className="min-h-[48px] px-6 py-3 kuwi-cta-lime rounded-2xl text-xs sm:text-sm inline-flex items-center gap-2 shrink-0"
          >
            <span>ابدأ بروفايلك السريع</span>
            <ArrowUpLeftIcon size={16} />
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
