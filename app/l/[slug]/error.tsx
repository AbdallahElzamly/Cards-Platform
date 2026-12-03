'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function LoyaltyError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Loyalty page error:', error);
  }, [error]);

  return (
    <div
      className="min-h-screen kuwi-ambient-bg text-white flex items-center justify-center p-4 font-sans antialiased"
      dir="rtl"
    >
      <div
        role="alert"
        className="max-w-md w-full kuwi-glass rounded-3xl p-7 sm:p-8 text-center flex flex-col gap-4"
      >
        <div
          aria-hidden="true"
          className="w-12 h-12 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] font-black text-xl mx-auto flex items-center justify-center"
        >
          !
        </div>
        <h1 className="text-xl font-black text-white leading-snug">
          المطعم غير متاح حالياً أو الاتصال ضعيف
        </h1>
        <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
          حصلت مشكلة مؤقتة واحنا بنحمّل صفحة الولاء. اطمن، زياراتك محفوظة — جرّب تاني دلوقتي أو اسأل الكاشير.
        </p>
        {error?.digest && (
          <p className="text-[11px] font-mono text-[#9A9AB0]" dir="ltr">
            Ref: {error.digest}
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 min-h-[48px] px-5 py-3 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F]"
          >
            جرّب تاني دلوقتي
          </button>
          <Link
            href="/"
            className="flex-1 min-h-[48px] px-5 py-3 kuwi-cta-violet rounded-2xl text-sm flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F]"
          >
            الصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
