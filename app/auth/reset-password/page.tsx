import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import ResetPasswordClient from '@/components/auth/ResetPasswordClient';

export const dynamic = 'force-dynamic';

interface ResetPasswordPageProps {
  searchParams: Promise<{ stage?: string; email?: string; error?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const env = getServerSupabaseEnv();

  let hasActiveSession = false;
  if (env.isAuthConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      hasActiveSession = Boolean(user);
    } catch {
      hasActiveSession = false;
    }
  }

  const requestedUpdate = params.stage === 'update';
  const initialStage: 'request' | 'update' =
    requestedUpdate && hasActiveSession ? 'update' : 'request';
  const expiredError =
    params.error === 'expired' || (requestedUpdate && !hasActiveSession);

  return (
    <ResetPasswordClient
      initialStage={initialStage}
      initialEmail={params.email || ''}
      expiredError={expiredError}
      isServerConfigured={env.isAuthConfigured}
    />
  );
}
