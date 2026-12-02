import React from 'react';

interface KuwiBrandedLoaderProps {
  message?: string;
}

export default function KuwiBrandedLoader({
  message = 'جاري تجهيز بطاقة KUWI...',
}: KuwiBrandedLoaderProps) {
  return (
    <div
      className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white"
      dir="rtl"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-[400px] kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center gap-5">
        <div className="w-14 h-14 rounded-2xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-2xl flex items-center justify-center shadow-[0_10px_28px_-8px_rgba(200,255,46,0.65)]">
          K
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="text-base font-black text-white">KUWI</div>
          <p className="text-xs sm:text-sm text-[#C8C8D6]">{message}</p>
        </div>

        <div className="w-full flex flex-col gap-2.5 pt-1" aria-hidden="true">
          <div className="h-11 w-full rounded-2xl bg-[#7C3AED]/20 border border-[#7C3AED]/30" />
          <div className="grid grid-cols-2 gap-2.5">
            <div className="h-12 rounded-2xl bg-white/[0.06] border border-white/10" />
            <div className="h-12 rounded-2xl bg-white/[0.06] border border-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}
