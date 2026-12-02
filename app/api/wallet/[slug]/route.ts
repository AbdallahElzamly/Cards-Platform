import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  buildAppleWalletPassJson,
  buildGoogleWalletPassObject,
} from '@/lib/wallet-pass';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!slug || !/^[a-z0-9-]{2,80}$/i.test(slug)) {
    return NextResponse.json({ error: 'Invalid slug' }, { status: 400 });
  }

  const rate = await consumeRateLimit({
    scope: 'wallet_json_ip',
    targetId: slug.toLowerCase(),
    maxRequests: 60,
    windowSeconds: 600,
  });
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { data: card } = await supabaseAdmin
    .from('business_cards')
    .select('slug, full_name, job_title, company, phone, email, website, is_active')
    .eq('slug', slug)
    .maybeSingle();

  if (!card || !card.is_active) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  const provider =
    request.nextUrl.searchParams.get('provider') === 'google' ? 'google' : 'apple';
  const origin =
    process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin || 'https://kuwi.eg';

  if (provider === 'google') {
    const payload = buildGoogleWalletPassObject(card, origin);
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="kuwi-${encodeURIComponent(card.slug)}-google-wallet.json"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const passJson = buildAppleWalletPassJson(card, origin);
  return new NextResponse(JSON.stringify(passJson, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="kuwi-${encodeURIComponent(card.slug)}-apple-pass.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
