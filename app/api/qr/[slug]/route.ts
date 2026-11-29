import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { consumeRateLimit } from '@/lib/rate-limit';
import { appendQrSourceParam, generateQrSvg } from '@/lib/qr-download';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!slug || !/^[a-z0-9-]{2,80}$/i.test(slug)) {
    return NextResponse.json({ error: 'Invalid slug' }, { status: 400 });
  }

  const rate = await consumeRateLimit({
    scope: 'qr_download_ip',
    targetId: slug.toLowerCase(),
    maxRequests: 60,
    windowSeconds: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { data: card } = await supabaseAdmin
    .from('business_cards')
    .select('slug, is_active')
    .eq('slug', slug)
    .maybeSingle();

  if (!card || !card.is_active) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin || 'https://kuwi.eg';
  const targetUrl = appendQrSourceParam(`${origin}/c/${encodeURIComponent(card.slug)}`);
  const format = request.nextUrl.searchParams.get('format') === 'png' ? 'png' : 'svg';

  if (format === 'png') {
    const buffer = await QRCode.toBuffer(targetUrl, {
      width: 1024,
      errorCorrectionLevel: 'M',
      margin: 3,
      color: {
        dark: '#0B0B0F',
        light: '#FFFFFF',
      },
    });
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="kuwi-${encodeURIComponent(card.slug)}-qr.png"`,
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const svg = await generateQrSvg(targetUrl);
  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="kuwi-${encodeURIComponent(card.slug)}-qr.svg"`,
      'Cache-Control': 'public, max-age=300',
    },
  });
}
