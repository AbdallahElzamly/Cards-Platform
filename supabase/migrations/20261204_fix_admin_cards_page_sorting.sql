-- ============================================================================
-- MIGRATION: 20261204_fix_admin_cards_page_sorting.sql
-- Purpose:
--   Fix public.get_admin_cards_page RPC sorting so ROW_NUMBER() orders inside
--   the window specification instead of capturing unsorted row order before ORDER BY.
-- ============================================================================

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

REVOKE ALL ON FUNCTION public.get_admin_cards_page(text, text, text, text, text, boolean, text, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_cards_page(text, text, text, text, text, boolean, text, text, integer, integer) TO service_role, postgres;
