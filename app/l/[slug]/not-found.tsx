import Link from 'next/link';

export default function LoyaltyNotFound() {
  return (
    <div
      className="min-h-screen kuwi-ambient-bg text-white flex items-center justify-center p-4 font-sans antialiased"
      dir="rtl"
    >
      <div className="max-w-md w-full kuwi-glass rounded-3xl p-7 sm:p-8 text-center flex flex-col items-center gap-4">
        <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-xs font-mono font-bold text-[#C8FF2E]">
          404 • صفحة الولاء مش موجودة
        </span>
        <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
          صفحة الولاء دي مش متاحة دلوقتي
        </h1>
        <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
          اتأكد من رابط المطعم أو اسأل الكاشير عن كارت الولاء المفعّل، وتقدر ترجع للرئيسية في أي وقت.
        </p>
        <div className="w-full pt-2">
          <Link
            href="/"
            className="w-full min-h-[48px] py-3 px-5 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F]"
          >
            ارجع للرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
