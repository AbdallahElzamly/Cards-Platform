import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { authenticateApiRequest } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  const auth = await authenticateApiRequest(request, 'cards:read');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { data: cards, error } = await supabaseAdmin
    .from('cards')
    .select('id, code, product, status, created_at')
    .eq('owner_id', auth.ownerId)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: 'Failed to load cards.' }, { status: 500 });
  }

  const cardIds = (cards || []).map((c) => c.id);
  const { data: bcs } =
    cardIds.length > 0
      ? await supabaseAdmin
          .from('business_cards')
          .select('id, card_id, slug, full_name, job_title, company, phone, email, website, is_active')
          .in('card_id', cardIds)
      : { data: [] };

  const bcMap = new Map((bcs || []).map((b) => [b.card_id, b]));
  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin || 'https://kuwi.eg';

  const items = (cards || []).map((c) => {
    const bc = bcMap.get(c.id);
    return {
      card_id: c.id,
      code: c.code,
      product: c.product,
      status: c.status,
      slug: bc?.slug || null,
      profile_url: bc?.slug ? `${origin}/c/${encodeURIComponent(bc.slug)}` : `${origin}/q/${encodeURIComponent(c.code)}`,
      full_name: bc?.full_name || null,
      job_title: bc?.job_title || null,
      company: bc?.company || null,
      created_at: c.created_at,
    };
  });

  return NextResponse.json({ count: items.length, cards: items });
}
