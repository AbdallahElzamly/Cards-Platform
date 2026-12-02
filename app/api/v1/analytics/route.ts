import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { authenticateApiRequest } from '@/lib/api-auth';
import { computePerCardAnalytics } from '@/lib/card-analytics';
import { AnalyticsDateRangeKey } from '@/types/smart-cards';

export async function GET(request: NextRequest) {
  const auth = await authenticateApiRequest(request, 'analytics:read');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rawRange = request.nextUrl.searchParams.get('range') || '30d';
  const rangeKey: AnalyticsDateRangeKey =
    rawRange === '7d' || rawRange === '14d' || rawRange === '90d' ? rawRange : '30d';

  const { data: cards } = await supabaseAdmin
    .from('cards')
    .select('id, code')
    .eq('owner_id', auth.ownerId);

  const cardIds = (cards || []).map((c) => c.id);
  if (cardIds.length === 0) {
    return NextResponse.json({ range: rangeKey, cards: [] });
  }

  const windowIso = new Date(Date.now() - 180 * 86400 * 1000).toISOString();
  const [{ data: bcs }, { data: scans }, { data: events }] = await Promise.all([
    supabaseAdmin.from('business_cards').select('id, card_id, slug, full_name').in('card_id', cardIds),
    supabaseAdmin
      .from('scans')
      .select('card_id, scanned_at, source, device_type, city, country')
      .in('card_id', cardIds)
      .gte('scanned_at', windowIso),
    supabaseAdmin
      .from('card_events')
      .select('card_id, event_type, source, created_at')
      .in('card_id', cardIds)
      .gte('created_at', windowIso),
  ]);

  const bcIds = (bcs || []).map((b) => b.id);
  const { data: leads } =
    bcIds.length > 0
      ? await supabaseAdmin
          .from('card_leads')
          .select('business_card_id, created_at, source')
          .in('business_card_id', bcIds)
      : { data: [] };

  const bcByCard = new Map((bcs || []).map((b) => [b.card_id, b]));

  const perCard = (cards || []).map((c) => {
    const bc = bcByCard.get(c.id);
    const cardScans = (scans || []).filter((s) => s.card_id === c.id);
    const cardEvents = (events || []).filter((e) => e.card_id === c.id);
    const cardLeads = bc ? (leads || []).filter((l) => l.business_card_id === bc.id) : [];

    const summary = computePerCardAnalytics({
      scans: cardScans,
      events: cardEvents,
      leads: cardLeads,
      rangeKey,
    });

    return {
      card_id: c.id,
      code: c.code,
      slug: bc?.slug || null,
      full_name: bc?.full_name || null,
      views: summary.views,
      previous_period_views: summary.previousPeriodViews,
      views_delta_pct: summary.viewsDeltaPct,
      nfc_taps: summary.nfcTaps,
      qr_scans: summary.qrScans,
      link_clicks: summary.linkClicks,
      leads_count: summary.leadsCount,
      conversion_rate_pct: summary.conversionRate,
      top_cities: summary.topCities,
      devices: summary.devices.map((d) => ({ key: d.key, count: d.count, pct: d.pct })),
    };
  });

  return NextResponse.json({
    range: rangeKey,
    cards: perCard,
  });
}
