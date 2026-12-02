import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getMemberCardState } from '@/app/actions/loyalty';
import CustomerLoyaltyCard from '@/components/loyalty/CustomerLoyaltyCard';
import { PublicLoyaltyProgram } from '@/types/loyalty';

export const dynamic = 'force-dynamic';

const SAFE_PUBLIC_COLUMNS =
  'id, slug, business_name, logo_url, primary_color, stamps_required, min_bill_egp, reward_title, reward_terms, cooldown_hours, is_active, v2_scratch_enabled, v2_double_stamp_active, created_at';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ t?: string }>;
}

function ServiceUnavailableFallback({ slug }: { slug: string }) {
  return (
    <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
      <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
        <h1 className="text-xl font-black text-white mb-2">
          المطعم غير متاح حالياً أو الاتصال ضعيف
        </h1>
        <p className="text-xs text-[#C8C8D6] leading-relaxed mb-6">
          اتأكد من اتصال الإنترنت أو بلغ الكاشير يفعّل برنامج الولاء وجرب تاني.
        </p>
        <Link
          href={`/l/${encodeURIComponent(slug)}`}
          className="inline-flex min-h-[48px] items-center justify-center w-full py-3 px-4 kuwi-cta-lime rounded-2xl text-sm"
        >
          إعادة المحاولة
        </Link>
      </div>
    </div>
  );
}

async function LoyaltyContent({ slug, tableCode }: { slug: string; tableCode?: string }) {
  let rawProgram: PublicLoyaltyProgram | null = null;
  let dbUnavailable = false;

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('loyalty_programs')
      .select(SAFE_PUBLIC_COLUMNS)
      .eq('slug', slug.toLowerCase())
      .maybeSingle();

    if (error) {
      console.error('/l/[slug] program fetch error:', error);
      dbUnavailable = true;
    } else {
      rawProgram = data as PublicLoyaltyProgram | null;
    }
  } catch (err) {
    console.error('/l/[slug] unexpected error:', err);
    dbUnavailable = true;
  }

  if (dbUnavailable) {
    return <ServiceUnavailableFallback slug={slug} />;
  }

  if (!rawProgram || !rawProgram.is_active) {
    notFound();
  }

  const cardState = await getMemberCardState(rawProgram.slug);

  return (
    <CustomerLoyaltyCard
      slug={rawProgram.slug}
      program={rawProgram}
      initialMember={cardState.member || null}
      initialActiveVoucher={cardState.activeVoucher || null}
      initialCooldown={cardState.status === 'cooldown'}
      remainingHours={cardState.remainingHours || 0}
      remainingMinutes={cardState.remainingMinutes || 0}
      tableCode={tableCode}
    />
  );
}

export default async function LoyaltyCustomerPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { t: tableCode } = await searchParams;

  if (!slug) {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center text-[#C8C8D6] text-sm font-bold">
          جاري فتح كارت الولاء...
        </div>
      }
    >
      <LoyaltyContent slug={slug} tableCode={tableCode} />
    </Suspense>
  );
}
