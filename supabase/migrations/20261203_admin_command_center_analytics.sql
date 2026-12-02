-- ============================================================================
-- MIGRATION: 20261203_admin_command_center_analytics.sql
-- Purpose:
--   1. Add covering analytics indexes for scans, cards, and order requests
--   2. SQL/RPC aggregation for KUWI Super Admin Command Center charts
--   3. SQL/RPC server-side filtering, sorting, and pagination for cards table
--   4. Strictly revoke client/anon/authenticated RPC execution (service_role only)
-- Privacy & Security:
--   - Zero raw IPs, zero ip_hash, zero actor_key returned from any RPC
-- ============================================================================

-- 1. Ensure expected columns exist idempotently (safe alongside 20261202)
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS deleted_by uuid NULL,
  ADD COLUMN IF NOT EXISTS is_free_profile boolean NOT NULL DEFAULT false;

-- 2. Analytics & pagination covering indexes
CREATE INDEX IF NOT EXISTS idx_scans_scanned_at_source
  ON public.scans (scanned_at DESC, source);

CREATE INDEX IF NOT EXISTS idx_scans_city_scanned_at
  ON public.scans (city, scanned_at DESC)
  WHERE city IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cards_created_at_active
  ON public.cards (created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cards_free_profile_active
  ON public.cards (is_free_profile, created_at DESC)
  WHERE deleted_at IS NULL;

DO $$
BEGIN
  IF to_regclass('public.card_order_requests') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_card_order_requests_created
      ON public.card_order_requests (created_at DESC);
  END IF;
END $$;

-- 3. Super Admin Command Center Analytics RPC (SQL aggregation)
CREATE OR REPLACE FUNCTION public.get_admin_command_center_analytics(
  p_days integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := CASE WHEN p_days IN (7, 30, 90) THEN p_days ELSE 30 END;
  v_now timestamptz := now();
  v_today date := (now() AT TIME ZONE 'UTC')::date;
  v_curr_start timestamptz := (v_today - (v_days - 1))::timestamp AT TIME ZONE 'UTC';
  v_prev_start timestamptz := (v_today - (v_days * 2 - 1))::timestamp AT TIME ZONE 'UTC';
  v_week_start timestamptz := (v_today - 6)::timestamp AT TIME ZONE 'UTC';
  v_prev_week_start timestamptz := (v_today - 13)::timestamp AT TIME ZONE 'UTC';

  v_total_cards bigint := 0;
  v_total_cards_prev bigint := 0;
  v_active_cards bigint := 0;
  v_active_cards_prev bigint := 0;
  v_scans_curr bigint := 0;
  v_scans_prev bigint := 0;
  v_scans_all_time bigint := 0;
  v_new_week bigint := 0;
  v_prev_week bigint := 0;
  v_free_profiles bigint := 0;
  v_free_profiles_prev bigint := 0;
  v_orders_total bigint := 0;
  v_orders_curr bigint := 0;
  v_orders_prev bigint := 0;

  v_spark_total_cards jsonb := '[]'::jsonb;
  v_spark_active_cards jsonb := '[]'::jsonb;
  v_spark_scans jsonb := '[]'::jsonb;
  v_spark_new_week jsonb := '[]'::jsonb;
  v_spark_free jsonb := '[]'::jsonb;
  v_spark_orders jsonb := '[]'::jsonb;

  v_timeseries jsonb := '[]'::jsonb;
  v_status_breakdown jsonb := '{}'::jsonb;
  v_product_breakdown jsonb := '[]'::jsonb;
  v_top_cards jsonb := '[]'::jsonb;
  v_by_batch jsonb := '[]'::jsonb;
  v_top_cities jsonb := '[]'::jsonb;
  v_activity_feed jsonb := '[]'::jsonb;

  v_has_orders boolean := to_regclass('public.card_order_requests') IS NOT NULL;
  v_has_audit boolean := to_regclass('public.admin_audit_logs') IS NOT NULL;
  v_has_loyalty boolean := to_regclass('public.loyalty_programs') IS NOT NULL;
BEGIN
  -- Core card stock KPIs
  SELECT
    COUNT(*) FILTER (WHERE deleted_at IS NULL),
    COUNT(*) FILTER (WHERE deleted_at IS NULL AND created_at < v_curr_start),
    COUNT(*) FILTER (WHERE deleted_at IS NULL AND status = 'active'),
    COUNT(*) FILTER (WHERE deleted_at IS NULL AND status = 'active' AND created_at < v_curr_start),
    COUNT(*) FILTER (WHERE deleted_at IS NULL AND created_at >= v_week_start),
    COUNT(*) FILTER (WHERE deleted_at IS NULL AND created_at >= v_prev_week_start AND created_at < v_week_start),
    COUNT(*) FILTER (WHERE deleted_at IS NULL AND is_free_profile = true),
    COUNT(*) FILTER (WHERE deleted_at IS NULL AND is_free_profile = true AND created_at < v_curr_start)
  INTO
    v_total_cards,
    v_total_cards_prev,
    v_active_cards,
    v_active_cards_prev,
    v_new_week,
    v_prev_week,
    v_free_profiles,
    v_free_profiles_prev
  FROM public.cards;

  -- Scans KPIs (non-deleted cards only)
  SELECT
    COUNT(*) FILTER (WHERE s.scanned_at >= v_curr_start),
    COUNT(*) FILTER (WHERE s.scanned_at >= v_prev_start AND s.scanned_at < v_curr_start),
    COUNT(*)
  INTO v_scans_curr, v_scans_prev, v_scans_all_time
  FROM public.scans s
  JOIN public.cards c ON c.id = s.card_id
  WHERE c.deleted_at IS NULL;

  -- Orders KPI (if table exists)
  IF v_has_orders THEN
    SELECT
      COUNT(*),
      COUNT(*) FILTER (WHERE created_at >= v_curr_start),
      COUNT(*) FILTER (WHERE created_at >= v_prev_start AND created_at < v_curr_start)
    INTO v_orders_total, v_orders_curr, v_orders_prev
    FROM public.card_order_requests;

    SELECT COALESCE(jsonb_agg(cnt ORDER BY d), '[]'::jsonb)
    INTO v_spark_orders
    FROM (
      SELECT
        gs.d::date AS d,
        COUNT(o.id)::bigint AS cnt
      FROM generate_series(v_today - 6, v_today, interval '1 day') AS gs(d)
      LEFT JOIN public.card_order_requests o
        ON (o.created_at AT TIME ZONE 'UTC')::date = gs.d::date
      GROUP BY gs.d::date
    ) q;
  ELSE
    v_spark_orders := '[0,0,0,0,0,0,0]'::jsonb;
  END IF;

  -- 7-point stock & flow sparklines
  SELECT
    COALESCE(jsonb_agg(tot_cnt ORDER BY d), '[]'::jsonb),
    COALESCE(jsonb_agg(act_cnt ORDER BY d), '[]'::jsonb),
    COALESCE(jsonb_agg(new_cnt ORDER BY d), '[]'::jsonb),
    COALESCE(jsonb_agg(free_cnt ORDER BY d), '[]'::jsonb)
  INTO
    v_spark_total_cards,
    v_spark_active_cards,
    v_spark_new_week,
    v_spark_free
  FROM (
    SELECT
      gs.d::date AS d,
      (SELECT COUNT(*) FROM public.cards c WHERE c.deleted_at IS NULL AND (c.created_at AT TIME ZONE 'UTC')::date <= gs.d::date)::bigint AS tot_cnt,
      (SELECT COUNT(*) FROM public.cards c WHERE c.deleted_at IS NULL AND c.status = 'active' AND (c.created_at AT TIME ZONE 'UTC')::date <= gs.d::date)::bigint AS act_cnt,
      (SELECT COUNT(*) FROM public.cards c WHERE c.deleted_at IS NULL AND (c.created_at AT TIME ZONE 'UTC')::date = gs.d::date)::bigint AS new_cnt,
      (SELECT COUNT(*) FROM public.cards c WHERE c.deleted_at IS NULL AND c.is_free_profile = true AND (c.created_at AT TIME ZONE 'UTC')::date <= gs.d::date)::bigint AS free_cnt
    FROM generate_series(v_today - 6, v_today, interval '1 day') AS gs(d)
  ) s7;

  SELECT COALESCE(jsonb_agg(cnt ORDER BY d), '[]'::jsonb)
  INTO v_spark_scans
  FROM (
    SELECT
      gs.d::date AS d,
      COUNT(s.id)::bigint AS cnt
    FROM generate_series(v_today - 6, v_today, interval '1 day') AS gs(d)
    LEFT JOIN public.scans s
      ON (s.scanned_at AT TIME ZONE 'UTC')::date = gs.d::date
    GROUP BY gs.d::date
  ) sc7;

  -- Scans timeseries for requested range (NFC vs QR vs other)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', to_char(d, 'YYYY-MM-DD'),
        'total', total_cnt,
        'nfc', nfc_cnt,
        'qr', qr_cnt,
        'other', other_cnt
      )
      ORDER BY d
    ),
    '[]'::jsonb
  )
  INTO v_timeseries
  FROM (
    SELECT
      gs.d::date AS d,
      COUNT(s.id)::bigint AS total_cnt,
      COUNT(s.id) FILTER (WHERE COALESCE(s.source, 'direct') = 'nfc')::bigint AS nfc_cnt,
      COUNT(s.id) FILTER (WHERE COALESCE(s.source, 'direct') = 'qr')::bigint AS qr_cnt,
      COUNT(s.id) FILTER (WHERE COALESCE(s.source, 'direct') NOT IN ('nfc', 'qr'))::bigint AS other_cnt
    FROM generate_series((v_today - (v_days - 1))::timestamp, v_today::timestamp, interval '1 day') AS gs(d)
    LEFT JOIN public.scans s
      ON (s.scanned_at AT TIME ZONE 'UTC')::date = gs.d::date
      AND EXISTS (SELECT 1 FROM public.cards c WHERE c.id = s.card_id AND c.deleted_at IS NULL)
    GROUP BY gs.d::date
  ) ts;

  -- Status breakdown
  SELECT jsonb_build_object(
    'assigned', COUNT(*) FILTER (WHERE deleted_at IS NULL AND status = 'active'),
    'unassigned', COUNT(*) FILTER (WHERE deleted_at IS NULL AND status = 'unclaimed'),
    'lost', COUNT(*) FILTER (WHERE deleted_at IS NULL AND status = 'lost'),
    'suspended', COUNT(*) FILTER (WHERE deleted_at IS NULL AND status = 'suspended'),
    'deleted', COUNT(*) FILTER (WHERE deleted_at IS NOT NULL),
    'total_all', COUNT(*)
  )
  INTO v_status_breakdown
  FROM public.cards;

  -- Product breakdown (non-deleted cards)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object('product', p.product, 'count', COALESCE(cnt, 0))
    ),
    '[]'::jsonb
  )
  INTO v_product_breakdown
  FROM (VALUES ('business'), ('review'), ('loyalty')) AS p(product)
  LEFT JOIN (
    SELECT product, COUNT(*)::bigint AS cnt
    FROM public.cards
    WHERE deleted_at IS NULL
    GROUP BY product
  ) pc ON pc.product = p.product;

  -- Top 10 shops / cards by taps in selected period (with all-time tiebreaker)
  IF v_has_loyalty THEN
    SELECT COALESCE(jsonb_agg(row_to_json(tc)::jsonb), '[]'::jsonb)
    INTO v_top_cards
    FROM (
      SELECT
        c.id AS card_id,
        c.code,
        COALESCE(NULLIF(TRIM(bc.full_name), ''), NULLIF(TRIM(lp.business_name), ''), c.code) AS label,
        c.product,
        c.batch_name,
        c.status,
        COUNT(s.id) FILTER (WHERE s.scanned_at >= v_curr_start)::bigint AS scans,
        COUNT(s.id)::bigint AS all_time_scans
      FROM public.cards c
      LEFT JOIN public.business_cards bc ON bc.card_id = c.id
      LEFT JOIN public.loyalty_programs lp ON c.target_url = ('/l/' || lp.slug)
      LEFT JOIN public.scans s ON s.card_id = c.id
      WHERE c.deleted_at IS NULL
      GROUP BY c.id, c.code, bc.full_name, lp.business_name, c.product, c.batch_name, c.status
      HAVING COUNT(s.id) > 0
      ORDER BY COUNT(s.id) FILTER (WHERE s.scanned_at >= v_curr_start) DESC, COUNT(s.id) DESC, c.created_at DESC
      LIMIT 10
    ) tc;
  ELSE
    SELECT COALESCE(jsonb_agg(row_to_json(tc)::jsonb), '[]'::jsonb)
    INTO v_top_cards
    FROM (
      SELECT
        c.id AS card_id,
        c.code,
        COALESCE(NULLIF(TRIM(bc.full_name), ''), c.code) AS label,
        c.product,
        c.batch_name,
        c.status,
        COUNT(s.id) FILTER (WHERE s.scanned_at >= v_curr_start)::bigint AS scans,
        COUNT(s.id)::bigint AS all_time_scans
      FROM public.cards c
      LEFT JOIN public.business_cards bc ON bc.card_id = c.id
      LEFT JOIN public.scans s ON s.card_id = c.id
      WHERE c.deleted_at IS NULL
      GROUP BY c.id, c.code, bc.full_name, c.product, c.batch_name, c.status
      HAVING COUNT(s.id) > 0
      ORDER BY COUNT(s.id) FILTER (WHERE s.scanned_at >= v_curr_start) DESC, COUNT(s.id) DESC, c.created_at DESC
      LIMIT 10
    ) tc;
  END IF;

  -- Top 10 batches (non-deleted cards)
  SELECT COALESCE(jsonb_agg(row_to_json(bb)::jsonb), '[]'::jsonb)
  INTO v_by_batch
  FROM (
    SELECT
      COALESCE(NULLIF(TRIM(batch_name), ''), 'بدون دفعة') AS batch_name,
      COUNT(*)::bigint AS count,
      COUNT(*) FILTER (WHERE status = 'active')::bigint AS active_count
    FROM public.cards
    WHERE deleted_at IS NULL
    GROUP BY COALESCE(NULLIF(TRIM(batch_name), ''), 'بدون دفعة')
    ORDER BY COUNT(*) DESC, batch_name ASC
    LIMIT 10
  ) bb;

  -- Top cities (raw city/country aggregates ONLY — ZERO raw IPs)
  SELECT COALESCE(jsonb_agg(row_to_json(ct)::jsonb), '[]'::jsonb)
  INTO v_top_cities
  FROM (
    SELECT
      COALESCE(NULLIF(TRIM(s.city), ''), 'غير محدد') AS city,
      COALESCE(NULLIF(TRIM(s.country), ''), '') AS country,
      COUNT(*)::bigint AS count
    FROM public.scans s
    JOIN public.cards c ON c.id = s.card_id
    WHERE c.deleted_at IS NULL
      AND s.scanned_at >= v_curr_start
    GROUP BY COALESCE(NULLIF(TRIM(s.city), ''), 'غير محدد'), COALESCE(NULLIF(TRIM(s.country), ''), '')
    ORDER BY COUNT(*) DESC
    LIMIT 20
  ) ct;

  -- Unified 15-item Activity Feed (scans + new cards + audit logs; NO raw IPs or emails)
  IF v_has_audit THEN
    SELECT COALESCE(jsonb_agg(row_to_json(af)::jsonb), '[]'::jsonb)
    INTO v_activity_feed
    FROM (
      (
        SELECT
          'scan-' || s.id::text AS id,
          'scan'::text AS kind,
          c.code AS card_code,
          COALESCE(NULLIF(TRIM(bc.full_name), ''), c.code) AS label,
          COALESCE(s.source, 'direct') AS source,
          NULLIF(TRIM(s.city), '') AS city,
          NULL::text AS batch_name,
          NULL::text AS reason,
          1::integer AS count,
          s.scanned_at AS occurred_at
        FROM public.scans s
        JOIN public.cards c ON c.id = s.card_id
        LEFT JOIN public.business_cards bc ON bc.card_id = c.id
        WHERE c.deleted_at IS NULL
        ORDER BY s.scanned_at DESC
        LIMIT 8
      )
      UNION ALL
      (
        SELECT
          'card-' || c.id::text AS id,
          'card_created'::text AS kind,
          c.code AS card_code,
          COALESCE(NULLIF(TRIM(bc.full_name), ''), c.code) AS label,
          c.product AS source,
          NULL::text AS city,
          c.batch_name AS batch_name,
          NULL::text AS reason,
          1::integer AS count,
          c.created_at AS occurred_at
        FROM public.cards c
        LEFT JOIN public.business_cards bc ON bc.card_id = c.id
        WHERE c.deleted_at IS NULL
        ORDER BY c.created_at DESC
        LIMIT 6
      )
      UNION ALL
      (
        SELECT
          'audit-' || a.id::text AS id,
          a.action AS kind,
          COALESCE(a.metadata->'codes'->>0, '') AS card_code,
          COALESCE(a.metadata->'codes'->>0, a.target_type) AS label,
          a.target_type AS source,
          NULL::text AS city,
          NULL::text AS batch_name,
          NULLIF(TRIM(a.metadata->>'reason'), '') AS reason,
          COALESCE(array_length(a.target_ids, 1), 1) AS count,
          a.created_at AS occurred_at
        FROM public.admin_audit_logs a
        ORDER BY a.created_at DESC
        LIMIT 8
      )
      ORDER BY occurred_at DESC
      LIMIT 15
    ) af;
  ELSE
    SELECT COALESCE(jsonb_agg(row_to_json(af)::jsonb), '[]'::jsonb)
    INTO v_activity_feed
    FROM (
      (
        SELECT
          'scan-' || s.id::text AS id,
          'scan'::text AS kind,
          c.code AS card_code,
          COALESCE(NULLIF(TRIM(bc.full_name), ''), c.code) AS label,
          COALESCE(s.source, 'direct') AS source,
          NULLIF(TRIM(s.city), '') AS city,
          NULL::text AS batch_name,
          NULL::text AS reason,
          1::integer AS count,
          s.scanned_at AS occurred_at
        FROM public.scans s
        JOIN public.cards c ON c.id = s.card_id
        LEFT JOIN public.business_cards bc ON bc.card_id = c.id
        WHERE c.deleted_at IS NULL
        ORDER BY s.scanned_at DESC
        LIMIT 10
      )
      UNION ALL
      (
        SELECT
          'card-' || c.id::text AS id,
          'card_created'::text AS kind,
          c.code AS card_code,
          COALESCE(NULLIF(TRIM(bc.full_name), ''), c.code) AS label,
          c.product AS source,
          NULL::text AS city,
          c.batch_name AS batch_name,
          NULL::text AS reason,
          1::integer AS count,
          c.created_at AS occurred_at
        FROM public.cards c
        LEFT JOIN public.business_cards bc ON bc.card_id = c.id
        WHERE c.deleted_at IS NULL
        ORDER BY c.created_at DESC
        LIMIT 8
      )
      ORDER BY occurred_at DESC
      LIMIT 15
    ) af;
  END IF;

  RETURN jsonb_build_object(
    'range_days', v_days,
    'generated_at', v_now,
    'kpis', jsonb_build_object(
      'total_cards', jsonb_build_object(
        'current', v_total_cards,
        'previous', v_total_cards_prev,
        'sparkline', v_spark_total_cards
      ),
      'active_cards', jsonb_build_object(
        'current', v_active_cards,
        'previous', v_active_cards_prev,
        'sparkline', v_spark_active_cards
      ),
      'scans', jsonb_build_object(
        'current', v_scans_curr,
        'previous', v_scans_prev,
        'all_time', v_scans_all_time,
        'sparkline', v_spark_scans
      ),
      'new_cards_week', jsonb_build_object(
        'current', v_new_week,
        'previous', v_prev_week,
        'sparkline', v_spark_new_week
      ),
      'free_profiles', jsonb_build_object(
        'current', v_free_profiles,
        'previous', v_free_profiles_prev,
        'sparkline', v_spark_free
      ),
      'orders', jsonb_build_object(
        'current', v_orders_total,
        'previous', GREATEST(v_orders_total - v_orders_curr, 0),
        'period_current', v_orders_curr,
        'period_previous', v_orders_prev,
        'sparkline', v_spark_orders
      )
    ),
    'timeseries', v_timeseries,
    'status_breakdown', v_status_breakdown,
    'product_breakdown', v_product_breakdown,
    'top_cards', v_top_cards,
    'by_batch', v_by_batch,
    'top_cities', v_top_cities,
    'activity_feed', v_activity_feed
  );
END;
$$;

-- 4. Server-Paginated Admin Cards Page RPC (never ships full cards table to browser)
CREATE OR REPLACE FUNCTION public.get_admin_cards_page(
  p_view text DEFAULT 'active',
  p_q text DEFAULT '',
  p_status text DEFAULT 'ALL',
  p_product text DEFAULT 'ALL',
  p_batch text DEFAULT 'ALL',
  p_free_only boolean DEFAULT false,
  p_sort text DEFAULT 'created_at',
  p_dir text DEFAULT 'desc',
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 25
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_view text := CASE WHEN p_view = 'trash' THEN 'trash' ELSE 'active' END;
  v_q text := LOWER(TRIM(COALESCE(p_q, '')));
  v_status text := COALESCE(NULLIF(TRIM(p_status), ''), 'ALL');
  v_product text := COALESCE(NULLIF(TRIM(p_product), ''), 'ALL');
  v_batch text := COALESCE(NULLIF(TRIM(p_batch), ''), 'ALL');
  v_sort text := COALESCE(NULLIF(TRIM(p_sort), ''), 'created_at');
  v_dir text := CASE WHEN p_dir = 'asc' THEN 'asc' ELSE 'desc' END;
  v_page integer := GREATEST(COALESCE(p_page, 1), 1);
  v_page_size integer := CASE WHEN p_page_size IN (25, 50, 100) THEN p_page_size ELSE 25 END;
  v_offset integer := 0;

  v_total_count bigint := 0;
  v_active_total bigint := 0;
  v_trashed_total bigint := 0;
  v_items jsonb := '[]'::jsonb;
  v_batches jsonb := '[]'::jsonb;
BEGIN
  SELECT
    COUNT(*) FILTER (WHERE deleted_at IS NULL),
    COUNT(*) FILTER (WHERE deleted_at IS NOT NULL)
  INTO v_active_total, v_trashed_total
  FROM public.cards;

  SELECT COALESCE(jsonb_agg(b ORDER BY b), '[]'::jsonb)
  INTO v_batches
  FROM (
    SELECT DISTINCT TRIM(batch_name) AS b
    FROM public.cards
    WHERE deleted_at IS NULL AND NULLIF(TRIM(batch_name), '') IS NOT NULL
  ) bt;

  WITH filtered AS (
    SELECT
      c.id,
      c.code,
      c.owner_id,
      c.product,
      c.status,
      c.target_url,
      c.batch_name,
      c.is_free_profile,
      c.deleted_at,
      c.deleted_by,
      c.created_at,
      to_jsonb(bc.*) AS bc_json,
      COALESCE(bc.full_name, c.target_url, c.code, '') AS owner_sort_label,
      (SELECT COUNT(*)::bigint FROM public.scans s WHERE s.card_id = c.id) AS scan_count,
      CASE
        WHEN bc.id IS NOT NULL THEN (SELECT COUNT(*)::bigint FROM public.card_leads l WHERE l.business_card_id = bc.id)
        ELSE 0::bigint
      END AS leads_count
    FROM public.cards c
    LEFT JOIN public.business_cards bc ON bc.card_id = c.id
    WHERE
      ((v_view = 'active' AND c.deleted_at IS NULL) OR (v_view = 'trash' AND c.deleted_at IS NOT NULL))
      AND (v_status = 'ALL' OR c.status = v_status)
      AND (v_product = 'ALL' OR c.product = v_product)
      AND (
        v_batch = 'ALL'
        OR (v_batch = 'بدون دفعة' AND NULLIF(TRIM(c.batch_name), '') IS NULL)
        OR c.batch_name = v_batch
      )
      AND (NOT COALESCE(p_free_only, false) OR c.is_free_profile = true)
      AND (
        v_q = ''
        OR LOWER(c.code) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(c.batch_name, '')) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(c.target_url, '')) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(bc.full_name, '')) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(bc.slug, '')) LIKE ('%' || v_q || '%')
      )
  )
  SELECT COUNT(*) INTO v_total_count FROM filtered;

  v_offset := GREATEST((LEAST(v_page, GREATEST(CEIL(v_total_count::numeric / v_page_size)::integer, 1)) - 1) * v_page_size, 0);

  WITH filtered AS (
    SELECT
      c.id,
      c.code,
      c.owner_id,
      c.product,
      c.status,
      c.target_url,
      c.batch_name,
      c.is_free_profile,
      c.deleted_at,
      c.deleted_by,
      c.created_at,
      to_jsonb(bc.*) AS bc_json,
      COALESCE(bc.full_name, c.target_url, c.code, '') AS owner_sort_label,
      (SELECT COUNT(*)::bigint FROM public.scans s WHERE s.card_id = c.id) AS scan_count,
      CASE
        WHEN bc.id IS NOT NULL THEN (SELECT COUNT(*)::bigint FROM public.card_leads l WHERE l.business_card_id = bc.id)
        ELSE 0::bigint
      END AS leads_count
    FROM public.cards c
    LEFT JOIN public.business_cards bc ON bc.card_id = c.id
    WHERE
      ((v_view = 'active' AND c.deleted_at IS NULL) OR (v_view = 'trash' AND c.deleted_at IS NOT NULL))
      AND (v_status = 'ALL' OR c.status = v_status)
      AND (v_product = 'ALL' OR c.product = v_product)
      AND (
        v_batch = 'ALL'
        OR (v_batch = 'بدون دفعة' AND NULLIF(TRIM(c.batch_name), '') IS NULL)
        OR c.batch_name = v_batch
      )
      AND (NOT COALESCE(p_free_only, false) OR c.is_free_profile = true)
      AND (
        v_q = ''
        OR LOWER(c.code) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(c.batch_name, '')) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(c.target_url, '')) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(bc.full_name, '')) LIKE ('%' || v_q || '%')
        OR LOWER(COALESCE(bc.slug, '')) LIKE ('%' || v_q || '%')
      )
  ),
  ranked AS (
    SELECT
      f.*,
      ROW_NUMBER() OVER (
        ORDER BY
          CASE WHEN v_dir = 'asc' AND v_sort = 'code' THEN LOWER(f.code) END ASC NULLS LAST,
          CASE WHEN v_dir = 'desc' AND v_sort = 'code' THEN LOWER(f.code) END DESC NULLS LAST,
          CASE WHEN v_dir = 'asc' AND v_sort = 'product' THEN f.product END ASC NULLS LAST,
          CASE WHEN v_dir = 'desc' AND v_sort = 'product' THEN f.product END DESC NULLS LAST,
          CASE WHEN v_dir = 'asc' AND v_sort = 'owner' THEN LOWER(f.owner_sort_label) END ASC NULLS LAST,
          CASE WHEN v_dir = 'desc' AND v_sort = 'owner' THEN LOWER(f.owner_sort_label) END DESC NULLS LAST,
          CASE WHEN v_dir = 'asc' AND v_sort = 'scans' THEN f.scan_count END ASC NULLS LAST,
          CASE WHEN v_dir = 'desc' AND v_sort = 'scans' THEN f.scan_count END DESC NULLS LAST,
          CASE WHEN v_dir = 'asc' AND v_sort = 'batch_name' THEN LOWER(COALESCE(f.batch_name, '')) END ASC NULLS LAST,
          CASE WHEN v_dir = 'desc' AND v_sort = 'batch_name' THEN LOWER(COALESCE(f.batch_name, '')) END DESC NULLS LAST,
          CASE WHEN v_dir = 'asc' AND v_sort = 'status' THEN
            CASE f.status
              WHEN 'active' THEN 1
              WHEN 'unclaimed' THEN 2
              WHEN 'lost' THEN 3
              WHEN 'suspended' THEN 4
              ELSE 99
            END
          END ASC NULLS LAST,
          CASE WHEN v_dir = 'desc' AND v_sort = 'status' THEN
            CASE f.status
              WHEN 'active' THEN 1
              WHEN 'unclaimed' THEN 2
              WHEN 'lost' THEN 3
              WHEN 'suspended' THEN 4
              ELSE 99
            END
          END DESC NULLS LAST,
          CASE WHEN v_dir = 'asc' AND v_sort = 'deleted_at' THEN f.deleted_at END ASC NULLS LAST,
          CASE WHEN v_dir = 'desc' AND v_sort = 'deleted_at' THEN f.deleted_at END DESC NULLS LAST,
          CASE WHEN v_dir = 'asc' AND v_sort = 'created_at' THEN f.created_at END ASC NULLS LAST,
          f.created_at DESC NULLS LAST,
          f.id ASC
      ) AS rn
    FROM filtered f
  ),
  sorted AS (
    SELECT *
    FROM ranked
    ORDER BY rn
    LIMIT v_page_size OFFSET v_offset
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'code', code,
        'owner_id', owner_id,
        'product', product,
        'status', status,
        'target_url', target_url,
        'batch_name', batch_name,
        'is_free_profile', is_free_profile,
        'deleted_at', deleted_at,
        'deleted_by', deleted_by,
        'created_at', created_at,
        'business_card', bc_json,
        'scan_count', scan_count,
        'leads_count', leads_count
      )
      ORDER BY rn
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM sorted;

  RETURN jsonb_build_object(
    'items', v_items,
    'total_count', v_total_count,
    'active_total_count', v_active_total,
    'trashed_total_count', v_trashed_total,
    'batches', v_batches
  );
END;
$$;

-- 5. Strict privilege lockdown: Super Admin server (service_role) ONLY
REVOKE ALL ON FUNCTION public.get_admin_command_center_analytics(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_command_center_analytics(integer) TO service_role, postgres;

REVOKE ALL ON FUNCTION public.get_admin_cards_page(text, text, text, text, text, boolean, text, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_cards_page(text, text, text, text, text, boolean, text, text, integer, integer) TO service_role, postgres;
