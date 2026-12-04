import type {
  BaselineComparisonMetrics,
  PlaceRecentReview,
} from '@/lib/google-places-reviews';
import type {
  ChallengeEligibilitySummary,
  ChallengePlanTier,
  ChallengeRefundStatus,
} from '@/lib/challenge-21d';
import type {
  AccountRoleKind,
  EffectivePermissionMap,
  FeatureKey,
  PermissionAssignmentRecord,
  PermissionOverrideRecord,
  PermissionScopeType,
  PermissionTemplateRecord,
  ProductScopeKey,
} from '@/lib/feature-matrix';

export type CardProduct = 'business' | 'review' | 'loyalty';

export type CardStatus = 'unclaimed' | 'active' | 'suspended' | 'lost';

export type CardSurfaceTheme = 'obsidian' | 'pearl' | 'titanium' | 'emerald' | 'amber';

export type CardDesignLayout =
  | 'classic'
  | 'executive'
  | 'split_glass'
  | 'compact_bio'
  | 'creator_grid';

export interface QrCustomConfig {
  fgColor: string;
  bgColor: string;
  margin?: number;
  frameLabel?: string;
}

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
  review_links?: ReviewPlatformLink[];
  surface_theme?: CardSurfaceTheme;
  design_layout?: CardDesignLayout;
  qr_config?: QrCustomConfig;
  google_place_id?: string;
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
  target_locked?: boolean;
  google_place_id?: string | null;
  google_place_name?: string | null;
  target_change_count?: number;
  deleted_at?: string | null;
  deleted_by?: string | null;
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

export type LeadStage = 'new' | 'contacted' | 'qualified' | 'won' | 'archived';

export interface CardLead {
  id: string;
  business_card_id: string;
  visitor_name: string;
  visitor_phone: string | null;
  visitor_email?: string | null;
  visitor_note: string | null;
  source?: string;
  tags?: string[];
  crm_notes?: string | null;
  lead_score?: number;
  stage?: LeadStage;
  consent_given?: boolean;
  consent_text?: string | null;
  created_at: string;
}

export type TeamRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface TeamMember {
  id: string;
  company_id: string;
  user_id: string | null;
  member_email: string;
  member_name: string | null;
  role: TeamRole;
  assigned_card_id: string | null;
  created_at: string;
}

export interface TeamTemplate {
  id?: string;
  company_id: string;
  template_name: string;
  surface_theme: CardSurfaceTheme;
  design_layout: CardDesignLayout;
  company_display_name: string | null;
  default_website: string | null;
  qr_config?: QrCustomConfig;
  locked_fields: string[];
  updated_at?: string;
}

export interface UserWebhook {
  id: string;
  name: string;
  target_url: string;
  events: string[];
  is_active: boolean;
  last_status_code: number | null;
  last_triggered_at: string | null;
  created_at: string;
}

export interface ApiKeySummary {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface AchievementItem {
  key: string;
  titleAr: string;
  descriptionAr: string;
  unlocked: boolean;
  progressText: string;
}

export interface BlogPostRecord {
  id: string;
  owner_id?: string | null;
  card_id?: string | null;
  slug: string;
  title: string;
  excerpt: string;
  content_markdown: string;
  category: string;
  status: 'draft' | 'published';
  published_at: string | null;
  created_at: string;
}

export type ReviewPlatform = 'google' | 'facebook' | 'tripadvisor' | 'other';

export interface ReviewPlatformLink {
  id: string;
  platform: ReviewPlatform;
  label?: string;
  url: string;
  enabled: boolean;
}

export interface MeetingNoteRecord {
  id: string;
  owner_id: string;
  card_id: string | null;
  title: string;
  consent_confirmed: true;
  consent_confirmed_at: string;
  transcript_text: string;
  summary_text: string;
  action_items: string[];
  created_at: string;
}

export interface ReviewCountSnapshot {
  id: string;
  owner_id: string;
  card_id: string;
  source_provider: 'google_places_api' | 'manual_stub';
  place_id: string | null;
  review_count: number;
  previous_count: number | null;
  delta: number;
  notes: string | null;
  checked_at: string;
}

export type ReviewReplyLanguage = 'ar-EG' | 'en';
export type ReviewReplyTone = 'warm' | 'professional' | 'apologetic';

export interface ReviewReplyDraft {
  id: string;
  owner_id: string;
  card_id: string;
  reviewer_name: string | null;
  review_text: string;
  language: ReviewReplyLanguage;
  tone: ReviewReplyTone;
  draft_text: string;
  provider: 'gemini' | 'template';
  status: 'draft' | 'approved' | 'copied';
  approved_at: string | null;
  created_at: string;
}

export interface LeadEmailTemplate {
  id?: string;
  card_id: string;
  template_name: string;
  subject: string;
  body: string;
  auto_send_enabled: boolean;
  delay_minutes: number;
  updated_at?: string;
}

export interface LeadFollowupLog {
  id: string;
  card_id: string;
  lead_id: string | null;
  recipient_name: string;
  recipient_email: string | null;
  subject: string;
  rendered_body: string;
  delivery_mode: 'resend' | 'queued_manual' | 'mailto';
  status: 'sent' | 'queued' | 'failed';
  created_at: string;
}

export interface Scan {
  id: string;
  card_id: string;
  scanned_at: string;
  device_type: string | null;
  city: string | null;
  region?: string | null;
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
  region?: string | null;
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

export type CardFaultReason =
  | 'nfc_dead'
  | 'qr_damaged'
  | 'physical_broken'
  | 'wrong_print'
  | 'other';

export type CardFaultStatus =
  | 'open'
  | 'reviewing'
  | 'replaced'
  | 'resolved'
  | 'rejected';

export interface CardTargetChange {
  id: string;
  card_id: string;
  card_code?: string;
  changed_by_user_id: string | null;
  changed_by_email: string | null;
  changed_by_role: 'merchant' | 'admin' | 'activation';
  old_target_url: string | null;
  new_target_url: string | null;
  old_place_name: string | null;
  new_place_name: string | null;
  old_place_id?: string | null;
  new_place_id?: string | null;
  reason: string | null;
  created_at: string;
}

export interface CardFaultReport {
  id: string;
  card_id: string;
  card_code?: string;
  reported_by_user_id: string | null;
  reported_by_email: string | null;
  reason: CardFaultReason;
  note: string | null;
  status: CardFaultStatus;
  admin_note: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface CardReviewBaseline {
  id: string;
  card_id: string;
  place_id: string | null;
  place_name: string | null;
  baseline_rating: number | null;
  baseline_review_count: number;
  source_provider: 'google_places_api' | 'manual_initial' | 'unavailable';
  captured_by?: string | null;
  captured_at: string;
}

export interface CardPlaceReviewsCache {
  card_id: string;
  place_id: string;
  place_name: string | null;
  rating: number | null;
  review_count: number;
  recent_reviews: PlaceRecentReview[];
  source_provider: 'google_places_api' | 'cache_fallback';
  fetched_at: string;
  expires_at: string;
}

export interface CardReviewsBundle {
  placeId: string | null;
  placeName: string | null;
  baseline: CardReviewBaseline | null;
  current: {
    rating: number | null;
    reviewCount: number;
    recentReviews: PlaceRecentReview[];
    fetchedAt: string | null;
    expiresAt: string | null;
    fromCache: boolean;
  } | null;
  comparison: BaselineComparisonMetrics | null;
  apiConfigured: boolean;
  migrationPending?: boolean;
  noticeAr?: string | null;
}

export interface ChallengeEnrollment {
  id: string;
  card_id: string;
  owner_id: string;
  plan_tier: ChallengePlanTier;
  enrolled_at: string;
  guarantee_end_at: string;
  refund_status: ChallengeRefundStatus;
  refund_payout_method: 'cash' | 'credit' | null;
  admin_notes: string | null;
  updated_at: string;
}

export interface CourseLessonProgress {
  id: string;
  card_id: string;
  owner_id: string;
  lesson_day: number;
  watched_at: string;
}

export interface ChallengeDailyLog {
  id: string;
  card_id: string;
  owner_id: string;
  log_date: string;
  applied: boolean;
  note: string | null;
  created_at: string;
}

export interface ChallengeWeeklyPhotoLog {
  id: string;
  card_id: string;
  owner_id: string;
  week_key: string;
  profile_updated: boolean;
  photos_count: number;
  note: string | null;
  logged_at: string;
}

export interface ChallengeReturnVideo {
  id: string;
  card_id: string;
  owner_id: string;
  video_url: string;
  confirmed_card_return: boolean;
  confirmed_before_after: boolean;
  confirmed_reviews_gained: boolean;
  marketing_consent: boolean;
  verification_status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  submitted_at: string;
  verified_at: string | null;
}

export interface CardChallengeBundle {
  enrollment: ChallengeEnrollment | null;
  lessonsWatched: CourseLessonProgress[];
  dailyLogs: ChallengeDailyLog[];
  weeklyPhotoLogs: ChallengeWeeklyPhotoLog[];
  returnVideo: ChallengeReturnVideo | null;
  eligibility: ChallengeEligibilitySummary;
  migrationPending?: boolean;
}

export interface AdminPermissionMatrixAccount {
  userId: string;
  email: string;
  cardsCount: number;
  role: AccountRoleKind;
  templateCode: string | null;
  parentCompanyId: string | null;
}

export interface AdminPermissionMatrixCardOption {
  id: string;
  code: string;
  product: CardProduct;
  batchName: string | null;
  ownerId: string | null;
  ownerEmail: string | null;
  displayName: string;
}

export interface AdminPermissionMatrixBundle {
  migrationPending: boolean;
  templates: PermissionTemplateRecord[];
  assignments: PermissionAssignmentRecord[];
  overrides: PermissionOverrideRecord[];
  accounts: AdminPermissionMatrixAccount[];
  companies: Array<{ id: string; name: string; slug: string; batch_name: string }>;
  cards: AdminPermissionMatrixCardOption[];
}

export interface CardWithDetails extends Card {
  business_card?: BusinessCard | null;
  scan_count?: number;
  leads?: CardLead[];
  analytics?: CardAnalyticsData;
  rawAnalytics?: RawCardAnalyticsBundle;
  target_changes?: CardTargetChange[];
  fault_reports?: CardFaultReport[];
  reviewsBundle?: CardReviewsBundle | null;
  challengeBundle?: CardChallengeBundle | null;
  effectivePermissions?: EffectivePermissionMap | null;
}

export function parseSocialLinks(raw: unknown): CardSocialLinks {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return raw as CardSocialLinks;
}
