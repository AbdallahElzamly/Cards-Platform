import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen kuwi-ambient-bg text-white flex items-center justify-center p-4 font-sans" dir="rtl">
      <div className="max-w-md w-full kuwi-glass rounded-3xl p-7 sm:p-8 text-center flex flex-col items-center gap-4">
        <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-xs font-mono font-bold text-[#C8FF2E]">
          404 • الصفحة مش موجودة
        </span>
        <h1 className="text-2xl font-black text-white leading-snug">
          يظهر إن الرابط ده اتغيّر أو مش مظبوط
        </h1>
        <p className="text-sm text-[#C8C8D6] leading-relaxed">
          مفيش قلق — تقدر ترجع للصفحة الرئيسية أو تدخل على لوحة التحكم وتشغّل بطاقتك علطول.
        </p>
        <div className="w-full flex flex-col gap-2.5 pt-2">
          <Link
            href="/"
            className="min-h-[48px] py-3 px-5 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center"
          >
            ارجع للرئيسية
          </Link>
          <Link
            href="/dashboard"
            className="min-h-[48px] py-3 px-5 kuwi-cta-violet rounded-2xl text-sm flex items-center justify-center"
          >
            افتح لوحة التحكم
          </Link>
        </div>
      </div>
    </div>
  );
}
