-- ============================================================================
-- MIGRATION: 20261202_phase1_analytics_and_profiles.sql
-- Description:
--   1. Support multiple profiles per account with human labels & primary pin.
--   2. Add composite analytics indexes on public.scans (zero raw IPs stored).
--   3. Verify RLS remains strictly enabled across core card tables.
-- ============================================================================

ALTER TABLE public.business_cards
  ADD COLUMN IF NOT EXISTS profile_label text,
  ADD COLUMN IF NOT EXISTS is_primary boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_scans_card_source_date
  ON public.scans(card_id, source, scanned_at DESC);

CREATE INDEX IF NOT EXISTS idx_scans_card_device
  ON public.scans(card_id, device_type);

ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_events ENABLE ROW LEVEL SECURITY;
