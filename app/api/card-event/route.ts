import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import { consumeRateLimit } from '@/lib/rate-limit';

const ALLOWED_EVENTS = new Set([
  'call',
  'whatsapp',
  'linkedin',
  'instagram',
  'facebook',
  'save_contact',
  'email',
  'website',
  'google_review',
  'other',
]);

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|preview|curl|wget|headless|lighthouse/i;

export async function POST(request: Request) {
  try {
    const hdrs = await headers();
    const ua = hdrs.get('user-agent') || '';
    if (!ua || BOT_UA_PATTERN.test(ua)) {
      return NextResponse.json({ ok: true, skipped: 'bot' });
    }

    // Exclude logged-in users (including card owner) from analytics counts
    try {
      const env = getServerSupabaseEnv();
      if (env.isAuthConfigured) {
        const supabase = await createSupabaseServerClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          return NextResponse.json({ ok: true, skipped: 'authenticated' });
        }
      }
    } catch {
      // Ignore auth read errors
    }

    const body = (await request.json().catch(() => null)) as {
      cardId?: string;
      eventType?: string;
      source?: string;
    } | null;

    const cardId = (body?.cardId || '').trim();
    const eventType = (body?.eventType || '').trim();
    const rawSource = (body?.source || '').trim();
    const source =
      rawSource === 'nfc' || rawSource === 'qr' || rawSource === 'share' ? rawSource : 'direct';

    if (!cardId || !ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json({ error: 'Invalid event payload' }, { status: 400 });
    }

    const rate = await consumeRateLimit({
      scope: 'card_event',
      targetId: `${cardId}:${eventType}`,
      maxRequests: 10,
      windowSeconds: 600,
    });

    if (!rate.allowed) {
      return NextResponse.json({ ok: true, skipped: 'rate_limit' });
    }

    const admin = getSupabaseAdmin();
    const { data: card } = await admin
      .from('cards')
      .select('id, status')
      .eq('id', cardId)
      .maybeSingle();

    if (!card || card.status === 'suspended') {
      return NextResponse.json({ ok: false }, { status: 404 });
    }

    const { error } = await admin.from('card_events').insert({
      card_id: cardId,
      event_type: eventType,
      source,
    });

    if (
      error &&
      error.code !== '42P01' &&
      error.code !== 'PGRST205' &&
      !error.message?.includes('card_events')
    ) {
      console.error('card_events insert error:', error);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/card-event error:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
