-- Phase 2: Card designs / custom QR support, review count monitor snapshots,
-- owner-approved AI review reply drafts, and lead follow-up email automation.
-- Safe, idempotent migration with strict Row-Level Security on every table.

ALTER TABLE public.card_leads
  ADD COLUMN IF NOT EXISTS visitor_email text;

CREATE TABLE IF NOT EXISTS public.review_count_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  source_provider text NOT NULL DEFAULT 'manual_stub'
    CHECK (source_provider IN ('google_places_api', 'manual_stub')),
  place_id text,
  review_count integer NOT NULL CHECK (review_count >= 0),
  previous_count integer CHECK (previous_count IS NULL OR previous_count >= 0),
  delta integer NOT NULL DEFAULT 0,
  notes text,
  checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_review_count_snapshots_card_checked
  ON public.review_count_snapshots (card_id, checked_at DESC);

CREATE INDEX IF NOT EXISTS idx_review_count_snapshots_owner
  ON public.review_count_snapshots (owner_id, checked_at DESC);

ALTER TABLE public.review_count_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_snapshots_owner_select" ON public.review_count_snapshots;
CREATE POLICY "review_snapshots_owner_select"
  ON public.review_count_snapshots
  FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "review_snapshots_owner_insert" ON public.review_count_snapshots;
CREATE POLICY "review_snapshots_owner_insert"
  ON public.review_count_snapshots
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE TABLE IF NOT EXISTS public.review_reply_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  reviewer_name text,
  review_text text NOT NULL,
  language text NOT NULL CHECK (language IN ('ar-EG', 'en')),
  tone text NOT NULL DEFAULT 'warm' CHECK (tone IN ('warm', 'professional', 'apologetic')),
  draft_text text NOT NULL,
  provider text NOT NULL DEFAULT 'template' CHECK (provider IN ('gemini', 'template')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'copied')),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_review_reply_drafts_card_created
  ON public.review_reply_drafts (card_id, created_at DESC);

ALTER TABLE public.review_reply_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_reply_drafts_owner_all" ON public.review_reply_drafts;
CREATE POLICY "review_reply_drafts_owner_all"
  ON public.review_reply_drafts
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE TABLE IF NOT EXISTS public.lead_email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  template_name text NOT NULL DEFAULT 'متابعة بعد التعارف',
  subject text NOT NULL,
  body text NOT NULL,
  auto_send_enabled boolean NOT NULL DEFAULT false,
  delay_minutes integer NOT NULL DEFAULT 0 CHECK (delay_minutes >= 0 AND delay_minutes <= 10080),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, card_id)
);

ALTER TABLE public.lead_email_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lead_email_templates_owner_all" ON public.lead_email_templates;
CREATE POLICY "lead_email_templates_owner_all"
  ON public.lead_email_templates
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE TABLE IF NOT EXISTS public.lead_followup_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  lead_id uuid,
  recipient_name text NOT NULL,
  recipient_email text,
  subject text NOT NULL,
  rendered_body text NOT NULL,
  delivery_mode text NOT NULL CHECK (delivery_mode IN ('resend', 'queued_manual', 'mailto')),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('sent', 'queued', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lead_followup_logs_card_created
  ON public.lead_followup_logs (card_id, created_at DESC);

ALTER TABLE public.lead_followup_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lead_followup_logs_owner_all" ON public.lead_followup_logs;
CREATE POLICY "lead_followup_logs_owner_all"
  ON public.lead_followup_logs
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);
