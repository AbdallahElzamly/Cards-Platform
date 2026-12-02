'use client';

import React from 'react';
import Link from 'next/link';

export default function DashboardErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen kuwi-ambient-bg text-white flex items-center justify-center p-4 font-sans" dir="rtl">
      <div className="max-w-md w-full kuwi-glass rounded-3xl p-7 sm:p-8 text-center flex flex-col gap-4">
        <div className="w-12 h-12 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] font-black text-xl mx-auto flex items-center justify-center">
          !
        </div>
        <h1 className="text-xl font-black text-white">حصلت مشكلة بسيطة واحنا بنحمّل لوحتك</h1>
        <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
          اطمن، بيانات بطاقتك وعملائك محفوظة ومفيش حاجة اتأثرت. جرّب تحدث الصفحة دلوقتي.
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
            className="flex-1 min-h-[46px] px-5 py-2.5 kuwi-cta-lime rounded-2xl text-xs cursor-pointer"
          >
            جرّب تاني دلوقتي
          </button>
          <Link
            href="/dashboard"
            className="flex-1 min-h-[46px] px-5 py-2.5 kuwi-cta-violet rounded-2xl text-xs flex items-center justify-center"
          >
            تحديث اللوحة
          </Link>
        </div>
      </div>
    </div>
  );
}
