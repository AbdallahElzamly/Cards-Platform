# KUWI v2 — Complete Database & Environment Setup Guide

This guide walks you through setting up Supabase PostgreSQL, Auth, RLS permissions, and Cloudflare Workers / local environment variables from scratch so every KUWI v2 feature runs smoothly.

---

## Step 1: Create Supabase Project & Collect Keys
1. Create a project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable / Anon Key** → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (and `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - **Service Role Key (Secret)** → `SUPABASE_SERVICE_ROLE_KEY` (never expose in `NEXT_PUBLIC_*` or commit to Git)

---

## Step 2: Run Database Migrations in Exact Order
Open **Supabase Dashboard → SQL Editor → New Query** and execute the migration files in `supabase/migrations/` in **this exact chronological order**:

> ⚠️ **Important**: Run `20261127_smart_cards_platform.sql` **before** `20261127_cards_lost_mode.sql` and `20261127_companies_workspace.sql` (because they alter `public.cards`).

1. `20261125_loyalty_mvp.sql` *(base loyalty tables — kept intact)*
2. `20261127_smart_cards_platform.sql` *(core `cards`, `business_cards`, `card_leads`, `scans`)*
3. `20261127_add_phone_raw_for_merchant.sql` *(merchant loyalty helper)*
4. `20261127_cards_lost_mode.sql` *(adds `'lost'` status + `scans.city`, `scans.country`)*
5. `20261127_companies_workspace.sql` *(adds `companies` table)*
6. `20261128_security_rls_and_rate_limits.sql` *(creates `rate_limit_events` + hardens RLS)*
7. `20261129_kuwi_analytics_privacy_loyalty.sql` *(adds `scans.source` & analytics columns)*
8. `20261130_loyalty_role_rls.sql` *(loyalty role policies)*
9. `20261201_free_digital_profiles_and_orders.sql` *(free profiles + `card_order_requests`)*
10. `20261202_phase1_analytics_and_profiles.sql` *(adds `card_events` + scan indexes)*
11. `20261203_phase2_designs_reviews_automation.sql` *(`review_count_snapshots`, `review_reply_drafts`, email templates)*
12. `20261204_phase3_teams_crm_api_achievements.sql` *(`team_members`, `team_templates`, `user_webhooks`, `api_keys`, `user_achievements`, `blog_posts`)*
13. `20261205_phase4_multi_reviews_ai_blog_notes.sql` *(`meeting_notes` + blog indexes)*
14. `20261206_kuwi_v2_phase_a.sql` *(KUWI v2 Phase A: `card_activation_codes`, `card_target_changes`, `card_fault_reports`, `scans.region`, `cards.target_locked`, strict `REVOKE UPDATE ON public.cards`)*
15. `20261207_kuwi_v2_phase_b.sql` *(KUWI v2 Phase B: `card_review_baselines`, `card_place_reviews_cache`)*
16. `20261208_kuwi_v2_phase_c.sql` *(KUWI v2 Phase C: `challenge_enrollments`, `course_lesson_progress`, `challenge_daily_logs`, `challenge_weekly_photo_logs`, `challenge_return_videos`)*
17. `20261209_kuwi_v2_phase_d_mega_matrix.sql` *(KUWI v2 Phase D: `permission_templates`, `permission_template_assignments`, `permission_overrides` + 8 seeded role/package templates including `trader_reseller` & `sales_rep_under_company`)*
17. `20261209_kuwi_v2_phase_d_mega_matrix.sql` *(KUWI v2 Phase D Mega Matrix: `permission_templates`, `permission_template_assignments`, `permission_overrides` + strict `REVOKE ALL` client RLS + 8 seeded role/product templates)*

### Alternative (Supabase CLI)
```bash
npx supabase link --project-ref <YOUR_PROJECT_REF>
npx supabase db push
```

---

## Step 3: Apply Role & Schema Grants (`FIX_SUPABASE_PERMISSIONS.sql`)

File path in repo: `supabase/FIX_SUPABASE_PERMISSIONS.sql`

### خطوات سريعة في 3 دقائق (انسخ وشغّل):
1. افتح لوحة **Supabase Dashboard** → من القائمة الجانبية اختر **SQL Editor** → اضغط **New query**.
2. انسخ كود الـ SQL بالكامل من المربع بالأسفل (أو افتح ملف `supabase/FIX_SUPABASE_PERMISSIONS.sql`) والصقه داخل المحرر.
3. اضغط **Run** مرة واحدة فقط — هيصلّح صلاحيات `service_role` و`authenticated` و`postgres` وينظف أي توكنات فارغة في `auth.users`.

```sql
-- ============================================================================
-- FIX_SUPABASE_PERMISSIONS.sql
-- شغّل هذا الملف مرة واحدة داخل Supabase Dashboard -> SQL Editor -> Run
-- يحل مشكلة (42501: permission denied for table loyalty_programs) وصلاحيات الأدوار
-- ============================================================================

-- 1. منح صلاحية استخدام الـ Schema للأدوار الأساسية في Supabase
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

-- 2. منح الصلاحيات الكاملة لدور السيرفر (service_role) على جميع الجداول والـ Sequences والدوال
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO postgres, service_role;

-- 3. منح صلاحيات التاجر المسجل (authenticated) خاضعة لسياسات RLS المفعلة
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_programs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_visits TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_vouchers TO authenticated;

-- 4. تثبيت الصلاحيات الافتراضية لأي جداول مستقبلية في public
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, service_role;

-- 5. معالجة حقول النصوص الفارغة (NULL) في auth.users إن وجدت (تمنع خطأ Database error finding users)
DO $$
BEGIN
  UPDATE auth.users
  SET
    confirmation_token = COALESCE(confirmation_token, ''),
    recovery_token = COALESCE(recovery_token, ''),
    email_change_token_new = COALESCE(email_change_token_new, ''),
    email_change = COALESCE(email_change, '')
  WHERE
    confirmation_token IS NULL
    OR recovery_token IS NULL
    OR email_change_token_new IS NULL
    OR email_change IS NULL;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'Skipping auth.users cleanup (insufficient privilege, safe to ignore if no manual users were inserted).';
END $$;
```

---

## Step 4: Configure Supabase Authentication (Email Confirmation OFF)
1. Go to **Supabase Dashboard → Authentication → Providers → Email**.
2. Set **Confirm email = OFF** *(per KUWI v2 security spec: secret single-use activation code or Super-Admin email assignment serves as proof of card ownership)*.
3. Go to **Authentication → URL Configuration**:
   - **Site URL**: `https://<your-domain-or-workers-url>` (or `http://localhost:3010` for local dev)
   - **Redirect URLs**: add `https://<your-domain>/auth/callback` and `https://<your-domain>/**`.

---

## Step 5: Configure Environment Variables & Secrets
Never commit `.env.local` or secrets to Git.

### Local Development (`.env.local`)
```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<anon-or-publishable-key>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>
NEXT_PUBLIC_APP_URL=http://localhost:3010

# Server-only secrets
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
ADMIN_EMAILS=founder@example.com
SUPER_ADMIN_EMAILS=founder@example.com
ACTIVATION_CODE_PEPPER=<random-32-byte-hex>
LOYALTY_PEPPER=<random-32-byte-hex>

# Optional: Read-only Google Places API v1 (Phase B)
GOOGLE_PLACES_API_KEY=<google-places-api-key>
GOOGLE_PLACES_DAILY_QUOTA=200
```

### Cloudflare Workers (Production Secrets)
In **Cloudflare Dashboard → Workers & Pages → `cards-platform` → Settings → Variables and Secrets** (or via `npx wrangler secret put`):
- Plaintext variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`
- Encrypted Secrets: `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS`, `SUPER_ADMIN_EMAILS`, `ACTIVATION_CODE_PEPPER`, `LOYALTY_PEPPER`, `GOOGLE_PLACES_API_KEY`

---

## Step 6: Verification Checklist & Troubleshooting
1. **Health endpoint**: `GET /api/health` → must return `{"status":"ok"}` (`200`).
   - If `503 misconfigured` → check `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   - If `503 db_grants_needed` → run `supabase/FIX_SUPABASE_PERMISSIONS.sql`.
2. **Admin Center (`/admin`)**: Sign in with an email listed in `ADMIN_EMAILS` / `SUPER_ADMIN_EMAILS` (`lib/admin-auth.ts`). Verify zero red `loadErrors` banner at top.
3. **Client Dashboard (`/dashboard`)**: Sign in as a merchant and confirm cards, geo stats, reviews, and **تحدي 21 يوم** render cleanly.
4. **End-to-End Smoke Test**:
   - Generate a `review` batch in `/admin` → export CSV with `KW-XXXX-XXXX` secret codes.
   - Visit `/q/<CODE>` → lands on `/activate/<CODE>` → enter secret code + `maps.app.goo.gl` link → preview Place Name → confirm → re-scan `/q/<CODE>` redirects directly to Google review URL.
