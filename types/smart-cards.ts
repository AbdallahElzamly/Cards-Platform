export type CardProduct = 'business' | 'review' | 'loyalty';

export type CardStatus = 'unclaimed' | 'active' | 'suspended' | 'lost';

export type CardSurfaceTheme = 'obsidian' | 'pearl' | 'titanium' | 'emerald' | 'amber';

export type PrivacyPreset = 'full' | 'work' | 'social';

export const PRIVACY_PRESET_FIELDS: Record<PrivacyPreset, Record<string, boolean>> = {
  full: {
    phone: true,
    phone2: true,
    whatsapp: true,
    email: true,
    website: true,
    linkedin: true,
    instagram: true,
    facebook: true,
    tiktok: true,
    telegram: true,
    x: true,
    youtube: true,
    location_url: true,
    custom_link_url: true,
    vodafone_cash: true,
    instapay: true,
    bio: true,
    google_review_url: true,
  },
  work: {
    phone: true,
    phone2: true,
    whatsapp: true,
    email: true,
    website: true,
    linkedin: true,
    instagram: false,
    facebook: false,
    tiktok: false,
    telegram: false,
    x: false,
    youtube: false,
    location_url: true,
    custom_link_url: true,
    vodafone_cash: false,
    instapay: false,
    bio: true,
    google_review_url: true,
  },
  social: {
    phone: false,
    phone2: false,
    whatsapp: true,
    email: false,
    website: false,
    linkedin: false,
    instagram: true,
    facebook: true,
    tiktok: true,
    telegram: true,
    x: true,
    youtube: true,
    location_url: false,
    custom_link_url: true,
    vodafone_cash: false,
    instapay: false,
    bio: true,
    google_review_url: false,
  },
};

export interface CardSocialLinks {
  phone2?: string;
  linkedin?: string;
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  telegram?: string;
  x?: string;
  youtube?: string;
  github?: string;
  behance?: string;
  location_url?: string;
  custom_link_title?: string;
  custom_link_url?: string;
  google_review_url?: string;
  tap_opens_google_review?: boolean;
  surface_theme?: CardSurfaceTheme;
  privacy_preset?: PrivacyPreset;
  privacy_mode_active?: boolean;
  lost_mode?: boolean;
  admin_provisioned?: boolean;
  is_free_profile?: boolean;
  profile_label?: string;
  is_primary?: boolean;
  visible_fields?: Record<string, boolean>;
  [key: string]: unknown;
}

export interface Card {
  id: string;
  code: string;
  owner_id: string | null;
  product: CardProduct;
  status: CardStatus;
  target_url: string | null;
  batch_name: string | null;
  is_free_profile?: boolean;
  created_at: string;
}

export type CardOrderRequesterType = 'owner' | 'visitor';
export type CardOrderSurface = 'public_profile' | 'dashboard' | 'free_signup';
export type CardOrderStatus = 'requested' | 'contacted' | 'completed' | 'cancelled';

export interface CardOrderRequest {
  id: string;
  source_card_id: string | null;
  source_slug: string | null;
  requester_user_id: string | null;
  requester_type: CardOrderRequesterType;
  source_surface: CardOrderSurface;
  is_from_free_profile: boolean;
  requester_name: string;
  requester_phone: string;
  requester_note: string | null;
  status: CardOrderStatus;
  created_at: string;
}

export interface BusinessCard {
  id: string;
  card_id: string;
  slug: string;
  full_name: string;
  job_title: string | null;
  company: string | null;
  bio: string | null;
  avatar_url: string | null;
  theme_color: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  instapay_url: string | null;
  vodafone_cash: string | null;
  google_review_url?: string | null;
  privacy_preset?: PrivacyPreset;
  privacy_mode_active?: boolean;
  profile_label?: string | null;
  is_primary?: boolean;
  social_links: CardSocialLinks;
  is_active: boolean;
  created_at: string;
}

export interface CardLead {
  id: string;
  business_card_id: string;
  visitor_name: string;
  visitor_phone: string;
  visitor_note: string | null;
  source?: string;
  created_at: string;
}

export interface Scan {
  id: string;
  card_id: string;
  scanned_at: string;
  device_type: string | null;
  city: string | null;
  country: string | null;
  source?: string | null;
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  count: number;
}

export interface ChannelTapPoint {
  key: string;
  label: string;
  count: number;
  color: string;
}

export interface LeadSourcePoint {
  key: string;
  label: string;
  count: number;
  color: string;
}

export interface CardAnalyticsData {
  visits7d: DailySeriesPoint[];
  visits30d: DailySeriesPoint[];
  visitsWoW: number | null;
  channelTaps: ChannelTapPoint[];
  tapsWoW: number | null;
  leadSources: LeadSourcePoint[];
  leadsWoW: number | null;
}

export type AnalyticsDateRangeKey = '7d' | '14d' | '30d' | '90d' | 'custom';

export interface AnalyticsScanRecord {
  scanned_at: string;
  source?: string | null;
  device_type?: string | null;
  city?: string | null;
  country?: string | null;
}

export interface AnalyticsEventRecord {
  event_type: string;
  source?: string | null;
  created_at: string;
}

export interface AnalyticsLeadRecord {
  created_at: string;
  source?: string | null;
}

export interface CityBreakdownPoint {
  city: string;
  count: number;
  pct: number;
}

export interface DeviceBreakdownPoint {
  key: 'ios' | 'android' | 'desktop' | 'other';
  label: string;
  count: number;
  pct: number;
  color: string;
}

export interface CardAnalyticsSummary {
  views: number;
  previousPeriodViews: number;
  viewsDeltaPct: number | null;
  nfcTaps: number;
  qrScans: number;
  directVisits: number;
  shareVisits: number;
  linkClicks: number;
  linkClicksDeltaPct: number | null;
  leadsCount: number;
  saveContactCount: number;
  conversionRate: number;
  conversionDeltaPct: number | null;
  series: DailySeriesPoint[];
  channelTaps: ChannelTapPoint[];
  sources: LeadSourcePoint[];
  topCities: CityBreakdownPoint[];
  devices: DeviceBreakdownPoint[];
  periodLabel: string;
}

export interface RawCardAnalyticsBundle {
  scans: AnalyticsScanRecord[];
  events: AnalyticsEventRecord[];
  leads: AnalyticsLeadRecord[];
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  contact_email: string | null;
  batch_name: string | null;
  created_at: string;
}

export interface CardWithDetails extends Card {
  business_card?: BusinessCard | null;
  scan_count?: number;
  leads?: CardLead[];
  analytics?: CardAnalyticsData;
  rawAnalytics?: RawCardAnalyticsBundle;
}

export function parseSocialLinks(raw: unknown): CardSocialLinks {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return raw as CardSocialLinks;
}
