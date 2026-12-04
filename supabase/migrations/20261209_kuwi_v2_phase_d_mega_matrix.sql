-- KUWI v2 Phase D: Permission Mega Matrix (Product / Package Template / Company / Account / Card)
-- Enables locking, gating, and monetizing any feature per product OR per customer/trader/sales-rep/company/card.
-- Founder / Super Admin (isSuperAdminEmail) always keeps full master access at runtime.

CREATE TABLE IF NOT EXISTS public.permission_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name_ar text NOT NULL,
  description_ar text,
  product_scope text NOT NULL DEFAULT 'all'
    CHECK (product_scope IN ('all', 'personal', 'business', 'company_fleet', 'review', 'loyalty')),
  account_role text NOT NULL DEFAULT 'merchant'
    CHECK (account_role IN ('merchant', 'trader_reseller', 'sales_rep', 'company_admin')),
  features_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.permission_template_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_type text NOT NULL CHECK (scope_type IN ('company', 'account', 'card')),
  scope_id text NOT NULL,
  template_code text NOT NULL REFERENCES public.permission_templates(code) ON DELETE CASCADE,
  account_role text NOT NULL DEFAULT 'merchant'
    CHECK (account_role IN ('merchant', 'trader_reseller', 'sales_rep', 'company_admin')),
  parent_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope_type, scope_id)
);

CREATE TABLE IF NOT EXISTS public.permission_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_type text NOT NULL CHECK (scope_type IN ('product', 'company', 'account', 'card')),
  scope_id text NOT NULL,
  feature_key text NOT NULL,
  enabled boolean NOT NULL,
  paywall_label_ar text,
  note text,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope_type, scope_id, feature_key)
);

CREATE INDEX IF NOT EXISTS idx_permission_assignments_scope
  ON public.permission_template_assignments(scope_type, scope_id);

CREATE INDEX IF NOT EXISTS idx_permission_assignments_parent_company
  ON public.permission_template_assignments(parent_company_id);

CREATE INDEX IF NOT EXISTS idx_permission_overrides_scope
  ON public.permission_overrides(scope_type, scope_id);

CREATE INDEX IF NOT EXISTS idx_permission_overrides_feature
  ON public.permission_overrides(feature_key);

ALTER TABLE public.permission_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_template_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_overrides ENABLE ROW LEVEL SECURITY;

-- Public/authenticated reads on templates only for active catalog display; no direct writes from anon/authenticated
DROP POLICY IF EXISTS "permission_templates_no_direct_write" ON public.permission_templates;
CREATE POLICY "permission_templates_no_direct_write"
  ON public.permission_templates
  FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "permission_assignments_deny_client" ON public.permission_template_assignments;
CREATE POLICY "permission_assignments_deny_client"
  ON public.permission_template_assignments
  FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "permission_overrides_deny_client" ON public.permission_overrides;
CREATE POLICY "permission_overrides_deny_client"
  ON public.permission_overrides
  FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.permission_templates FROM anon, authenticated;
REVOKE ALL ON public.permission_template_assignments FROM anon, authenticated;
REVOKE ALL ON public.permission_overrides FROM anon, authenticated;

GRANT ALL PRIVILEGES ON public.permission_templates TO postgres, service_role;
GRANT ALL PRIVILEGES ON public.permission_template_assignments TO postgres, service_role;
GRANT ALL PRIVILEGES ON public.permission_overrides TO postgres, service_role;

-- Seed 8 system package templates (idempotent)
INSERT INTO public.permission_templates
  (code, name_ar, description_ar, product_scope, account_role, features_json, is_system, is_active)
VALUES
  (
    'personal_starter',
    'باقة الكارت الشخصي الأساسية',
    'تعديل البروفايل، التحليلات الأساسية، حفظ جهة الاتصال مع ليدز اختياري، وتخصيص QR.',
    'personal',
    'merchant',
    '{"profile_edit":true,"qr_customizer":true,"email_signature":true,"scan_analytics":true,"scan_geo_cities":false,"optional_lead_capture":true,"leads_crm":true,"ocr_card_scanner":false,"lead_followup":false,"lost_mode":true,"report_broken_card":true,"review_target_manage":false,"review_analytics_overview":false,"reviews_ai_assistant":false,"multi_platform_reviews":false,"ai_article_studio":false,"meeting_notes":false,"integrations_api":false,"team_workspace":false,"company_fleet_manage":false,"custody_reassign":false,"course_21_day":false,"challenge_kpi_submit":false,"trader_bulk_inventory":false}'::jsonb,
    true,
    true
  ),
  (
    'business_pro',
    'باقة البيزنس الاحترافية',
    'بروفايل متكامل + ليدز + مسح الكروت بالذكاء الاصطناعي + متابعة العملاء + خريطة المدن.',
    'business',
    'merchant',
    '{"profile_edit":true,"qr_customizer":true,"email_signature":true,"scan_analytics":true,"scan_geo_cities":true,"optional_lead_capture":true,"leads_crm":true,"ocr_card_scanner":true,"lead_followup":true,"lost_mode":true,"report_broken_card":true,"review_target_manage":false,"review_analytics_overview":false,"reviews_ai_assistant":false,"multi_platform_reviews":true,"ai_article_studio":true,"meeting_notes":true,"integrations_api":false,"team_workspace":false,"company_fleet_manage":false,"custody_reassign":false,"course_21_day":false,"challenge_kpi_submit":false,"trader_bulk_inventory":false}'::jsonb,
    true,
    true
  ),
  (
    'review_plan_a',
    'كارت جوجل ريفيو — الخطة A',
    'توجيه مباشر للتقييم، تعديل الرابط، تحليلات المسح والمدن، ومؤشر جوجل الأساسي بدون كورس 21 يوم.',
    'review',
    'merchant',
    '{"profile_edit":false,"qr_customizer":true,"email_signature":false,"scan_analytics":true,"scan_geo_cities":true,"optional_lead_capture":false,"leads_crm":false,"ocr_card_scanner":false,"lead_followup":false,"lost_mode":true,"report_broken_card":true,"review_target_manage":true,"review_analytics_overview":true,"reviews_ai_assistant":false,"multi_platform_reviews":false,"ai_article_studio":false,"meeting_notes":false,"integrations_api":false,"team_workspace":false,"company_fleet_manage":false,"custody_reassign":false,"course_21_day":false,"challenge_kpi_submit":false,"trader_bulk_inventory":false}'::jsonb,
    true,
    true
  ),
  (
    'review_plan_premium',
    'كارت جوجل ريفيو — الخطة Premium (تحدي 21 يوم)',
    'كامل مميزات كارت التقييمات + كورس الـ 21 يوم + متابعة KPIs وتجهيز فيديو الاسترداد.',
    'review',
    'merchant',
    '{"profile_edit":false,"qr_customizer":true,"email_signature":false,"scan_analytics":true,"scan_geo_cities":true,"optional_lead_capture":false,"leads_crm":false,"ocr_card_scanner":false,"lead_followup":false,"lost_mode":true,"report_broken_card":true,"review_target_manage":true,"review_analytics_overview":true,"reviews_ai_assistant":true,"multi_platform_reviews":true,"ai_article_studio":false,"meeting_notes":false,"integrations_api":false,"team_workspace":false,"company_fleet_manage":false,"custody_reassign":false,"course_21_day":true,"challenge_kpi_submit":true,"trader_bulk_inventory":false}'::jsonb,
    true,
    true
  ),
  (
    'company_fleet_core',
    'باقة الشركات والأسطول الأساسية',
    'إدارة فريق الشركة، عهدة الكروت، تتبع مدن مسح المناديب، وسجل الليدز المركزي.',
    'company_fleet',
    'company_admin',
    '{"profile_edit":true,"qr_customizer":true,"email_signature":true,"scan_analytics":true,"scan_geo_cities":true,"optional_lead_capture":true,"leads_crm":true,"ocr_card_scanner":true,"lead_followup":true,"lost_mode":true,"report_broken_card":true,"review_target_manage":false,"review_analytics_overview":false,"reviews_ai_assistant":false,"multi_platform_reviews":false,"ai_article_studio":false,"meeting_notes":true,"integrations_api":false,"team_workspace":true,"company_fleet_manage":true,"custody_reassign":true,"course_21_day":false,"challenge_kpi_submit":false,"trader_bulk_inventory":false}'::jsonb,
    true,
    true
  ),
  (
    'company_fleet_enterprise',
    'باقة الشركات المتقدمة (Enterprise + API)',
    'كل مميزات باقة الشركات + تكاملات Webhook / API + استوديو المقالات + مساعد التقييمات.',
    'company_fleet',
    'company_admin',
    '{"profile_edit":true,"qr_customizer":true,"email_signature":true,"scan_analytics":true,"scan_geo_cities":true,"optional_lead_capture":true,"leads_crm":true,"ocr_card_scanner":true,"lead_followup":true,"lost_mode":true,"report_broken_card":true,"review_target_manage":true,"review_analytics_overview":true,"reviews_ai_assistant":true,"multi_platform_reviews":true,"ai_article_studio":true,"meeting_notes":true,"integrations_api":true,"team_workspace":true,"company_fleet_manage":true,"custody_reassign":true,"course_21_day":false,"challenge_kpi_submit":false,"trader_bulk_inventory":false}'::jsonb,
    true,
    true
  ),
  (
    'trader_reseller',
    'حساب تاجر / موزع معتمد',
    'حساب التاجر الشريك: يشوف تحليلات الديمو، يغيّر رابط التجربة، ويبلغ عن الأعطال، مع إخفاء أدوات إدارة الشركات والـ API المدفوعة ما لم تُفعّل له.',
    'all',
    'trader_reseller',
    '{"profile_edit":true,"qr_customizer":true,"email_signature":false,"scan_analytics":true,"scan_geo_cities":true,"optional_lead_capture":true,"leads_crm":true,"ocr_card_scanner":false,"lead_followup":true,"lost_mode":true,"report_broken_card":true,"review_target_manage":true,"review_analytics_overview":true,"reviews_ai_assistant":false,"multi_platform_reviews":false,"ai_article_studio":false,"meeting_notes":false,"integrations_api":false,"team_workspace":false,"company_fleet_manage":false,"custody_reassign":false,"course_21_day":true,"challenge_kpi_submit":false,"trader_bulk_inventory":true}'::jsonb,
    true,
    true
  ),
  (
    'sales_rep_under_company',
    'مندوب مبيعات تحت شركة',
    'صلاحيات المندوب: يعدل بيانات كرته الشخصي، يجمع ليدز، يبلغ عن الكارت التالف، لكن بدون إعادة تعيين العهدة أو تغيير إعدادات أسطول الشركة أو API.',
    'company_fleet',
    'sales_rep',
    '{"profile_edit":true,"qr_customizer":true,"email_signature":true,"scan_analytics":true,"scan_geo_cities":true,"optional_lead_capture":true,"leads_crm":true,"ocr_card_scanner":true,"lead_followup":true,"lost_mode":true,"report_broken_card":true,"review_target_manage":false,"review_analytics_overview":false,"reviews_ai_assistant":false,"multi_platform_reviews":false,"ai_article_studio":false,"meeting_notes":true,"integrations_api":false,"team_workspace":false,"company_fleet_manage":false,"custody_reassign":false,"course_21_day":false,"challenge_kpi_submit":false,"trader_bulk_inventory":false}'::jsonb,
    true,
    true
  )
ON CONFLICT (code) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  description_ar = EXCLUDED.description_ar,
  product_scope = EXCLUDED.product_scope,
  account_role = EXCLUDED.account_role,
  features_json = EXCLUDED.features_json,
  is_system = true,
  updated_at = now();
