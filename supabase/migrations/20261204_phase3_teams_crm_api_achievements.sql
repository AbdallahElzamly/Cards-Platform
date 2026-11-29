-- Phase 3: Teams (roles & shared templates), Light CRM columns on card_leads,
-- Outbound Webhooks, Hashed Bearer API Keys, Achievements, and Blog Posts.
-- Safe, idempotent migration with strict Row-Level Security on EVERY table.

ALTER TABLE public.card_leads
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS crm_notes text,
  ADD COLUMN IF NOT EXISTS lead_score integer NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  member_email text NOT NULL,
  member_name text,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  assigned_card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, member_email)
);

CREATE INDEX IF NOT EXISTS idx_team_members_company
  ON public.team_members (company_id, created_at DESC);

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "team_members_company_read" ON public.team_members;
CREATE POLICY "team_members_company_read"
  ON public.team_members
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = team_members.company_id
        AND lower(coalesce(c.contact_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

DROP POLICY IF EXISTS "team_members_company_manage" ON public.team_members;
CREATE POLICY "team_members_company_manage"
  ON public.team_members
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = team_members.company_id
        AND lower(coalesce(c.contact_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = team_members.company_id
        AND lower(coalesce(c.contact_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

CREATE TABLE IF NOT EXISTS public.team_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  template_name text NOT NULL DEFAULT 'قالب الفريق الموحّد',
  surface_theme text NOT NULL DEFAULT 'obsidian',
  design_layout text NOT NULL DEFAULT 'classic',
  company_display_name text,
  default_website text,
  qr_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  locked_fields text[] NOT NULL DEFAULT '{}'::text[],
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id)
);

ALTER TABLE public.team_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "team_templates_company_all" ON public.team_templates;
CREATE POLICY "team_templates_company_all"
  ON public.team_templates
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = team_templates.company_id
        AND lower(coalesce(c.contact_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
    OR EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.company_id = team_templates.company_id
        AND tm.user_id = auth.uid()
        AND tm.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = team_templates.company_id
        AND lower(coalesce(c.contact_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
    OR EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.company_id = team_templates.company_id
        AND tm.user_id = auth.uid()
        AND tm.role IN ('owner', 'admin')
    )
  );

CREATE TABLE IF NOT EXISTS public.user_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Zapier Webhook',
  target_url text NOT NULL,
  signing_secret text NOT NULL,
  events text[] NOT NULL DEFAULT ARRAY['lead.created']::text[],
  is_active boolean NOT NULL DEFAULT true,
  last_status_code integer,
  last_triggered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_webhooks_owner
  ON public.user_webhooks (owner_id, created_at DESC);

ALTER TABLE public.user_webhooks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_webhooks_owner_all" ON public.user_webhooks;
CREATE POLICY "user_webhooks_owner_all"
  ON public.user_webhooks
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE TABLE IF NOT EXISTS public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL DEFAULT ARRAY['leads:read', 'cards:read', 'analytics:read']::text[],
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_owner
  ON public.api_keys (owner_id, created_at DESC);

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "api_keys_owner_all" ON public.api_keys;
CREATE POLICY "api_keys_owner_all"
  ON public.api_keys
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_key text NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, badge_key)
);

ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_achievements_owner_all" ON public.user_achievements;
CREATE POLICY "user_achievements_owner_all"
  ON public.user_achievements
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  excerpt text NOT NULL,
  content_markdown text NOT NULL,
  category text NOT NULL DEFAULT 'نصائح عملية',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_published
  ON public.blog_posts (status, published_at DESC);

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "blog_posts_public_read_published" ON public.blog_posts;
CREATE POLICY "blog_posts_public_read_published"
  ON public.blog_posts
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published' OR auth.uid() = owner_id);

DROP POLICY IF EXISTS "blog_posts_owner_write" ON public.blog_posts;
CREATE POLICY "blog_posts_owner_write"
  ON public.blog_posts
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);
