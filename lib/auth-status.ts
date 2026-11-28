import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';

export async function getIsAuthenticated(): Promise<boolean> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAuthConfigured) return false;
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return Boolean(user);
  } catch {
    return false;
  }
}
