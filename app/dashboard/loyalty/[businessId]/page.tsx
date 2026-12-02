import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import { hasMerchantLoyaltyRole } from '@/lib/loyalty-auth';
import MerchantDashboardView from '@/components/loyalty/MerchantDashboardView';

export const dynamic = 'force-dynamic';

interface BusinessDashboardProps {
  params: Promise<{ businessId: string }>;
}

export default async function MerchantBusinessLoyaltyPage({
  params,
}: BusinessDashboardProps) {
  const { businessId } = await params;
  const target = `/dashboard/loyalty/${encodeURIComponent(businessId)}`;
  const env = getServerSupabaseEnv();
  if (!env.isAuthConfigured) {
    redirect(`/auth/login?redirect=${encodeURIComponent(target)}`);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/auth/login?redirect=${encodeURIComponent(target)}`);
  }

  if (!hasMerchantLoyaltyRole(user)) {
    redirect('/dashboard');
  }

  return <MerchantDashboardView businessId={businessId} />;
}
