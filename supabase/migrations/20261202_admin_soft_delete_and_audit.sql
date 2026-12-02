-- ============================================================================
-- MIGRATION: 20261202_admin_soft_delete_and_audit.sql
-- Purpose:
--   1. Add soft-delete support (deleted_at, deleted_by) to public.cards
--   2. Add Super Admin audit log table (public.admin_audit_logs)
--   3. Tighten RLS so non-admins / owners can never view/update/delete trashed cards
-- ============================================================================

-- 1. Soft-delete columns & performance indexes on public.cards
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS deleted_by uuid NULL;

CREATE INDEX IF NOT EXISTS idx_cards_deleted_at
  ON public.cards (deleted_at);

CREATE INDEX IF NOT EXISTS idx_cards_active_created
  ON public.cards (created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cards_active_filters
  ON public.cards (batch_name, status, product)
  WHERE deleted_at IS NULL;

-- 2. Immutable Super Admin Audit Log table (service_role only)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL,
  actor_email text NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL DEFAULT 'card',
  target_ids text[] NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny all client access to admin audit logs" ON public.admin_audit_logs;
CREATE POLICY "Deny all client access to admin audit logs"
  ON public.admin_audit_logs FOR ALL
  USING (false);

REVOKE ALL ON TABLE public.admin_audit_logs FROM anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.admin_audit_logs TO postgres, service_role;

-- 3. Enforce strict RLS isolation for deleted cards (Super Admin / service_role only)
REVOKE DELETE ON public.cards FROM anon, authenticated;
REVOKE DELETE ON public.business_cards FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own cards" ON public.cards;
CREATE POLICY "Owners can view own cards"
  ON public.cards FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id AND owner_id IS NOT NULL AND deleted_at IS NULL);

DROP POLICY IF EXISTS "Owners can update own active cards" ON public.cards;
CREATE POLICY "Owners can update own active cards"
  ON public.cards FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id AND owner_id IS NOT NULL AND deleted_at IS NULL)
  WITH CHECK (auth.uid() = owner_id AND owner_id IS NOT NULL AND deleted_at IS NULL);

DROP POLICY IF EXISTS "Public can view active business cards" ON public.business_cards;
CREATE POLICY "Public can view active business cards"
  ON public.business_cards FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.cards c
      WHERE c.id = public.business_cards.card_id
        AND c.deleted_at IS NULL
    )
    AND (
      is_active = true
      OR card_id IN (
        SELECT id FROM public.cards
        WHERE owner_id = auth.uid() AND owner_id IS NOT NULL AND deleted_at IS NULL
      )
    )
  );

DROP POLICY IF EXISTS "Owners can update own business cards" ON public.business_cards;
CREATE POLICY "Owners can update own business cards"
  ON public.business_cards FOR UPDATE
  TO authenticated
  USING (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id = auth.uid() AND owner_id IS NOT NULL AND deleted_at IS NULL
    )
  )
  WITH CHECK (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id = auth.uid() AND owner_id IS NOT NULL AND deleted_at IS NULL
    )
  );
