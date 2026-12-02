import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { recordCardScan } from '@/lib/record-scan';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import { parseSocialLinks } from '@/types/smart-cards';

interface PageProps {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string; src?: string }>;
}

export const dynamic = 'force-dynamic';

function sanitizeTableParam(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.trim().replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 16);
  return cleaned ? `?t=${encodeURIComponent(cleaned)}` : '';
}

export default async function DynamicGatewayPage({ params, searchParams }: PageProps) {
  const { code } = await params;
  const { t: tableParam, src } = await searchParams;

  if (!code) {
    notFound();
  }

  const decoded = decodeURIComponent(code).trim();
  const normalizedCode = decoded.toUpperCase();
  const normalizedSlug = decoded.toLowerCase();
  const tableQuery = sanitizeTableParam(tableParam);
  const scanSource = src === 'qr' ? 'qr' : 'nfc';

  // 1. Look up code in cards table using exact uppercase normalized code
  const { data: card, error } = await supabaseAdmin
    .from('cards')
    .select('*')
    .eq('code', normalizedCode)
    .maybeSingle();

  if (error || !card || (card as { deleted_at?: string | null }).deleted_at) {
    if (/^[a-z0-9-]+$/i.test(normalizedSlug)) {
      const { data: loyaltyBySlug } = await supabaseAdmin
        .from('loyalty_programs')
        .select('slug, is_active')
        .eq('slug', normalizedSlug)
        .eq('is_active', true)
        .maybeSingle();

      if (loyaltyBySlug?.slug) {
        redirect(`/l/${loyaltyBySlug.slug}${tableQuery}`);
      }
    }

    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">الكارت غير مسجل</h1>
          <p className="text-sm text-[#C8C8D6] mb-6">
            الكود ({normalizedCode}) مش مسجل في النظام أو تم إيقافه.
          </p>
          <Link href="/" className="inline-flex min-h-[46px] px-6 py-2.5 kuwi-cta-lime rounded-xl text-sm items-center justify-center">
            الرجوع للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  // Record scan (bot-filtered, owner/logged-in excluded, rate-limited)
  await recordCardScan(card.id, scanSource);

  // 2. If suspended
  if (card.status === 'suspended') {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">الكارت موقوف مؤقتاً</h1>
          <p className="text-sm text-[#C8C8D6]">
            الكارت ده موقوف حالياً من الإدارة أو صاحب الحساب.
          </p>
        </div>
      </div>
    );
  }

  // 3. If lost / recovery mode
  if (card.status === 'lost') {
    if (card.product === 'business') {
      const { data: businessCard } = await supabaseAdmin
        .from('business_cards')
        .select('slug')
        .eq('card_id', card.id)
        .maybeSingle();

      if (businessCard?.slug) {
        redirect(`/c/${businessCard.slug}?lost=true&counted=1&src=${scanSource}`);
      }
    }

    return (
      <div className="min-h-screen kuwi-ambient-bg text-white flex items-center justify-center p-4 font-sans" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center border-amber-400/40">
          <h1 className="text-xl font-black text-amber-300 mb-2">تنبيه: هذا الكارت مفقود</h1>
          <p className="text-sm text-[#C8C8D6]">
            لو لقيت البطاقة دي، تواصل مع صاحبها أو إدارة KUWI عشان نرجعها له.
          </p>
        </div>
      </div>
    );
  }

  // 4. If unclaimed -> redirect to activation
  if (card.status === 'unclaimed') {
    redirect(`/activate/${encodeURIComponent(card.code)}`);
  }

  // 5. If active -> route strictly based on product type (personal business cards NEVER open Google review links)
  if (card.product === 'review') {
    const { data: businessCard } = await supabaseAdmin
      .from('business_cards')
      .select('slug, social_links, google_review_url')
      .eq('card_id', card.id)
      .maybeSingle();

    const socials = businessCard ? parseSocialLinks(businessCard.social_links) : {};
    const reviewCandidate =
      (businessCard as { google_review_url?: string | null } | null)?.google_review_url ||
      socials.google_review_url ||
      card.target_url;

    const wantsDirectRedirect = socials.tap_opens_google_review !== false || !businessCard?.slug;
    if (wantsDirectRedirect && reviewCandidate) {
      const check = validateSafeExternalUrl(String(reviewCandidate));
      if (check.ok) {
        redirect(check.url);
      }
    }

    if (businessCard?.slug) {
      redirect(`/c/${businessCard.slug}?counted=1&src=${scanSource}`);
    }

    const fallbackCheck = validateSafeExternalUrl(card.target_url);
    redirect(fallbackCheck.ok ? fallbackCheck.url : '/');
  }

  if (card.product === 'business') {
    const { data: businessCard } = await supabaseAdmin
      .from('business_cards')
      .select('slug, social_links')
      .eq('card_id', card.id)
      .maybeSingle();

    if (businessCard) {
      const socials = parseSocialLinks(businessCard.social_links);

      if (socials.lost_mode && businessCard.slug) {
        redirect(`/c/${businessCard.slug}?lost=true&counted=1&src=${scanSource}`);
      }

      if (businessCard.slug) {
        redirect(`/c/${businessCard.slug}?counted=1&src=${scanSource}`);
      }
    }
    redirect(`/activate/${encodeURIComponent(card.code)}`);
  }

  if (card.product === 'loyalty') {
    if (card.target_url && /^\/l\/[a-z0-9-]+$/i.test(card.target_url)) {
      redirect(`${card.target_url}${tableQuery}`);
    }

    if (card.owner_id) {
      const { data: loyaltyProg } = await supabaseAdmin
        .from('loyalty_programs')
        .select('slug')
        .eq('owner_id', card.owner_id)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (loyaltyProg?.slug) {
        redirect(`/l/${loyaltyProg.slug}${tableQuery}`);
      }
    }
  }

  return (
    <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
      <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
        <h1 className="text-xl font-black text-white mb-2">الكارت غير مرتبط بصفحة نشطة</h1>
        <p className="text-sm text-[#C8C8D6]">تواصل مع الدعم الفني أو صاحب الكارت.</p>
      </div>
    </div>
  );
}
