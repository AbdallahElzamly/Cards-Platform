import Link from 'next/link';
import OfflineRetryButton from '@/components/ui/OfflineRetryButton';

export default function OfflineFallbackPage() {
  return (
    <div
      className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased flex items-center justify-center p-4"
      dir="rtl"
    >
      <main className="w-full max-w-[410px] kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center gap-5">
        <div className="w-14 h-14 rounded-2xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-2xl flex items-center justify-center shadow-[0_10px_28px_-8px_rgba(200,255,46,0.6)]">
          K
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold mb-3">
            وضع عدم الاتصال • KUWI
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white">
            مفيش اتصال بالإنترنت حالياً
          </h1>
          <p className="text-xs sm:text-sm text-[#C8C8D6] mt-2 leading-relaxed">
            البطاقة دي لسه ما اتحفظتش على جهازك قبل كده. اتصل بالنت ثانية واحدة وافتحها عشان تشتغل معاك دايماً حتى لو مفيش شبكة.
          </p>
        </div>

        <div className="w-full flex flex-col gap-2.5">
          <OfflineRetryButton />
          <Link
            href="/"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] hover:text-white flex items-center justify-center"
          >
            الرجوع للصفحة الرئيسية
          </Link>
        </div>
      </main>
    </div>
  );
}
