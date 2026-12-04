-- ============================================================================
-- MIGRATION: 20261207_kuwi_v2_phase_b.sql
-- Description: KUWI v2 Phase B
--   1. public.card_review_baselines: immutable "before signing" baseline snapshot
--   2. public.card_place_reviews_cache: server-side cached Google Places API v1
--      read-only snapshot (rating, review_count, recent_reviews)
--   3. Strict RLS: SELECT only for card owners; all writes via service_role
-- ============================================================================

-- 1. Immutable "before signing" baseline snapshot per card
CREATE TABLE IF NOT EXISTS public.card_review_baselines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid UNIQUE NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  place_id text,
  place_name text,
  baseline_rating numeric(3,2)
    CHECK (baseline_rating IS NULL OR (baseline_rating >= 0 AND baseline_rating <= 5)),
  baseline_review_count integer NOT NULL DEFAULT 0 CHECK (baseline_review_count >= 0),
  source_provider text NOT NULL DEFAULT 'google_places_api'
    CHECK (source_provider IN ('google_places_api', 'manual_initial', 'unavailable')),
  captured_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_review_baselines_card
  ON public.card_review_baselines (card_id);

CREATE INDEX IF NOT EXISTS idx_card_review_baselines_captured
  ON public.card_review_baselines (captured_at DESC);

ALTER TABLE public.card_review_baselines ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.card_review_baselines FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own card review baseline" ON public.card_review_baselines;
CREATE POLICY "Owners can view own card review baseline"
  ON public.card_review_baselines FOR SELECT
  TO authenticated
  USING (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 2. Server-side cached Google Places API v1 read-only snapshot
CREATE TABLE IF NOT EXISTS public.card_place_reviews_cache (
  card_id uuid PRIMARY KEY REFERENCES public.cards(id) ON DELETE CASCADE,
  place_id text NOT NULL,
  place_name text,
  rating numeric(3,2)
    CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5)),
  review_count integer NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  recent_reviews jsonb NOT NULL DEFAULT '[]'::jsonb,
  source_provider text NOT NULL DEFAULT 'google_places_api'
    CHECK (source_provider IN ('google_places_api', 'cache_fallback')),
  fetched_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_card_place_reviews_cache_place
  ON public.card_place_reviews_cache (place_id);

CREATE INDEX IF NOT EXISTS idx_card_place_reviews_cache_expires
  ON public.card_place_reviews_cache (expires_at);

ALTER TABLE public.card_place_reviews_cache ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.card_place_reviews_cache FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own card place reviews cache" ON public.card_place_reviews_cache;
CREATE POLICY "Owners can view own card place reviews cache"
  ON public.card_place_reviews_cache FOR SELECT
  TO authenticated
  USING (
    card_id IN (
      SELECT id FROM public.cards
      WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 3. Service role privileges
GRANT ALL PRIVILEGES ON TABLE
  public.card_review_baselines,
  public.card_place_reviews_cache
TO postgres, service_role;
