import { Suspense } from 'react';
import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { parseAdminCardsSearchParams } from '@/lib/admin-cards-query';
import { getAdminDashboardData } from '@/app/actions/admin';
import AdminBatchDashboard from '@/components/admin/AdminBatchDashboard';

export const dynamic = 'force-dynamic';

interface AdminPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const env = getServerSupabaseEnv();
  if (!env.isAuthConfigured) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">إعدادات البيئة غير مكتملة</h1>
          <p className="text-sm text-[#C8C8D6]">تأكد من ضبط مفاتيح Supabase في إعدادات السيرفر.</p>
        </div>
      </div>
    );
  }

  let userEmail: string | null = null;
  let loadFailed = false;

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userEmail = user?.email || null;
  } catch (err) {
    console.error('AdminPage auth error:', err);
    loadFailed = true;
  }

  if (loadFailed) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">تعذر تحميل لوحة المشرف</h1>
          <p className="text-sm text-[#C8C8D6]">تأكد من ضبط SUPABASE_SERVICE_ROLE_KEY ثم حاول مجدداً.</p>
        </div>
      </div>
    );
  }

  if (!userEmail) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">تسجيل دخول المشرف</h1>
          <p className="text-sm text-[#C8C8D6] mb-6">
            يرجى تسجيل الدخول بحساب مشرف المنصة للوصول إلى مركز القيادة والإدارة الشامل.
          </p>
          <Link
            href="/auth/login?redirect=/admin"
            className="inline-flex min-h-[48px] items-center justify-center px-6 py-3 kuwi-cta-lime rounded-xl text-sm"
          >
            تسجيل الدخول الآن
          </Link>
        </div>
      </div>
    );
  }

  if (!isSuperAdminEmail(userEmail)) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">حساب غير مضاف كمشرف عام</h1>
          <p className="text-sm text-[#C8C8D6] mb-4 leading-relaxed">
            أنت مسجل حالياً بالبريد (<span className="font-mono text-white">{userEmail}</span>). لإدارة كروتك أو شركتك اذهب للوحة التحكم.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex min-h-[48px] items-center justify-center px-6 py-3 kuwi-cta-lime rounded-xl text-sm"
          >
            الانتقال إلى لوحة التحكم
          </Link>
        </div>
      </div>
    );
  }

  const rawSearch = await searchParams;
  const parsedQuery = parseAdminCardsSearchParams(rawSearch);
  const dashboardData = await getAdminDashboardData(parsedQuery);

  return (
    <Suspense fallback={<div className="min-h-screen kuwi-ambient-bg" />}>
      <AdminBatchDashboard
        initialCardsPage={dashboardData.initialCardsPage}
        initialAnalytics={dashboardData.initialAnalytics}
        batches={dashboardData.batches}
        companies={dashboardData.companies}
        companyCardCounts={dashboardData.companyCardCounts}
        loyaltyPrograms={dashboardData.loyaltyPrograms}
        auditLogs={dashboardData.auditLogs}
        schemaReady={dashboardData.schemaReady}
        targetChanges={dashboardData.targetChanges}
        faultReports={dashboardData.faultReports}
        scanCities={dashboardData.scanCities}
        dailyScans={dashboardData.dailyScans}
        clientReviews={dashboardData.clientReviews}
        clientChallenges={dashboardData.clientChallenges}
        permissionMatrix={dashboardData.permissionMatrix}
        stats={dashboardData.stats}
        adminEmail={dashboardData.adminEmail || userEmail}
        initialTab={parsedQuery.tab}
        loadErrors={dashboardData.loadErrors}
      />
    </Suspense>
  );
}
