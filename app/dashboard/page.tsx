import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { hasMerchantLoyaltyRole } from '@/lib/loyalty-auth';
import UnifiedClientDashboard from '@/components/dashboard/UnifiedClientDashboard';
import {
  BusinessCard,
  Card,
  CardAnalyticsData,
  CardLead,
  CardStatus,
  CardWithDetails,
  Company,
  DailySeriesPoint,
  parseSocialLinks,
} from '@/types/smart-cards';

export const dynamic = 'force-dynamic';

function buildDateKeys(days: number): Array<{ date: string; label: string }> {
  const result: Array<{ date: string; label: string }> = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
    result.push({ date: iso, label });
  }
  return result;
}

function computeWowPercent(current: number, previous: number): number | null {
  if (current === 0 && previous === 0) return null;
  if (previous === 0) return 100;
  return Math.round(((current - previous) / previous) * 100);
}

interface RawScanRow {
  card_id: string;
  scanned_at: string;
  source?: string | null;
  device_type?: string | null;
  city?: string | null;
  country?: string | null;
}

interface RawEventRow {
  card_id: string;
  event_type: string;
  source?: string | null;
  created_at: string;
}

function buildAnalyticsForCard(
  cardScans: RawScanRow[],
  cardEvents: RawEventRow[],
  cardLeads: CardLead[]
): CardAnalyticsData {
  const keys30 = buildDateKeys(30);
  const scanCountByDay = new Map<string, number>();
  for (const k of keys30) scanCountByDay.set(k.date, 0);

  const nowMs = Date.now();
  const sevenDaysMs = 7 * 86400 * 1000;
  const fourteenDaysMs = 14 * 86400 * 1000;

  let scansCurr7 = 0;
  let scansPrev7 = 0;

  for (const s of cardScans) {
    const day = s.scanned_at.slice(0, 10);
    if (scanCountByDay.has(day)) {
      scanCountByDay.set(day, (scanCountByDay.get(day) || 0) + 1);
    }
    const age = nowMs - new Date(s.scanned_at).getTime();
    if (age <= sevenDaysMs) scansCurr7++;
    else if (age <= fourteenDaysMs) scansPrev7++;
  }

  const visits30d: DailySeriesPoint[] = keys30.map((k) => ({
    date: k.date,
    label: k.label,
    count: scanCountByDay.get(k.date) || 0,
  }));
  const visits7d = visits30d.slice(-7);

  // Channel taps
  const channelCounts = {
    call: 0,
    whatsapp: 0,
    linkedin: 0,
    instagram: 0,
    save_contact: 0,
  };
  let tapsCurr7 = 0;
  let tapsPrev7 = 0;

  for (const ev of cardEvents) {
    if (ev.event_type in channelCounts) {
      channelCounts[ev.event_type as keyof typeof channelCounts]++;
    }
    const age = nowMs - new Date(ev.created_at).getTime();
    if (age <= sevenDaysMs) tapsCurr7++;
    else if (age <= fourteenDaysMs) tapsPrev7++;
  }

  const channelTaps = [
    { key: 'save_contact', label: 'حفظ جهة الاتصال', count: channelCounts.save_contact, color: '#C8FF2E' },
    { key: 'whatsapp', label: 'واتساب', count: channelCounts.whatsapp, color: '#34D399' },
    { key: 'call', label: 'اتصال مباشر', count: channelCounts.call, color: '#7C3AED' },
    { key: 'linkedin', label: 'LinkedIn', count: channelCounts.linkedin, color: '#A78BFA' },
    { key: 'instagram', label: 'Instagram', count: channelCounts.instagram, color: '#F472B6' },
  ];

  // Lead sources (use leads source if available, else fall back to scan traffic sources)
  const sourceTotals: Record<'nfc' | 'qr' | 'direct' | 'share', number> = {
    nfc: 0,
    qr: 0,
    direct: 0,
    share: 0,
  };
  let leadsCurr7 = 0;
  let leadsPrev7 = 0;

  for (const lead of cardLeads) {
    const src =
      lead.source === 'nfc' || lead.source === 'qr' || lead.source === 'share'
        ? lead.source
        : 'direct';
    sourceTotals[src]++;

    const age = nowMs - new Date(lead.created_at).getTime();
    if (age <= sevenDaysMs) leadsCurr7++;
    else if (age <= fourteenDaysMs) leadsPrev7++;
  }

  // If no leads yet, mirror scan sources so the donut chart still reflects traffic origin clearly
  if (cardLeads.length === 0) {
    for (const s of cardScans) {
      const src =
        s.source === 'nfc' || s.source === 'qr' || s.source === 'share' ? s.source : 'direct';
      sourceTotals[src]++;
    }
  }

  const leadSources = [
    { key: 'nfc', label: 'لمسة NFC', count: sourceTotals.nfc, color: '#C8FF2E' },
    { key: 'qr', label: 'مسح QR', count: sourceTotals.qr, color: '#7C3AED' },
    { key: 'direct', label: 'رابط مباشر', count: sourceTotals.direct, color: '#38BDF8' },
    { key: 'share', label: 'مشاركة', count: sourceTotals.share, color: '#A78BFA' },
  ];

  return {
    visits7d,
    visits30d,
    visitsWoW: computeWowPercent(scansCurr7, scansPrev7),
    channelTaps,
    tapsWoW: computeWowPercent(tapsCurr7, tapsPrev7),
    leadSources,
    leadsWoW: computeWowPercent(leadsCurr7, leadsPrev7),
  };
}

async function enrichCardsList(rawCards: Card[]): Promise<CardWithDetails[]> {
  if (!rawCards || rawCards.length === 0) return [];

  const cardIds = rawCards.map((c) => c.id);
  const window180dIso = new Date(Date.now() - 180 * 86400 * 1000).toISOString();

  // Fetch business_cards + 180d scans (with fallback if source column not migrated yet)
  const [{ data: businessCards }, scansAttempt] = await Promise.all([
    supabaseAdmin.from('business_cards').select('*').in('card_id', cardIds),
    supabaseAdmin
      .from('scans')
      .select('card_id, scanned_at, source, device_type, city, country')
      .in('card_id', cardIds)
      .gte('scanned_at', window180dIso),
  ]);

  let scansData: RawScanRow[] = (scansAttempt.data || []) as RawScanRow[];
  if (scansAttempt.error) {
    const { data: fallbackScans } = await supabaseAdmin
      .from('scans')
      .select('card_id, scanned_at, device_type, city, country')
      .in('card_id', cardIds)
      .gte('scanned_at', window180dIso);
    scansData = (fallbackScans || []) as RawScanRow[];
  }

  // Total scan counts (all-time)
  const { data: allTimeScans } = await supabaseAdmin
    .from('scans')
    .select('card_id')
    .in('card_id', cardIds);

  // Fetch card_events (180d, best effort, safe before migration)
  let eventsData: RawEventRow[] = [];
  try {
    const { data: evRows, error: evErr } = await supabaseAdmin
      .from('card_events')
      .select('card_id, event_type, source, created_at')
      .in('card_id', cardIds)
      .gte('created_at', window180dIso);
    if (!evErr && evRows) {
      eventsData = evRows as RawEventRow[];
    }
  } catch {
    // card_events table pending migration
  }

  const bcByCardId = new Map<string, BusinessCard>();
  const bcIds: string[] = [];
  for (const bc of businessCards || []) {
    bcByCardId.set(bc.card_id, bc as BusinessCard);
    bcIds.push(bc.id);
  }

  const leadsByBcId = new Map<string, CardLead[]>();
  if (bcIds.length > 0) {
    const { data: allLeads } = await supabaseAdmin
      .from('card_leads')
      .select('*')
      .in('business_card_id', bcIds)
      .order('created_at', { ascending: false });

    for (const lead of allLeads || []) {
      const arr = leadsByBcId.get(lead.business_card_id) || [];
      arr.push(lead as CardLead);
      leadsByBcId.set(lead.business_card_id, arr);
    }
  }

  const scanCountByCardId = new Map<string, number>();
  for (const s of allTimeScans || []) {
    scanCountByCardId.set(s.card_id, (scanCountByCardId.get(s.card_id) || 0) + 1);
  }

  const scansByCardId = new Map<string, RawScanRow[]>();
  for (const s of scansData) {
    const arr = scansByCardId.get(s.card_id) || [];
    arr.push(s);
    scansByCardId.set(s.card_id, arr);
  }

  const eventsByCardId = new Map<string, RawEventRow[]>();
  for (const ev of eventsData) {
    const arr = eventsByCardId.get(ev.card_id) || [];
    arr.push(ev);
    eventsByCardId.set(ev.card_id, arr);
  }

  return rawCards.map((card) => {
    const bc = bcByCardId.get(card.id) || null;
    const cardLeads = bc ? leadsByBcId.get(bc.id) || [] : [];
    const cardScans = scansByCardId.get(card.id) || [];
    const cardEvents = eventsByCardId.get(card.id) || [];
    const thirtyDaysAgoMs = Date.now() - 30 * 86400 * 1000;
    const scans30d = cardScans.filter((s) => new Date(s.scanned_at).getTime() >= thirtyDaysAgoMs);
    const events30d = cardEvents.filter((ev) => new Date(ev.created_at).getTime() >= thirtyDaysAgoMs);
    const effectiveStatus: CardStatus =
      card.status !== 'suspended' && parseSocialLinks(bc?.social_links).lost_mode === true
        ? 'lost'
        : card.status;
    return {
      ...card,
      status: effectiveStatus,
      business_card: bc,
      scan_count: scanCountByCardId.get(card.id) || 0,
      leads: cardLeads,
      analytics: buildAnalyticsForCard(scans30d, events30d, cardLeads),
      rawAnalytics: {
        scans: cardScans.map((s) => ({
          scanned_at: s.scanned_at,
          source: s.source,
          device_type: s.device_type,
          city: s.city,
          country: s.country,
        })),
        events: cardEvents.map((ev) => ({
          event_type: ev.event_type,
          source: ev.source,
          created_at: ev.created_at,
        })),
        leads: cardLeads.map((l) => ({
          created_at: l.created_at,
          source: l.source,
        })),
      },
    };
  });
}

export default async function UnifiedDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const env = getServerSupabaseEnv();
  if (!env.isAuthConfigured) {
    redirect('/auth/login?redirect=/dashboard');
  }

  let user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null =
    null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (authErr) {
    console.error('UnifiedDashboardPage auth error:', authErr);
  }

  if (!user || !user.email) {
    redirect('/auth/login?redirect=/dashboard');
  }

  const isSuperAdmin = isSuperAdminEmail(user.email);
  const canAccessLoyalty = hasMerchantLoyaltyRole(user);
  const params = await searchParams;
  if (isSuperAdmin && params.view !== 'personal') {
    redirect('/admin');
  }

  const defaultDisplayName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';

  let personalCards: CardWithDetails[] = [];
  let companies: Company[] = [];
  let fleetCards: CardWithDetails[] = [];
  let loyaltyPrograms: Array<{ id: string; slug: string; business_name: string }> = [];
  let dataLoadError = false;

  try {
    const { data: personalRawCards } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });

    personalCards = (
      await enrichCardsList(((personalRawCards || []) as Card[]).filter((c) => !c.deleted_at))
    ).sort((a, b) => {
      const aSoc = parseSocialLinks(a.business_card?.social_links);
      const bSoc = parseSocialLinks(b.business_card?.social_links);
      const aPrimary = Boolean(a.business_card?.is_primary || aSoc.is_primary);
      const bPrimary = Boolean(b.business_card?.is_primary || bSoc.is_primary);
      if (aPrimary !== bPrimary) return aPrimary ? -1 : 1;
      return 0;
    });

    let companiesQuery = supabaseAdmin
      .from('companies')
      .select('*')
      .order('created_at', { ascending: false });

    if (!isSuperAdmin) {
      companiesQuery = companiesQuery.ilike('contact_email', user.email.trim());
    }

    const { data: userCompaniesData } = await companiesQuery;
    companies = (userCompaniesData || []) as Company[];

    const companyBatchNames = Array.from(
      new Set(companies.map((c) => c.batch_name).filter(Boolean))
    ) as string[];

    if (companyBatchNames.length > 0) {
      const { data: fleetRaw } = await supabaseAdmin
        .from('cards')
        .select('*')
        .in('batch_name', companyBatchNames)
        .order('created_at', { ascending: false });

      fleetCards = await enrichCardsList(
        ((fleetRaw || []) as Card[]).filter((c) => !c.deleted_at)
      );
    }

    if (canAccessLoyalty) {
      let lpQuery = supabaseAdmin
        .from('loyalty_programs')
        .select('id, slug, business_name')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (!isSuperAdmin) {
        lpQuery = lpQuery.eq('owner_id', user.id);
      }

      const { data: lpRows } = await lpQuery;
      loyaltyPrograms = (lpRows || []) as Array<{ id: string; slug: string; business_name: string }>;
    }
  } catch (err) {
    console.error('UnifiedDashboardPage data error:', err);
    dataLoadError = true;
  }

  if (dataLoadError) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">تعذر تحميل بيانات اللوحة</h1>
          <p className="text-sm text-[#C8C8D6] mb-6">
            تأكد من إعداد متغير SUPABASE_SERVICE_ROLE_KEY في إعدادات البيئة ثم أعد المحاولة.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-[46px] items-center justify-center px-6 py-2.5 kuwi-cta-lime rounded-xl text-sm"
          >
            الرجوع للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  return (
    <UnifiedClientDashboard
      cards={personalCards}
      companies={companies}
      fleetCards={fleetCards}
      loyaltyPrograms={loyaltyPrograms}
      userEmail={user.email}
      defaultDisplayName={defaultDisplayName}
      isSuperAdmin={isSuperAdmin}
      canAccessLoyalty={canAccessLoyalty}
    />
  );
}
