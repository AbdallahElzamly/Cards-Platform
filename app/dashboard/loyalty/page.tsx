import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import { hasMerchantLoyaltyRole } from '@/lib/loyalty-auth';
import MerchantDashboardView from '@/components/loyalty/MerchantDashboardView';

export const dynamic = 'force-dynamic';

export default async function MerchantLoyaltyPage() {
  const env = getServerSupabaseEnv();
  if (!env.isAuthConfigured) {
    redirect('/auth/login?redirect=/dashboard/loyalty');
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?redirect=/dashboard/loyalty');
  }

  if (!hasMerchantLoyaltyRole(user)) {
    redirect('/dashboard');
  }

  return <MerchantDashboardView />;
}
