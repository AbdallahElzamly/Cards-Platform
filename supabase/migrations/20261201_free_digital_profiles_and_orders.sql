-- ============================================================================
-- MIGRATION: 20261201_free_digital_profiles_and_orders.sql
-- Description:
--   1. Mark free digital profiles explicitly on public.cards (`is_free_profile`).
--   2. Backfill existing FREE_DIGITAL and SELF_INDIVIDUAL cards.
--   3. Create public.card_order_requests for tracking free-profile -> physical
--      card order conversion with strict RLS (service_role / server-only).
-- ============================================================================

ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS is_free_profile boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_cards_free_profile
  ON public.cards(is_free_profile)
  WHERE is_free_profile = true;

UPDATE public.cards
SET is_free_profile = true
WHERE batch_name IN ('FREE_DIGITAL', 'SELF_INDIVIDUAL')
  AND is_free_profile = false;

CREATE TABLE IF NOT EXISTS public.card_order_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  source_slug text,
  requester_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  requester_type text NOT NULL DEFAULT 'owner' CHECK (requester_type IN ('owner', 'visitor')),
  source_surface text NOT NULL DEFAULT 'public_profile' CHECK (
    source_surface IN ('public_profile', 'dashboard', 'free_signup')
  ),
  is_from_free_profile boolean NOT NULL DEFAULT true,
  requester_name text NOT NULL,
  requester_phone text NOT NULL,
  requester_note text,
  status text NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'contacted', 'completed', 'cancelled')
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_order_requests_source_created
  ON public.card_order_requests(source_card_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_card_order_requests_created
  ON public.card_order_requests(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_card_order_requests_free_status
  ON public.card_order_requests(is_from_free_profile, status);

ALTER TABLE public.card_order_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny all client access to card order requests" ON public.card_order_requests;
CREATE POLICY "Deny all client access to card order requests"
  ON public.card_order_requests FOR ALL
  USING (false);

REVOKE ALL ON TABLE public.card_order_requests FROM anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.card_order_requests TO postgres, service_role;
