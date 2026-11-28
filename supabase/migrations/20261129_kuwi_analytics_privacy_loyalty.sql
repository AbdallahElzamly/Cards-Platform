-- ============================================================================
-- MIGRATION: 20261129_kuwi_analytics_privacy_loyalty.sql
-- Description:
--   1. Add source tracking to scans and card_leads (NFC, QR, direct, share).
--   2. Add google_review_url, privacy_preset, privacy_mode_active to business_cards.
--   3. Add menu_url column to loyalty_programs for direct open-redirect-safe storage.
--   4. Create public.card_events for channel click analytics with strict RLS.
-- ============================================================================

ALTER TABLE public.scans
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'direct';

ALTER TABLE public.card_leads
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'direct';

ALTER TABLE public.business_cards
  ADD COLUMN IF NOT EXISTS google_review_url text,
  ADD COLUMN IF NOT EXISTS privacy_preset text NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS privacy_mode_active boolean NOT NULL DEFAULT false;

ALTER TABLE public.loyalty_programs
  ADD COLUMN IF NOT EXISTS menu_url text;

CREATE TABLE IF NOT EXISTS public.card_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (
    event_type IN (
      'call',
      'whatsapp',
      'linkedin',
      'instagram',
      'facebook',
      'save_contact',
      'email',
      'website',
      'google_review',
      'other'
    )
  ),
  source text NOT NULL DEFAULT 'direct',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_events_card_created
  ON public.card_events(card_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_card_events_card_type
  ON public.card_events(card_id, event_type);

ALTER TABLE public.card_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.card_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.card_events TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.card_events TO postgres, service_role;

DROP POLICY IF EXISTS "Owners can view own card events" ON public.card_events;
CREATE POLICY "Owners can view own card events"
  ON public.card_events FOR SELECT
  TO authenticated
  USING (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id = auth.uid() AND owner_id IS NOT NULL
    )
  );
