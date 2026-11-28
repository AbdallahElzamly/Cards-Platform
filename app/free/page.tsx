import type { Metadata } from 'next';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import FreeProfileSignupClient from '@/components/free/FreeProfileSignupClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'اعمل بروفايلك المجاني | KUWI',
  description:
    'أنشئ بروفايلك الرقمي المجاني على KUWI في دقيقة ببياناتك وروابطك وزر حفظ جهة الاتصال، واطلب كارتك الذكي وقت ما تحب.',
};

export default async function FreeProfilePage() {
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
    jobTitle: string | null;
    phone: string | null;
    whatsapp: string | null;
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
          .select('slug, full_name, job_title, phone, whatsapp')
          .eq('card_id', ownedCard.id)
          .maybeSingle();

        if (bc?.slug) {
          existingProfile = {
            cardId: ownedCard.id,
            slug: bc.slug,
            fullName: bc.full_name,
            jobTitle: bc.job_title,
            phone: bc.phone,
            whatsapp: bc.whatsapp,
          };
        }
      }
    } catch {
      // Allow clean fallback to signup screen
    }
  }

  const defaultName =
    typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';

  return (
    <FreeProfileSignupClient
      isAuthenticated={Boolean(user)}
      userEmail={user?.email || null}
      defaultName={defaultName}
      existingProfile={existingProfile}
    />
  );
}
