import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { CardSurfaceTheme, parseSocialLinks } from '@/types/smart-cards';

const MANIFEST_THEME_COLORS: Record<
  CardSurfaceTheme,
  { background_color: string; theme_color: string }
> = {
  obsidian: { background_color: '#000000', theme_color: '#000000' },
  titanium: { background_color: '#181818', theme_color: '#181818' },
  pearl: { background_color: '#F3F4F6', theme_color: '#FFFFFF' },
  emerald: { background_color: '#000000', theme_color: '#000000' },
  amber: { background_color: '#131209', theme_color: '#131209' },
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!slug) {
    return NextResponse.json({ error: 'Slug is required' }, { status: 400 });
  }

  const { data: card, error } = await supabaseAdmin
    .from('business_cards')
    .select('full_name, job_title, company, social_links, is_active')
    .eq('slug', slug)
    .maybeSingle();

  if (error || !card || !card.is_active) {
    return NextResponse.json({ error: 'Business card not found' }, { status: 404 });
  }

  const socials = parseSocialLinks(card.social_links);
  const themeKey: CardSurfaceTheme =
    socials.surface_theme && MANIFEST_THEME_COLORS[socials.surface_theme]
      ? socials.surface_theme
      : 'obsidian';
  const colors = MANIFEST_THEME_COLORS[themeKey];

  const encodedSlug = encodeURIComponent(slug);
  const fullName = (card.full_name || 'KUWI Card').trim();
  const shortName = fullName.slice(0, 24) || 'KUWI Card';
  const description =
    [card.job_title, card.company].filter(Boolean).join(' • ') || 'البطاقة الرقمية الذكية من KUWI';

  const manifestBody = {
    id: `/c/${encodedSlug}`,
    name: `${fullName} | KUWI`,
    short_name: shortName,
    description,
    start_url: `/c/${encodedSlug}`,
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    dir: 'rtl',
    lang: 'ar',
    background_color: colors.background_color,
    theme_color: colors.theme_color,
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  return new NextResponse(JSON.stringify(manifestBody), {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
    },
  });
}
