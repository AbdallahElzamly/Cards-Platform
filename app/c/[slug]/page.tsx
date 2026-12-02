import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { normalizeTrafficSource, recordCardScan } from '@/lib/record-scan';
import { BusinessCard, parseSocialLinks } from '@/types/smart-cards';
import SmartBusinessCardClient from '@/components/cards/SmartBusinessCardClient';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lost?: string; activated?: string; counted?: string; src?: string }>;
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  if (!slug) {
    return {};
  }

  const { data: card } = await supabaseAdmin
    .from('business_cards')
    .select('full_name, job_title, company, bio, is_active')
    .eq('slug', slug)
    .maybeSingle();

  if (!card || !card.is_active) {
    return {
      title: 'KUWI Smart Card',
    };
  }

  const subtitle = [card.job_title, card.company].filter(Boolean).join(' • ');
  const description = card.bio || subtitle || 'البطاقة الرقمية الذكية من KUWI';

  return {
    title: `${card.full_name} | KUWI`,
    description,
    manifest: `/api/card-manifest/${encodeURIComponent(slug)}`,
    appleWebApp: {
      capable: true,
      title: card.full_name,
      statusBarStyle: 'black-translucent',
    },
    icons: {
      icon: '/icons/icon-192.png',
      apple: '/icons/apple-touch-icon.png',
    },
  };
}

export default async function BusinessCardPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;

  if (!slug) {
    notFound();
  }

  // 1. Fetch business card by slug
  const { data: card, error } = await supabaseAdmin
    .from('business_cards')
    .select('*')
    .eq('slug', slug)
    .single();

  if (error || !card || !card.is_active) {
    notFound();
  }

  // 2. Fetch parent card ownership & check current viewer auth (to exclude owner & logged-in users from visits)
  type ParentCardRef = {
    id: string;
    owner_id: string | null;
    status: string;
    product?: string | null;
    deleted_at?: string | null;
  };
  let parentCard: ParentCardRef | null = null;
  if (card.card_id) {
    const { data: pCard } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('id', card.card_id)
      .maybeSingle();
    parentCard = pCard as ParentCardRef | null;
  }

  if (parentCard?.deleted_at) {
    notFound();
  }

  let isAuthenticated = false;
  let isOwner = false;
  try {
    const env = getServerSupabaseEnv();
    if (env.isAuthConfigured) {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        isAuthenticated = true;
        isOwner = Boolean(
          (parentCard?.owner_id && parentCard.owner_id === user.id) ||
            isSuperAdminEmail(user.email)
        );
      }
    }
  } catch {
    // Unauthenticated public visitor
  }

  const hdrs = await headers();
  const isSwPrecache = hdrs.get('x-kuwi-sw-precache') === '1';
  const source = normalizeTrafficSource(sp.src);

  // Exclude SW precache, owner, all logged-in users, already-counted /q redirects, and just-activated visits
  if (
    card.card_id &&
    !isSwPrecache &&
    !isAuthenticated &&
    sp.counted !== '1' &&
    sp.activated !== '1'
  ) {
    await recordCardScan(card.card_id, source);
  }

  const cardSocials = parseSocialLinks(card.social_links);
  const isLost =
    parentCard?.status === 'lost' ||
    Boolean(cardSocials.lost_mode) ||
    sp.lost === 'true';

  return (
    <SmartBusinessCardClient
      card={card as BusinessCard}
      cardId={card.card_id}
      cardProduct={parentCard?.product || 'business'}
      isOwner={isOwner}
      isLost={isLost}
      isActivatedJustNow={sp.activated === '1'}
      leadSource={source}
    />
  );
}
