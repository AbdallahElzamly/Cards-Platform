import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { consumeRateLimit } from '@/lib/rate-limit';
import { buildCompactVCard, utf8ByteLength } from '@/lib/vcard-compact';
import { parseSocialLinks } from '@/types/smart-cards';

function escapeVCardText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!slug || !/^[a-z0-9-]{2,80}$/i.test(slug)) {
    return NextResponse.json({ error: 'Invalid slug' }, { status: 400 });
  }

  const rate = await consumeRateLimit({
    scope: 'vcard_download_ip',
    targetId: slug.toLowerCase(),
    maxRequests: 60,
    windowSeconds: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { data: card, error } = await supabaseAdmin
    .from('business_cards')
    .select('*')
    .eq('slug', slug)
    .single();

  if (error || !card || !card.is_active) {
    return NextResponse.json({ error: 'Business card not found' }, { status: 404 });
  }

  const socials = parseSocialLinks(card.social_links);
  const visibleFields = socials.visible_fields || {};
  const isFieldVisible = (key: string) => visibleFields[key] !== false;

  const phone = card.phone && isFieldVisible('phone') ? String(card.phone).trim() : '';
  const phone2 = socials.phone2 && isFieldVisible('phone2') ? String(socials.phone2).trim() : '';
  const whatsapp =
    card.whatsapp && isFieldVisible('whatsapp') && card.whatsapp !== phone && card.whatsapp !== phone2
      ? String(card.whatsapp).trim()
      : '';
  const email = card.email && isFieldVisible('email') ? String(card.email).trim() : '';
  const website = card.website && isFieldVisible('website') ? String(card.website).trim() : '';
  const bio = card.bio && isFieldVisible('bio') ? String(card.bio).trim() : '';

  const isCompactMode =
    request.nextUrl.searchParams.get('compact') === '1' ||
    request.nextUrl.searchParams.get('format') === 'ntag215';

  if (isCompactMode) {
    const appOrigin =
      process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin || 'https://kuwi.eg';
    const compact = buildCompactVCard({
      fullName: card.full_name || 'KUWI Card',
      phone: phone || whatsapp || phone2 || null,
      company: card.company,
      jobTitle: card.job_title,
      email: email || null,
      profileUrl: `${appOrigin}/c/${card.slug}`,
    });

    return new NextResponse(compact.vcard, {
      headers: {
        'Content-Type': 'text/vcard; charset=utf-8',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(slug)}-ntag215.vcf"`,
        'X-KUWI-VCard-Mode': 'ntag215',
        'X-KUWI-VCard-Bytes': String(compact.byteLength),
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const linkedin = socials.linkedin && isFieldVisible('linkedin') ? String(socials.linkedin).trim() : '';
  const instagram = socials.instagram && isFieldVisible('instagram') ? String(socials.instagram).trim() : '';
  const facebook = socials.facebook && isFieldVisible('facebook') ? String(socials.facebook).trim() : '';

  const safeName = escapeVCardText(card.full_name || 'KUWI Contact');

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN;CHARSET=UTF-8:${safeName}`,
    `N;CHARSET=UTF-8:${safeName};;;;`,
    card.company ? `ORG;CHARSET=UTF-8:${escapeVCardText(card.company)}` : '',
    card.job_title ? `TITLE;CHARSET=UTF-8:${escapeVCardText(card.job_title)}` : '',
    phone ? `TEL;TYPE=CELL,VOICE:${phone}` : '',
    phone2 ? `TEL;TYPE=WORK,VOICE:${phone2}` : '',
    whatsapp ? `TEL;TYPE=MSG:${whatsapp}` : '',
    email ? `EMAIL;TYPE=INTERNET:${email}` : '',
    website ? `URL:${website}` : '',
    linkedin ? `URL;TYPE=LinkedIn:${linkedin}` : '',
    instagram ? `URL;TYPE=Instagram:${instagram}` : '',
    facebook ? `URL;TYPE=Facebook:${facebook}` : '',
    bio ? `NOTE;CHARSET=UTF-8:${escapeVCardText(bio)}` : '',
    'END:VCARD',
  ].filter(Boolean);

  const vcard = lines.join('\r\n');
  const bytes = utf8ByteLength(vcard);

  return new NextResponse(vcard, {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${encodeURIComponent(slug)}.vcf"`,
      'X-KUWI-VCard-Mode': 'full',
      'X-KUWI-VCard-Bytes': String(bytes),
    },
  });
}
