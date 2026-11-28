import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getMerchantLoyaltyDashboard } from '@/app/actions/loyalty-merchant';
import { merchantSignOutAction } from '@/app/actions/auth';
import MerchantLoyaltyDashboard from '@/components/loyalty/MerchantLoyaltyDashboard';

const SQL_QUICK_FIX = `GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_programs, public.loyalty_members, public.loyalty_visits, public.loyalty_vouchers TO authenticated;`;

export default async function MerchantDashboardView({
  businessId,
}: {
  businessId?: string;
}) {
  const result = await getMerchantLoyaltyDashboard(businessId);

  if (!result.success && result.reason === 'UNAUTHENTICATED') {
    const target = businessId
      ? `/dashboard/loyalty/${encodeURIComponent(businessId)}`
      : '/dashboard/loyalty';
    redirect(`/auth/login?redirect=${encodeURIComponent(target)}`);
  }

  if (
    !result.success &&
    (result.reason === 'NO_LOYALTY_PROGRAM' || result.reason === 'FORBIDDEN_ROLE')
  ) {
    redirect('/dashboard');
  }

  if (!result.success || !result.data) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-xl w-full kuwi-glass rounded-3xl p-7 sm:p-8">
          <h1 className="text-xl font-black text-white mb-2">
            خطوة تهيئة مطلوبة لقاعدة البيانات
          </h1>
          <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed mb-4">
            {result.error}
          </p>

          {result.reason === 'DB_PERMISSION_DENIED' && (
            <div className="mb-5">
              <p className="text-xs font-bold text-[#C8FF2E] mb-2">
                انسخ الكود ده وشغّله مرة واحدة داخل Supabase SQL Editor:
              </p>
              <pre
                dir="ltr"
                className="bg-black/70 border border-white/10 text-[#C8FF2E] p-4 rounded-2xl text-[11px] font-mono overflow-x-auto leading-relaxed text-left"
              >
                {SQL_QUICK_FIX}
              </pre>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/loyalty"
              className="min-h-[44px] px-5 py-2.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center"
            >
              إعادة المحاولة
            </Link>
            <form action={merchantSignOutAction}>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2.5 kuwi-glass-interactive text-[#C8C8D6] font-bold rounded-xl text-xs cursor-pointer"
              >
                تسجيل الخروج
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return <MerchantLoyaltyDashboard key={result.data.program.id} initialData={result.data} />;
}
