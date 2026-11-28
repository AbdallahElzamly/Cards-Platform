import { redirect, notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { recordCardScan } from '@/lib/record-scan';

interface PageProps {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string }>;
}

export const dynamic = 'force-dynamic';

function sanitizeTableParam(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.trim().replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 16);
  return cleaned ? `?t=${encodeURIComponent(cleaned)}` : '';
}

export default async function DynamicGatewayPage({ params, searchParams }: PageProps) {
  const { code } = await params;
  const { t: tableParam } = await searchParams;

  if (!code) {
    notFound();
  }

  const decoded = decodeURIComponent(code).trim();
  const normalizedCode = decoded.toUpperCase();
  const normalizedSlug = decoded.toLowerCase();
  const tableQuery = sanitizeTableParam(tableParam);

  // 1. Look up code in cards table using exact uppercase normalized code
  const { data: card, error } = await supabaseAdmin
    .from('cards')
    .select('*')
    .eq('code', normalizedCode)
    .maybeSingle();

  if (error || !card) {
    // Support dynamic QR gateway links of the form /q/<loyalty-slug>?t=1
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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans" dir="rtl">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-sm border border-slate-100 p-8 text-center">
          <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            🔍
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">الكارت غير موجود</h1>
          <p className="text-sm text-slate-600 mb-6">
            عذراً، هذا الكارت ({normalizedCode}) غير مسجل في النظام أو تم إيقافه.
          </p>
        </div>
      </div>
    );
  }

  // Record scan (bot-filtered & rate-limited, best effort)
  await recordCardScan(card.id);

  // 2. If suspended
  if (card.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans" dir="rtl">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-sm border border-slate-100 p-8 text-center">
          <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            ⛔
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">الكارت موقوف مؤقتاً</h1>
          <p className="text-sm text-slate-600 mb-6">
            هذا الكارت تم تعليقه من قبل الإدارة أو صاحب الحساب.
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
        redirect(`/c/${businessCard.slug}?lost=true`);
      }
    }

    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4 font-sans" dir="rtl">
        <div className="max-w-md w-full bg-slate-800 rounded-3xl shadow-2xl p-8 text-center border border-amber-500/30">
          <div className="w-16 h-16 bg-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            ⚠️
          </div>
          <h1 className="text-xl font-bold mb-2">تنبيه: هذا الكارت مفقود / مبلغ عن فقدانه</h1>
          <p className="text-sm text-slate-300 mb-6">
            إذا عثرت على هذه البطاقة، يرجى التواصل مع مالكها أو تسليمها للإدارة المختصة.
          </p>
        </div>
      </div>
    );
  }

  // 4. If unclaimed -> redirect to activation
  if (card.status === 'unclaimed') {
    redirect(`/activate/${encodeURIComponent(card.code)}`);
  }

  // 5. If active -> route based on product type
  if (card.product === 'review') {
    const targetUrl = card.target_url && /^https?:\/\//i.test(card.target_url) ? card.target_url : '/';
    redirect(targetUrl);
  }

  if (card.product === 'business') {
    const { data: businessCard } = await supabaseAdmin
      .from('business_cards')
      .select('slug')
      .eq('card_id', card.id)
      .maybeSingle();

    if (businessCard?.slug) {
      redirect(`/c/${businessCard.slug}`);
    }
    redirect(`/activate/${encodeURIComponent(card.code)}`);
  }

  if (card.product === 'loyalty') {
    // Prefer strict per-program target_url (/l/<slug>) to prevent open redirects & support multi-tenant programs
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

  // Fallback if target entity missing
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans" dir="rtl">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-sm border border-slate-100 p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900 mb-2">الكارت غير مرتبط بصفحة نشطة</h1>
        <p className="text-sm text-slate-600">يرجى التواصل مع الدعم الفني أو صاحب الكارت.</p>
      </div>
    </div>
  );
}
