export type ProductScopeKey =
  | 'personal'
  | 'business'
  | 'company_fleet'
  | 'review'
  | 'loyalty';

export type AccountRoleKind =
  | 'merchant'
  | 'trader_reseller'
  | 'sales_rep'
  | 'company_admin';

export type PermissionScopeType = 'product' | 'company' | 'account' | 'card';

export type FeatureKey =
  | 'profile_edit'
  | 'qr_customizer'
  | 'email_signature'
  | 'scan_analytics'
  | 'scan_geo_cities'
  | 'optional_lead_capture'
  | 'leads_crm'
  | 'ocr_card_scanner'
  | 'lead_followup'
  | 'lost_mode'
  | 'report_broken_card'
  | 'review_target_manage'
  | 'review_analytics_overview'
  | 'reviews_ai_assistant'
  | 'multi_platform_reviews'
  | 'ai_article_studio'
  | 'meeting_notes'
  | 'integrations_api'
  | 'team_workspace'
  | 'company_fleet_manage'
  | 'custody_reassign'
  | 'course_21_day'
  | 'challenge_kpi_submit'
  | 'trader_bulk_inventory';

export type FeatureResolutionSource =
  | 'super_admin'
  | 'card_override'
  | 'account_override'
  | 'company_override'
  | 'product_override'
  | 'template'
  | 'default';

export interface FeatureDefinition {
  key: FeatureKey;
  labelAr: string;
  descriptionAr: string;
  category:
    | 'core'
    | 'analytics'
    | 'leads'
    | 'reviews'
    | 'challenge'
    | 'company'
    | 'monetization';
  defaultEnabled: boolean;
  isPaidAddonReady: boolean;
  paidBadgeAr?: string;
  relevantProducts: ProductScopeKey[];
}

export interface PermissionTemplateRecord {
  id?: string;
  code: string;
  name_ar: string;
  description_ar?: string | null;
  product_scope: 'all' | ProductScopeKey;
  account_role: AccountRoleKind;
  features_json: Partial<Record<FeatureKey, boolean>>;
  is_system: boolean;
  is_active: boolean;
}

export interface PermissionOverrideRecord {
  id?: string;
  scope_type: PermissionScopeType;
  scope_id: string;
  feature_key: FeatureKey;
  enabled: boolean;
  paywall_label_ar?: string | null;
  note?: string | null;
  updated_at?: string;
}

export interface PermissionAssignmentRecord {
  id?: string;
  scope_type: 'company' | 'account' | 'card';
  scope_id: string;
  template_code: string;
  account_role: AccountRoleKind;
  parent_company_id?: string | null;
  note?: string | null;
  updated_at?: string;
}

export interface ResolvedFeatureEntry {
  key: FeatureKey;
  enabled: boolean;
  source: FeatureResolutionSource;
  paywallLabelAr?: string | null;
}

export interface EffectivePermissionMap {
  isSuperAdmin: boolean;
  productScope: ProductScopeKey;
  accountRole: AccountRoleKind;
  templateCode: string | null;
  parentCompanyId?: string | null;
  features: Record<FeatureKey, ResolvedFeatureEntry>;
}

export const PRODUCT_SCOPE_LABELS: Record<
  ProductScopeKey,
  { labelAr: string; shortAr: string }
> = {
  personal: { labelAr: 'الكارت الشخصي (Personal)', shortAr: 'شخصي' },
  business: { labelAr: 'كارت البيزنس (Business)', shortAr: 'بيزنس' },
  company_fleet: { labelAr: 'كروت الشركات والمناديب (Fleet)', shortAr: 'شركات/مناديب' },
  review: { labelAr: 'كارت جوجل ريفيو (Review)', shortAr: 'تقييمات جوجل' },
  loyalty: { labelAr: 'الولاء (مؤجل - مخفي)', shortAr: 'ولاء (مؤجل)' },
};

export const ACCOUNT_ROLE_LABELS: Record<
  AccountRoleKind,
  { labelAr: string; descriptionAr: string }
> = {
  merchant: {
    labelAr: 'عميل / صاحب نشاط',
    descriptionAr: 'حساب عميل مباشر يدير كروته وروابطه الخاصة.',
  },
  trader_reseller: {
    labelAr: 'تاجر / موزع معتمد',
    descriptionAr: 'تاجر يبيع كروت KUWI أو يستخدم كروت ديمو متنقلة بين المحلات.',
  },
  sales_rep: {
    labelAr: 'مندوب مبيعات تحت شركة',
    descriptionAr: 'مندوب مربوط بشركة: يدير كرته والليدز فقط بدون صلاحيات إدارة الأسطول.',
  },
  company_admin: {
    labelAr: 'مدير شركة',
    descriptionAr: 'يدير مساحة العمل الجماعية وأسطول كروت المناديب ونقل العهدة.',
  },
};

export const FEATURE_CATALOG: FeatureDefinition[] = [
  {
    key: 'profile_edit',
    labelAr: 'تعديل البروفايل وبيانات الكارت',
    descriptionAr: 'تعديل الاسم والوظيفة وروابط التواصل والتصميم العام للكارت.',
    category: 'core',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['personal', 'business', 'company_fleet'],
  },
  {
    key: 'qr_customizer',
    labelAr: 'تخصيص وتحميل رمز QR',
    descriptionAr: 'تخصيص لون وشكل كود الاستجابة السريعة وتحميله للطباعة.',
    category: 'core',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['personal', 'business', 'company_fleet', 'review'],
  },
  {
    key: 'email_signature',
    labelAr: 'مولّد توقيع الإيميل',
    descriptionAr: 'إنشاء توقيع HTML احترافي مرتبط بالكارت الرقمي.',
    category: 'core',
    defaultEnabled: true,
    isPaidAddonReady: true,
    paidBadgeAr: 'باقة Pro',
    relevantProducts: ['personal', 'business', 'company_fleet'],
  },
  {
    key: 'scan_analytics',
    labelAr: 'إحصائيات المسح اليومية',
    descriptionAr: 'عدد المسحات اليومية والأسبوعية بالـ NFC والـ QR.',
    category: 'analytics',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['personal', 'business', 'company_fleet', 'review'],
  },
  {
    key: 'scan_geo_cities',
    labelAr: 'تتبع مدن ومناطق المسح',
    descriptionAr: 'عرض المدن والمحافظات التقريبية من Cloudflare Geo بدون GPS.',
    category: 'analytics',
    defaultEnabled: true,
    isPaidAddonReady: true,
    paidBadgeAr: 'ميزة مدفوعة',
    relevantProducts: ['personal', 'business', 'company_fleet', 'review'],
  },
  {
    key: 'optional_lead_capture',
    labelAr: 'جمع بيانات الزائر الاختياري',
    descriptionAr: 'ظهور نموذج اختياري للزائر قبل حفظ جهة الاتصال.',
    category: 'leads',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['personal', 'business', 'company_fleet'],
  },
  {
    key: 'leads_crm',
    labelAr: 'سجل العملاء المحتملين (Leads CRM)',
    descriptionAr: 'جدول وتصدير بيانات العملاء اللي سابوا بياناتهم من الكارت.',
    category: 'leads',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['personal', 'business', 'company_fleet'],
  },
  {
    key: 'ocr_card_scanner',
    labelAr: 'ماسح الكروت الورقية (OCR)',
    descriptionAr: 'تصوير الكروت الورقية واستخراج بياناتها تلقائياً إلى السجل.',
    category: 'leads',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'ميزة مدفوعة',
    relevantProducts: ['personal', 'business', 'company_fleet'],
  },
  {
    key: 'lead_followup',
    labelAr: 'مساعد متابعة العملاء والرسائل',
    descriptionAr: 'قوالب متابعة سريعة على واتساب والإيميل للعملاء المحتملين.',
    category: 'leads',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'باقة Pro',
    relevantProducts: ['personal', 'business', 'company_fleet'],
  },
  {
    key: 'lost_mode',
    labelAr: 'وضع الفقدان (Lost Mode)',
    descriptionAr: 'قفل الكارت مؤقتاً مع رسالة مخصصة عند ضياعه.',
    category: 'core',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['personal', 'business', 'company_fleet', 'review'],
  },
  {
    key: 'report_broken_card',
    labelAr: 'زر الإبلاغ عن كارت تالف',
    descriptionAr: 'إرسال بلاغ فوري للإدارة في حالة تلف الشريحة أو الطباعة.',
    category: 'core',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['personal', 'business', 'company_fleet', 'review'],
  },
  {
    key: 'review_target_manage',
    labelAr: 'تعديل رابط التوجيه / جوجل مابس',
    descriptionAr: 'تغيير رابط المحل أو المكان المستهدف في أي وقت مع سجل تعديلات.',
    category: 'reviews',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['review'],
  },
  {
    key: 'review_analytics_overview',
    labelAr: 'مؤشر تقييمات جوجل (قبل vs الآن)',
    descriptionAr: 'مقارنة خط الأساس بالتقييم الحالي وآخر التقييمات للقراءة فقط.',
    category: 'reviews',
    defaultEnabled: true,
    isPaidAddonReady: true,
    paidBadgeAr: 'ميزة مدفوعة',
    relevantProducts: ['review'],
  },
  {
    key: 'reviews_ai_assistant',
    labelAr: 'مساعد صياغة الردود على التقييمات',
    descriptionAr: 'تجهيز مسودات ردود احترافية للتقييمات (أداة مساعدة مدفوعة).',
    category: 'reviews',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'ميزة مدفوعة',
    relevantProducts: ['review', 'business', 'company_fleet'],
  },
  {
    key: 'multi_platform_reviews',
    labelAr: 'تقييمات ومنصات متعددة',
    descriptionAr: 'تجميع روابط التقييم على أكثر من منصة في تجربة موحدة.',
    category: 'reviews',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'ميزة مدفوعة',
    relevantProducts: ['review', 'business', 'company_fleet'],
  },
  {
    key: 'ai_article_studio',
    labelAr: 'استوديو المحتوى والمقالات الذكي',
    descriptionAr: 'كتابة منشورات ومقالات تسويقية مخصصة لنشاط العميل.',
    category: 'monetization',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'ميزة مدفوعة',
    relevantProducts: ['business', 'company_fleet'],
  },
  {
    key: 'meeting_notes',
    labelAr: 'ملاحظات الاجتماعات السريعة',
    descriptionAr: 'تسجيل مخرجات المقابلات التجارية وربطها بالعملاء.',
    category: 'monetization',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'باقة Pro',
    relevantProducts: ['business', 'company_fleet'],
  },
  {
    key: 'integrations_api',
    labelAr: 'تكاملات Webhook وـ API',
    descriptionAr: 'ربط المسح والليدز مع أنظمة CRM خارجية أو Zapier/n8n.',
    category: 'monetization',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'Enterprise',
    relevantProducts: ['business', 'company_fleet', 'review'],
  },
  {
    key: 'team_workspace',
    labelAr: 'مساحة عمل الشركة والفريق',
    descriptionAr: 'لوحة موحدة لإدارة أعضاء الشركة وإعدادات الهوية المشتركة.',
    category: 'company',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['company_fleet'],
  },
  {
    key: 'company_fleet_manage',
    labelAr: 'إدارة أسطول كروت المناديب',
    descriptionAr: 'استعراض كافة كروت المناديب وإحصائياتهم في مكان واحد.',
    category: 'company',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['company_fleet'],
  },
  {
    key: 'custody_reassign',
    labelAr: 'نقل وإعادة تعيين عهدة الكارت',
    descriptionAr: 'نقل الكارت من مندوب لمندوب جديد عند ترك العمل أو التبديل.',
    category: 'company',
    defaultEnabled: true,
    isPaidAddonReady: false,
    relevantProducts: ['company_fleet'],
  },
  {
    key: 'course_21_day',
    labelAr: 'كورس تحدي الـ 21 يوم',
    descriptionAr: 'فتح دروس تحدي الـ 21 يوم لزيادة تقييمات جوجل.',
    category: 'challenge',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'Premium',
    relevantProducts: ['review'],
  },
  {
    key: 'challenge_kpi_submit',
    labelAr: 'تتبع شروط التحدي وفيديو الاسترداد',
    descriptionAr: 'تفعيل قائمة التطبيق اليومي، سجل الصور الأسبوعي، ورفع فيديو الاسترداد.',
    category: 'challenge',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'Premium',
    relevantProducts: ['review'],
  },
  {
    key: 'trader_bulk_inventory',
    labelAr: 'أدوات التاجر / الموزع المعتمد',
    descriptionAr: 'صلاحيات مخصصة للتجار الذين يديرون كروت ديمو أو مبيعات ميدانية.',
    category: 'monetization',
    defaultEnabled: false,
    isPaidAddonReady: true,
    paidBadgeAr: 'تجار',
    relevantProducts: ['personal', 'business', 'company_fleet', 'review'],
  },
];

export const FEATURE_DEFINITION_MAP: Record<FeatureKey, FeatureDefinition> =
  FEATURE_CATALOG.reduce(
    (acc, item) => {
      acc[item.key] = item;
      return acc;
    },
    {} as Record<FeatureKey, FeatureDefinition>
  );

export const SYSTEM_PACKAGE_TEMPLATES: PermissionTemplateRecord[] = [
  {
    code: 'personal_starter',
    name_ar: 'باقة الكارت الشخصي الأساسية',
    description_ar: 'تعديل البروفايل، التحليلات الأساسية، حفظ جهة الاتصال مع ليدز اختياري، وتخصيص QR.',
    product_scope: 'personal',
    account_role: 'merchant',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: true,
      qr_customizer: true,
      email_signature: true,
      scan_analytics: true,
      scan_geo_cities: false,
      optional_lead_capture: true,
      leads_crm: true,
      ocr_card_scanner: false,
      lead_followup: false,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: false,
      review_analytics_overview: false,
      reviews_ai_assistant: false,
      multi_platform_reviews: false,
      ai_article_studio: false,
      meeting_notes: false,
      integrations_api: false,
      team_workspace: false,
      company_fleet_manage: false,
      custody_reassign: false,
      course_21_day: false,
      challenge_kpi_submit: false,
      trader_bulk_inventory: false,
    },
  },
  {
    code: 'business_pro',
    name_ar: 'باقة البيزنس الاحترافية',
    description_ar: 'بروفايل متكامل + ليدز + مسح الكروت بالذكاء الاصطناعي + متابعة العملاء + خريطة المدن.',
    product_scope: 'business',
    account_role: 'merchant',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: true,
      qr_customizer: true,
      email_signature: true,
      scan_analytics: true,
      scan_geo_cities: true,
      optional_lead_capture: true,
      leads_crm: true,
      ocr_card_scanner: true,
      lead_followup: true,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: false,
      review_analytics_overview: false,
      reviews_ai_assistant: false,
      multi_platform_reviews: true,
      ai_article_studio: true,
      meeting_notes: true,
      integrations_api: false,
      team_workspace: false,
      company_fleet_manage: false,
      custody_reassign: false,
      course_21_day: false,
      challenge_kpi_submit: false,
      trader_bulk_inventory: false,
    },
  },
  {
    code: 'review_plan_a',
    name_ar: 'كارت جوجل ريفيو — الخطة A',
    description_ar: 'توجيه مباشر للتقييم، تعديل الرابط، تحليلات المسح والمدن، ومؤشر جوجل الأساسي بدون كورس 21 يوم.',
    product_scope: 'review',
    account_role: 'merchant',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: false,
      qr_customizer: true,
      email_signature: false,
      scan_analytics: true,
      scan_geo_cities: true,
      optional_lead_capture: false,
      leads_crm: false,
      ocr_card_scanner: false,
      lead_followup: false,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: true,
      review_analytics_overview: true,
      reviews_ai_assistant: false,
      multi_platform_reviews: false,
      ai_article_studio: false,
      meeting_notes: false,
      integrations_api: false,
      team_workspace: false,
      company_fleet_manage: false,
      custody_reassign: false,
      course_21_day: false,
      challenge_kpi_submit: false,
      trader_bulk_inventory: false,
    },
  },
  {
    code: 'review_plan_premium',
    name_ar: 'كارت جوجل ريفيو — الخطة Premium (تحدي 21 يوم)',
    description_ar: 'كامل مميزات كارت التقييمات + كورس الـ 21 يوم + متابعة KPIs وتجهيز فيديو الاسترداد.',
    product_scope: 'review',
    account_role: 'merchant',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: false,
      qr_customizer: true,
      email_signature: false,
      scan_analytics: true,
      scan_geo_cities: true,
      optional_lead_capture: false,
      leads_crm: false,
      ocr_card_scanner: false,
      lead_followup: false,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: true,
      review_analytics_overview: true,
      reviews_ai_assistant: true,
      multi_platform_reviews: true,
      ai_article_studio: false,
      meeting_notes: false,
      integrations_api: false,
      team_workspace: false,
      company_fleet_manage: false,
      custody_reassign: false,
      course_21_day: true,
      challenge_kpi_submit: true,
      trader_bulk_inventory: false,
    },
  },
  {
    code: 'company_fleet_core',
    name_ar: 'باقة الشركات والأسطول الأساسية',
    description_ar: 'إدارة فريق الشركة، عهدة الكروت، تتبع مدن مسح المناديب، وسجل الليدز المركزي.',
    product_scope: 'company_fleet',
    account_role: 'company_admin',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: true,
      qr_customizer: true,
      email_signature: true,
      scan_analytics: true,
      scan_geo_cities: true,
      optional_lead_capture: true,
      leads_crm: true,
      ocr_card_scanner: true,
      lead_followup: true,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: false,
      review_analytics_overview: false,
      reviews_ai_assistant: false,
      multi_platform_reviews: false,
      ai_article_studio: false,
      meeting_notes: true,
      integrations_api: false,
      team_workspace: true,
      company_fleet_manage: true,
      custody_reassign: true,
      course_21_day: false,
      challenge_kpi_submit: false,
      trader_bulk_inventory: false,
    },
  },
  {
    code: 'company_fleet_enterprise',
    name_ar: 'باقة الشركات المتقدمة (Enterprise + API)',
    description_ar: 'كل مميزات باقة الشركات + تكاملات Webhook / API + استوديو المقالات + مساعد التقييمات.',
    product_scope: 'company_fleet',
    account_role: 'company_admin',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: true,
      qr_customizer: true,
      email_signature: true,
      scan_analytics: true,
      scan_geo_cities: true,
      optional_lead_capture: true,
      leads_crm: true,
      ocr_card_scanner: true,
      lead_followup: true,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: true,
      review_analytics_overview: true,
      reviews_ai_assistant: true,
      multi_platform_reviews: true,
      ai_article_studio: true,
      meeting_notes: true,
      integrations_api: true,
      team_workspace: true,
      company_fleet_manage: true,
      custody_reassign: true,
      course_21_day: false,
      challenge_kpi_submit: false,
      trader_bulk_inventory: false,
    },
  },
  {
    code: 'trader_reseller',
    name_ar: 'حساب تاجر / موزع معتمد',
    description_ar: 'حساب التاجر الشريك: يشوف تحليلات الديمو، يغيّر رابط التجربة، ويبلغ عن الأعطال، مع قفل أدوات الـ API المدفوعة ما لم تُفعّل.',
    product_scope: 'all',
    account_role: 'trader_reseller',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: true,
      qr_customizer: true,
      email_signature: false,
      scan_analytics: true,
      scan_geo_cities: true,
      optional_lead_capture: true,
      leads_crm: true,
      ocr_card_scanner: false,
      lead_followup: true,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: true,
      review_analytics_overview: true,
      reviews_ai_assistant: false,
      multi_platform_reviews: false,
      ai_article_studio: false,
      meeting_notes: false,
      integrations_api: false,
      team_workspace: false,
      company_fleet_manage: false,
      custody_reassign: false,
      course_21_day: true,
      challenge_kpi_submit: false,
      trader_bulk_inventory: true,
    },
  },
  {
    code: 'sales_rep_under_company',
    name_ar: 'مندوب مبيعات تحت شركة',
    description_ar: 'صلاحيات المندوب: يعدل بيانات كرته الشخصي، يجمع ليدز، يبلغ عن الكارت التالف، بدون إعادة تعيين العهدة أو تغيير إعدادات أسطول الشركة.',
    product_scope: 'company_fleet',
    account_role: 'sales_rep',
    is_system: true,
    is_active: true,
    features_json: {
      profile_edit: true,
      qr_customizer: true,
      email_signature: true,
      scan_analytics: true,
      scan_geo_cities: true,
      optional_lead_capture: true,
      leads_crm: true,
      ocr_card_scanner: true,
      lead_followup: true,
      lost_mode: true,
      report_broken_card: true,
      review_target_manage: false,
      review_analytics_overview: false,
      reviews_ai_assistant: false,
      multi_platform_reviews: false,
      ai_article_studio: false,
      meeting_notes: true,
      integrations_api: false,
      team_workspace: false,
      company_fleet_manage: false,
      custody_reassign: false,
      course_21_day: false,
      challenge_kpi_submit: false,
      trader_bulk_inventory: false,
    },
  },
];

export function isValidFeatureKey(value: string): value is FeatureKey {
  return Object.prototype.hasOwnProperty.call(FEATURE_DEFINITION_MAP, value);
}

export function inferProductScopeFromCard(input: {
  product?: string | null;
  batch_name?: string | null;
  is_free_profile?: boolean | null;
  product_type?: string | null;
  card_type?: string | null;
  company_id?: string | null;
}): ProductScopeKey {
  const pt = (input.product || input.product_type || '').toLowerCase();
  const ct = (input.card_type || '').toLowerCase();
  const batch = (input.batch_name || '').trim();

  if (pt === 'review' || ct === 'google_review') return 'review';
  if (pt === 'loyalty') return 'loyalty';
  if (
    pt === 'company' ||
    Boolean(input.company_id) ||
    (batch.length > 0 && batch !== 'SELF_INDIVIDUAL')
  ) {
    return 'company_fleet';
  }
  if (pt === 'personal' || input.is_free_profile) return 'personal';
  if (pt === 'business') return 'business';
  return 'personal';
}

export function getDefaultTemplateCodeForScope(
  productScope: ProductScopeKey,
  accountRole: AccountRoleKind,
  planTier?: string | null
): string {
  if (accountRole === 'trader_reseller') return 'trader_reseller';
  if (accountRole === 'sales_rep') return 'sales_rep_under_company';

  switch (productScope) {
    case 'review':
      return planTier === 'premium' ? 'review_plan_premium' : 'review_plan_a';
    case 'company_fleet':
      return 'company_fleet_core';
    case 'business':
      return 'business_pro';
    case 'personal':
    case 'loyalty':
    default:
      return 'personal_starter';
  }
}

export interface ResolvePermissionsInput {
  isSuperAdmin?: boolean;
  productScope: ProductScopeKey;
  accountRole?: AccountRoleKind;
  parentCompanyId?: string | null;
  templateCode?: string | null;
  planTier?: string | null;
  templatesMap?: Record<string, PermissionTemplateRecord>;
  productOverrides?: Partial<Record<FeatureKey, PermissionOverrideRecord>>;
  companyOverrides?: Partial<Record<FeatureKey, PermissionOverrideRecord>>;
  accountOverrides?: Partial<Record<FeatureKey, PermissionOverrideRecord>>;
  cardOverrides?: Partial<Record<FeatureKey, PermissionOverrideRecord>>;
}

export function resolveEffectivePermissions(
  input: ResolvePermissionsInput
): EffectivePermissionMap {
  const accountRole: AccountRoleKind = input.accountRole || 'merchant';
  const resolvedTemplateCode =
    input.templateCode ||
    getDefaultTemplateCodeForScope(
      input.productScope,
      accountRole,
      input.planTier
    );

  if (input.isSuperAdmin) {
    const adminFeatures = {} as Record<FeatureKey, ResolvedFeatureEntry>;
    for (const def of FEATURE_CATALOG) {
      adminFeatures[def.key] = {
        key: def.key,
        enabled: true,
        source: 'super_admin',
        paywallLabelAr: null,
      };
    }
    return {
      isSuperAdmin: true,
      productScope: input.productScope,
      accountRole,
      templateCode: resolvedTemplateCode,
      parentCompanyId: input.parentCompanyId || null,
      features: adminFeatures,
    };
  }

  const systemTemplate = SYSTEM_PACKAGE_TEMPLATES.find(
    (t) => t.code === resolvedTemplateCode
  );
  const templateObj =
    (resolvedTemplateCode && input.templatesMap?.[resolvedTemplateCode]) ||
    systemTemplate ||
    null;

  const resolvedFeatures = {} as Record<FeatureKey, ResolvedFeatureEntry>;

  for (const def of FEATURE_CATALOG) {
    let enabled = def.defaultEnabled;
    let source: FeatureResolutionSource = 'default';
    let paywallLabelAr: string | null = def.paidBadgeAr || null;

    if (templateObj && typeof templateObj.features_json?.[def.key] === 'boolean') {
      enabled = Boolean(templateObj.features_json[def.key]);
      source = 'template';
    }

    const pOver = input.productOverrides?.[def.key];
    if (pOver && typeof pOver.enabled === 'boolean') {
      enabled = pOver.enabled;
      source = 'product_override';
      if (pOver.paywall_label_ar !== undefined) {
        paywallLabelAr = pOver.paywall_label_ar || null;
      }
    }

    const cOver = input.companyOverrides?.[def.key];
    if (cOver && typeof cOver.enabled === 'boolean') {
      enabled = cOver.enabled;
      source = 'company_override';
      if (cOver.paywall_label_ar !== undefined) {
        paywallLabelAr = cOver.paywall_label_ar || null;
      }
    }

    const aOver = input.accountOverrides?.[def.key];
    if (aOver && typeof aOver.enabled === 'boolean') {
      enabled = aOver.enabled;
      source = 'account_override';
      if (aOver.paywall_label_ar !== undefined) {
        paywallLabelAr = aOver.paywall_label_ar || null;
      }
    }

    const cardOver = input.cardOverrides?.[def.key];
    if (cardOver && typeof cardOver.enabled === 'boolean') {
      enabled = cardOver.enabled;
      source = 'card_override';
      if (cardOver.paywall_label_ar !== undefined) {
        paywallLabelAr = cardOver.paywall_label_ar || null;
      }
    }

    resolvedFeatures[def.key] = {
      key: def.key,
      enabled,
      source,
      paywallLabelAr: enabled ? null : paywallLabelAr,
    };
  }

  return {
    isSuperAdmin: false,
    productScope: input.productScope,
    accountRole,
    templateCode: resolvedTemplateCode,
    parentCompanyId: input.parentCompanyId || null,
    features: resolvedFeatures,
  };
}

export function isFeatureEnabled(
  map: EffectivePermissionMap | null | undefined,
  featureKey: FeatureKey
): boolean {
  if (!map) return true; // Fail open cleanly if matrix isn't attached yet; server checks enforce when wired
  if (map.isSuperAdmin) return true;
  const entry = map.features?.[featureKey];
  return entry ? entry.enabled : Boolean(FEATURE_DEFINITION_MAP[featureKey]?.defaultEnabled);
}

export function formatPermissionLockNoticeAr(
  map: EffectivePermissionMap | null | undefined,
  featureKey: FeatureKey
): string {
  const def = FEATURE_DEFINITION_MAP[featureKey];
  const entry = map?.features?.[featureKey];
  const label = entry?.paywallLabelAr || def?.paidBadgeAr || 'ميزة مقفولة';
  const featureName = def?.labelAr || featureKey;
  return `${featureName} (${label}) — تواصل مع إدارة KUWI لتفعيلها على حسابك أو ترقية الباقة.`;
}
