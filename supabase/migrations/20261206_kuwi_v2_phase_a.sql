-- ============================================================================
-- MIGRATION: 20261206_kuwi_v2_phase_a.sql
-- Description: KUWI v2 Phase A
--   1. Cards: target_locked, google_place_id, google_place_name, target_change_count
--   2. Scans: region (approximate Cloudflare cf-region, no GPS/raw IP)
--   3. Card leads: nullable visitor_phone (optional email-only leads) + consent fields
--   4. card_activation_codes: hashed single-use secret activation codes (client-denied)
--   5. card_target_changes: full audit log for target URL/place edits
--   6. card_fault_reports: "Card broken" merchant reports & super-admin resolution queue
--   7. Strict RLS hardening: revoke direct client UPDATE on cards; strict owner_id checks
-- ============================================================================

-- 1. Extend public.cards
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS target_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS google_place_id text,
  ADD COLUMN IF NOT EXISTS google_place_name text,
  ADD COLUMN IF NOT EXISTS target_change_count integer NOT NULL DEFAULT 0;

-- 2. Extend public.scans with approximate region (Cloudflare cf-region header)
ALTER TABLE public.scans
  ADD COLUMN IF NOT EXISTS region text;

CREATE INDEX IF NOT EXISTS idx_scans_card_geo
  ON public.scans (card_id, country, region, city);

-- 3. Extend public.card_leads for optional personal card lead capture with explicit consent
ALTER TABLE public.card_leads
  ALTER COLUMN visitor_phone DROP NOT NULL;

ALTER TABLE public.card_leads
  ADD COLUMN IF NOT EXISTS consent_given boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS consent_text text;

-- 4. Secret single-use activation codes (hashed HMAC-SHA256 only; never plaintext)
CREATE TABLE IF NOT EXISTS public.card_activation_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  code_hash text UNIQUE NOT NULL,
  code_hint text NOT NULL,
  used_at timestamptz,
  used_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_activation_codes_card_active
  ON public.card_activation_codes (card_id, used_at, revoked_at);

ALTER TABLE public.card_activation_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny all client access to activation codes" ON public.card_activation_codes;
CREATE POLICY "Deny all client access to activation codes"
  ON public.card_activation_codes FOR ALL
  USING (false);

REVOKE ALL ON TABLE public.card_activation_codes FROM anon, authenticated;

-- 5. Target URL / Google Place change audit log
CREATE TABLE IF NOT EXISTS public.card_target_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  changed_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_email text,
  changed_by_role text NOT NULL DEFAULT 'merchant' CHECK (changed_by_role IN ('merchant', 'admin', 'activation')),
  old_target_url text,
  new_target_url text,
  old_place_name text,
  new_place_name text,
  old_place_id text,
  new_place_id text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_target_changes_card_created
  ON public.card_target_changes (card_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_card_target_changes_created
  ON public.card_target_changes (created_at DESC);

ALTER TABLE public.card_target_changes ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.card_target_changes FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own card target changes" ON public.card_target_changes;
CREATE POLICY "Owners can view own card target changes"
  ON public.card_target_changes FOR SELECT
  TO authenticated
  USING (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 6. "Card broken" fault reports
CREATE TABLE IF NOT EXISTS public.card_fault_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  reported_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reported_by_email text,
  reason text NOT NULL CHECK (reason IN ('nfc_dead', 'qr_damaged', 'physical_broken', 'wrong_print', 'other')),
  note text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'replaced', 'resolved', 'rejected')),
  admin_note text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_fault_reports_status_created
  ON public.card_fault_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_card_fault_reports_card_created
  ON public.card_fault_reports (card_id, created_at DESC);

ALTER TABLE public.card_fault_reports ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.card_fault_reports FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own card fault reports" ON public.card_fault_reports;
CREATE POLICY "Owners can view own card fault reports"
  ON public.card_fault_reports FOR SELECT
  TO authenticated
  USING (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 7. Strict RLS hardening on cards, card_leads, and scans
-- Revoke direct client UPDATE on public.cards so merchants cannot bypass target_locked or audit logs.
DROP POLICY IF EXISTS "Owners can update own active cards" ON public.cards;
REVOKE UPDATE ON TABLE public.cards FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own cards" ON public.cards;
CREATE POLICY "Owners can view own cards"
  ON public.cards FOR SELECT
  TO authenticated
  USING (owner_id IS NOT NULL AND auth.uid() = owner_id);

DROP POLICY IF EXISTS "Owners can view leads for their business cards" ON public.card_leads;
CREATE POLICY "Owners can view leads for their business cards"
  ON public.card_leads FOR SELECT
  TO authenticated
  USING (
    business_card_id IN (
      SELECT bc.id FROM public.business_cards bc
      JOIN public.cards c ON bc.card_id = c.id
      WHERE c.owner_id IS NOT NULL AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Owners can view scans for their cards" ON public.scans;
CREATE POLICY "Owners can view scans for their cards"
  ON public.scans FOR SELECT
  TO authenticated
  USING (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 8. Ensure service_role & postgres have full privileges
GRANT ALL PRIVILEGES ON TABLE
  public.card_activation_codes,
  public.card_target_changes,
  public.card_fault_reports
TO postgres, service_role;
