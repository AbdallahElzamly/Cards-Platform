import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { authenticateApiRequest } from '@/lib/api-auth';
import { normalizeEgyptianPhone } from '@/lib/loyalty-crypto';
import { computeLeadScore, sanitizeTagsList } from '@/lib/lead-scoring';
import { dispatchUserWebhooks } from '@/lib/webhooks';

export async function GET(request: NextRequest) {
  const auth = await authenticateApiRequest(request, 'leads:read');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const limitParam = Number(request.nextUrl.searchParams.get('limit') || 50);
  const limit = Number.isFinite(limitParam) ? Math.min(200, Math.max(1, Math.round(limitParam))) : 50;
  const since = request.nextUrl.searchParams.get('since')?.trim() || '';

  const { data: cards } = await supabaseAdmin
    .from('cards')
    .select('id, code')
    .eq('owner_id', auth.ownerId);

  const cardIds = (cards || []).map((c) => c.id);
  if (cardIds.length === 0) {
    return NextResponse.json({ count: 0, leads: [] });
  }

  const { data: bcs } = await supabaseAdmin
    .from('business_cards')
    .select('id, card_id, slug, full_name')
    .in('card_id', cardIds);

  const bcIds = (bcs || []).map((b) => b.id);
  if (bcIds.length === 0) {
    return NextResponse.json({ count: 0, leads: [] });
  }

  const bcMap = new Map((bcs || []).map((b) => [b.id, b]));

  let query = supabaseAdmin
    .from('card_leads')
    .select('*')
    .in('business_card_id', bcIds)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (since && !Number.isNaN(Date.parse(since))) {
    query = query.gte('created_at', new Date(since).toISOString());
  }

  const { data: leads, error } = await query;
  if (error) {
    return NextResponse.json({ error: 'Failed to load leads.' }, { status: 500 });
  }

  const formatted = (leads || []).map((l) => {
    const bc = bcMap.get(l.business_card_id);
    return {
      id: l.id,
      card_slug: bc?.slug || null,
      card_owner: bc?.full_name || null,
      visitor_name: l.visitor_name,
      visitor_phone: l.visitor_phone,
      visitor_email: l.visitor_email || null,
      visitor_note: l.visitor_note || null,
      source: l.source || 'direct',
      stage: l.stage || 'new',
      lead_score: typeof l.lead_score === 'number' ? l.lead_score : computeLeadScore(l),
      tags: Array.isArray(l.tags) ? l.tags : [],
      crm_notes: l.crm_notes || null,
      created_at: l.created_at,
    };
  });

  // Zapier polling works cleanly with a JSON array or top-level leads list; include both metadata & items
  return NextResponse.json({ count: formatted.length, leads: formatted });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateApiRequest(request, 'leads:write');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const slug = typeof body.card_slug === 'string' ? body.card_slug.trim() : '';
  const visitorName = typeof body.visitor_name === 'string' ? body.visitor_name.trim().slice(0, 80) : '';
  const visitorPhoneRaw = typeof body.visitor_phone === 'string' ? body.visitor_phone.trim() : '';
  const visitorEmail = typeof body.visitor_email === 'string' ? body.visitor_email.trim().slice(0, 120) : '';
  const visitorNote = typeof body.visitor_note === 'string' ? body.visitor_note.trim().slice(0, 500) : '';
  const tags = sanitizeTagsList(body.tags);

  if (!visitorName || visitorName.length < 2) {
    return NextResponse.json({ error: 'visitor_name (2-80 chars) is required.' }, { status: 400 });
  }

  const canonicalPhone = normalizeEgyptianPhone(visitorPhoneRaw);
  const cleanPhone = canonicalPhone ? `0${canonicalPhone.slice(3)}` : visitorPhoneRaw.replace(/[^\d+]/g, '').slice(0, 20);
  if (cleanPhone.length < 8) {
    return NextResponse.json({ error: 'Valid visitor_phone is required.' }, { status: 400 });
  }

  const { data: cards } = await supabaseAdmin
    .from('cards')
    .select('id')
    .eq('owner_id', auth.ownerId);

  const ownedCardIds = (cards || []).map((c) => c.id);
  if (ownedCardIds.length === 0) {
    return NextResponse.json({ error: 'No owned cards found for this API key.' }, { status: 404 });
  }

  let bcQuery = supabaseAdmin
    .from('business_cards')
    .select('id, slug, full_name')
    .in('card_id', ownedCardIds)
    .limit(1);

  if (slug) {
    bcQuery = supabaseAdmin
      .from('business_cards')
      .select('id, slug, full_name')
      .in('card_id', ownedCardIds)
      .eq('slug', slug)
      .limit(1);
  }

  const { data: bcRows } = await bcQuery;
  const targetBc = bcRows?.[0];
  if (!targetBc) {
    return NextResponse.json({ error: 'Target business card not found.' }, { status: 404 });
  }

  const leadScore = computeLeadScore({
    visitor_phone: cleanPhone,
    visitor_email: visitorEmail || null,
    visitor_note: visitorNote || null,
    source: 'api',
    tags,
    stage: 'new',
  });

  const { data: created, error: insertErr } = await supabaseAdmin
    .from('card_leads')
    .insert({
      business_card_id: targetBc.id,
      visitor_name: visitorName,
      visitor_phone: cleanPhone,
      visitor_email: visitorEmail || null,
      visitor_note: visitorNote || null,
      source: 'api',
      stage: 'new',
      lead_score: leadScore,
      tags,
    })
    .select('*')
    .single();

  if (insertErr || !created) {
    return NextResponse.json({ error: 'Failed to create lead.' }, { status: 500 });
  }

  await dispatchUserWebhooks(auth.ownerId, 'lead.created', {
    card_slug: targetBc.slug,
    owner_name: targetBc.full_name,
    visitor_name: visitorName,
    visitor_phone: cleanPhone,
    visitor_email: visitorEmail || null,
    source: 'api',
    lead_score: leadScore,
    stage: 'new',
  });

  return NextResponse.json({ success: true, lead: created }, { status: 201 });
}
