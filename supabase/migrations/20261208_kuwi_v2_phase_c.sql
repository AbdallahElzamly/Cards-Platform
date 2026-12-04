-- ============================================================================
-- MIGRATION: 20261208_kuwi_v2_phase_c.sql
-- Description: KUWI v2 Phase C — 21-Day Challenge Course, Plan A / Plan Premium,
--   5-Condition KPI Tracking & 1000 EGP 365-Day Guarantee Eligibility
--   Strict RLS: SELECT only for card owner; all mutations via service_role.
-- ============================================================================

-- 1. Challenge enrollments (Plan A vs Plan Premium)
CREATE TABLE IF NOT EXISTS public.challenge_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid UNIQUE NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_tier text NOT NULL DEFAULT 'plan_a' CHECK (plan_tier IN ('plan_a', 'plan_premium')),
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  guarantee_end_at timestamptz NOT NULL DEFAULT (now() + interval '365 days'),
  refund_status text NOT NULL DEFAULT 'not_applicable'
    CHECK (refund_status IN ('not_applicable', 'tracking', 'eligible', 'approved', 'paid', 'ineligible')),
  refund_payout_method text
    CHECK (refund_payout_method IS NULL OR refund_payout_method IN ('cash', 'credit')),
  admin_notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_challenge_enrollments_owner
  ON public.challenge_enrollments (owner_id, plan_tier);

ALTER TABLE public.challenge_enrollments ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.challenge_enrollments FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own challenge enrollments" ON public.challenge_enrollments;
CREATE POLICY "Owners can view own challenge enrollments"
  ON public.challenge_enrollments FOR SELECT
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
    AND card_id IN (
      SELECT id FROM public.cards WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 2. Course lesson progress (Condition 1: watched in first 21 days)
CREATE TABLE IF NOT EXISTS public.course_lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_day integer NOT NULL CHECK (lesson_day >= 1 AND lesson_day <= 21),
  watched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (card_id, lesson_day)
);

CREATE INDEX IF NOT EXISTS idx_course_lesson_progress_card
  ON public.course_lesson_progress (card_id, lesson_day);

ALTER TABLE public.course_lesson_progress ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.course_lesson_progress FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own course lesson progress" ON public.course_lesson_progress;
CREATE POLICY "Owners can view own course lesson progress"
  ON public.course_lesson_progress FOR SELECT
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
    AND card_id IN (
      SELECT id FROM public.cards WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 3. Daily-apply checklist logs (Condition 2)
CREATE TABLE IF NOT EXISTS public.challenge_daily_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  applied boolean NOT NULL DEFAULT true,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (card_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_challenge_daily_logs_card_date
  ON public.challenge_daily_logs (card_id, log_date DESC);

ALTER TABLE public.challenge_daily_logs ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.challenge_daily_logs FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own challenge daily logs" ON public.challenge_daily_logs;
CREATE POLICY "Owners can view own challenge daily logs"
  ON public.challenge_daily_logs FOR SELECT
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
    AND card_id IN (
      SELECT id FROM public.cards WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 4. Weekly profile + 2-3 photos logs (Condition 4)
CREATE TABLE IF NOT EXISTS public.challenge_weekly_photo_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_key text NOT NULL,
  profile_updated boolean NOT NULL DEFAULT false,
  photos_count integer NOT NULL DEFAULT 0 CHECK (photos_count >= 0 AND photos_count <= 20),
  note text,
  logged_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (card_id, week_key)
);

CREATE INDEX IF NOT EXISTS idx_challenge_weekly_photo_logs_card
  ON public.challenge_weekly_photo_logs (card_id, logged_at DESC);

ALTER TABLE public.challenge_weekly_photo_logs ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.challenge_weekly_photo_logs FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own challenge weekly photo logs" ON public.challenge_weekly_photo_logs;
CREATE POLICY "Owners can view own challenge weekly photo logs"
  ON public.challenge_weekly_photo_logs FOR SELECT
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
    AND card_id IN (
      SELECT id FROM public.cards WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 5. Return video submission & 4 confirmations (Condition 5)
CREATE TABLE IF NOT EXISTS public.challenge_return_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid UNIQUE NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_url text NOT NULL,
  confirmed_card_return boolean NOT NULL DEFAULT false,
  confirmed_before_after boolean NOT NULL DEFAULT false,
  confirmed_reviews_gained boolean NOT NULL DEFAULT false,
  marketing_consent boolean NOT NULL DEFAULT false,
  verification_status text NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  admin_note text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_challenge_return_videos_status
  ON public.challenge_return_videos (verification_status, submitted_at DESC);

ALTER TABLE public.challenge_return_videos ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.challenge_return_videos FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners can view own challenge return videos" ON public.challenge_return_videos;
CREATE POLICY "Owners can view own challenge return videos"
  ON public.challenge_return_videos FOR SELECT
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
    AND card_id IN (
      SELECT id FROM public.cards WHERE owner_id IS NOT NULL AND owner_id = auth.uid()
    )
  );

-- 6. Service role grants
GRANT ALL PRIVILEGES ON TABLE
  public.challenge_enrollments,
  public.course_lesson_progress,
  public.challenge_daily_logs,
  public.challenge_weekly_photo_logs,
  public.challenge_return_videos
TO postgres, service_role;
