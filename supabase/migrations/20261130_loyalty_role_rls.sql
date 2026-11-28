-- Harden Row Level Security on loyalty tables so individual accounts can never
-- query loyalty_programs (including daily_pin_display) directly from Supabase clients.

DROP POLICY IF EXISTS "Owners can view own loyalty programs" ON public.loyalty_programs;
CREATE POLICY "Owners can view own loyalty programs"
ON public.loyalty_programs FOR SELECT
USING (
  auth.uid() = owner_id
  AND (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant', 'admin')
    OR (
      coalesce(auth.jwt() -> 'user_metadata' ->> 'account_kind', '') <> 'individual'
      AND coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant')
    )
  )
);

DROP POLICY IF EXISTS "Owners can insert own loyalty programs" ON public.loyalty_programs;
CREATE POLICY "Owners can insert own loyalty programs"
ON public.loyalty_programs FOR INSERT
WITH CHECK (
  auth.uid() = owner_id
  AND (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant', 'admin')
    OR (
      coalesce(auth.jwt() -> 'user_metadata' ->> 'account_kind', '') <> 'individual'
      AND coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant')
    )
  )
);

DROP POLICY IF EXISTS "Owners can update own loyalty programs" ON public.loyalty_programs;
CREATE POLICY "Owners can update own loyalty programs"
ON public.loyalty_programs FOR UPDATE
USING (
  auth.uid() = owner_id
  AND (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant', 'admin')
    OR (
      coalesce(auth.jwt() -> 'user_metadata' ->> 'account_kind', '') <> 'individual'
      AND coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant')
    )
  )
)
WITH CHECK (
  auth.uid() = owner_id
  AND (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant', 'admin')
    OR (
      coalesce(auth.jwt() -> 'user_metadata' ->> 'account_kind', '') <> 'individual'
      AND coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant')
    )
  )
);

DROP POLICY IF EXISTS "Owners can delete own loyalty programs" ON public.loyalty_programs;
CREATE POLICY "Owners can delete own loyalty programs"
ON public.loyalty_programs FOR DELETE
USING (
  auth.uid() = owner_id
  AND coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('restaurant', 'merchant', 'business', 'loyalty_merchant', 'admin')
);
