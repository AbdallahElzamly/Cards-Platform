-- Phase 4: Multi-platform review links (stored in social_links),
-- blog_posts owner index for AI draft workflow, and strictly feature-flagged
-- text-only meeting_notes (ZERO audio storage columns; explicit consent required).

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'blog_posts'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_blog_posts_owner_status
      ON public.blog_posts (owner_id, status, created_at DESC);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.meeting_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  title text NOT NULL,
  consent_confirmed boolean NOT NULL CHECK (consent_confirmed = true),
  consent_confirmed_at timestamptz NOT NULL DEFAULT now(),
  transcript_text text NOT NULL,
  summary_text text NOT NULL,
  action_items text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_meeting_notes_owner_created
  ON public.meeting_notes (owner_id, created_at DESC);

ALTER TABLE public.meeting_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "meeting_notes_owner_select" ON public.meeting_notes;
CREATE POLICY "meeting_notes_owner_select"
  ON public.meeting_notes
  FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "meeting_notes_owner_insert" ON public.meeting_notes;
CREATE POLICY "meeting_notes_owner_insert"
  ON public.meeting_notes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id AND consent_confirmed = true);

DROP POLICY IF EXISTS "meeting_notes_owner_delete" ON public.meeting_notes;
CREATE POLICY "meeting_notes_owner_delete"
  ON public.meeting_notes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);
