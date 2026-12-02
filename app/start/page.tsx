import type { Metadata } from 'next';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import QuickOnboardingClient from '@/components/free/QuickOnboardingClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'إعداد بطاقتك في 30 ثانية | KUWI',
  description: 'جهّز بطاقتك الرقمية في 30 ثانية بالاسم واسم النشاط ورابط التقييم — بدون انتظار تفعيل الإيميل.',
};

export default async function QuickStartPage() {
  const env = getServerSupabaseEnv();
  let user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null =
    null;

  if (env.isAuthConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      user = data.user;
    } catch {
      // Unauthenticated visitor
    }
  }

  let existingProfile: {
    cardId: string;
    slug: string;
    fullName: string;
    company: string | null;
  } | null = null;

  if (user?.id && env.isAdminConfigured) {
    try {
      const { data: ownedCard } = await supabaseAdmin
        .from('cards')
        .select('id')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (ownedCard?.id) {
        const { data: bc } = await supabaseAdmin
          .from('business_cards')
          .select('slug, full_name, company')
          .eq('card_id', ownedCard.id)
          .maybeSingle();

        if (bc?.slug) {
          existingProfile = {
            cardId: ownedCard.id,
            slug: bc.slug,
            fullName: bc.full_name,
            company: bc.company,
          };
        }
      }
    } catch {
      // Safe fallback
    }
  }

  const defaultName =
    typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';

  return (
    <QuickOnboardingClient
      isAuthenticated={Boolean(user)}
      userEmail={user?.email || null}
      defaultName={defaultName}
      existingProfile={existingProfile}
    />
  );
}
