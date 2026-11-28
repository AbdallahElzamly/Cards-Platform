import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import ActivateCardClient from '@/components/cards/ActivateCardClient';
import { BusinessCard, Card, parseSocialLinks } from '@/types/smart-cards';

interface PageProps {
  params: Promise<{ code: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ActivateCardPage({ params }: PageProps) {
  const { code } = await params;

  if (!code) {
    notFound();
  }

  const normalizedCode = decodeURIComponent(code).trim().toUpperCase();

  const { data: card, error } = await supabaseAdmin
    .from('cards')
    .select('*')
    .eq('code', normalizedCode)
    .maybeSingle();

  if (error || !card) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">الكارت غير مسجل في النظام</h1>
          <p className="text-sm text-[#C8C8D6] mb-6">
            الكود ({normalizedCode}) مش موجود في قاعدة البيانات. اتأكد من الكود المطبوع على الكارت.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-[46px] items-center justify-center px-6 py-2.5 kuwi-cta-lime text-sm rounded-xl"
          >
            الرجوع للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  if (card.status === 'suspended') {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">هذا الكارت موقوف حالياً</h1>
          <p className="text-sm text-[#C8C8D6]">تواصل مع فريق KUWI لإعادة التفعيل.</p>
        </div>
      </div>
    );
  }

  const { data: existingBc } = await supabaseAdmin
    .from('business_cards')
    .select('*')
    .eq('card_id', card.id)
    .maybeSingle();

  let currentUser: { id: string; email?: string | null } | null = null;
  const env = getServerSupabaseEnv();
  if (env.isAuthConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      currentUser = user;
    } catch {
      // unauthenticated visitor
    }
  }

  const socials = parseSocialLinks(existingBc?.social_links);
  const isAdminProvisioned = Boolean(socials.admin_provisioned);

  if (
    card.status === 'active' &&
    card.owner_id &&
    !isAdminProvisioned &&
    currentUser &&
    (currentUser.id === card.owner_id || isSuperAdminEmail(currentUser.email))
  ) {
    redirect('/dashboard');
  }

  if (
    card.status === 'active' &&
    card.owner_id &&
    !isAdminProvisioned &&
    (!currentUser || (currentUser.id !== card.owner_id && !isSuperAdminEmail(currentUser.email)))
  ) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center flex flex-col gap-4">
          <h1 className="text-xl font-black text-white">هذا الكارت مفعّل بالفعل</h1>
          <p className="text-sm text-[#C8C8D6] leading-relaxed">
            لو انت صاحب الكارت ده، سجل دخول لحسابك عشان تعدّل بياناتك في أي وقت.
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            {existingBc?.slug && (
              <Link
                href={`/c/${existingBc.slug}`}
                className="min-h-[48px] py-3 px-5 kuwi-cta-lime rounded-xl text-sm flex items-center justify-center"
              >
                افتح البطاقة الرقمية
              </Link>
            )}
            <Link
              href="/auth/login?redirect=/dashboard"
              className="min-h-[48px] py-3 px-5 kuwi-glass-interactive rounded-xl text-sm font-bold text-white flex items-center justify-center"
            >
              تسجيل الدخول لتعديل الكارت
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ActivateCardClient
      card={card as Card}
      code={normalizedCode}
      existingBusinessCard={(existingBc as BusinessCard) || null}
      currentUserEmail={currentUser?.email || null}
    />
  );
}
