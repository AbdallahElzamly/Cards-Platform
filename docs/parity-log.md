# KUWI Phase 0 — Competitor Parity Governance & Decision Log

**Phase:** Phase 0 (Software Only — Free Digital Profile + Card-Order Conversion Tracking + Admin Funnel Counters)  
**Branch:** `feature/competitor-parity` (PR-only against `main`; zero direct commits to `main`; zero deploys)  
**Brand Tokens:** Canvas `#0B0B0F`, Glass `#13131A`, Electric Violet `#7C3AED`, Electric Lime `#C8FF2E`, Font `Thamanyah Sans`  
**Language & Direction:** Egyptian Colloquial Arabic (`العامية المصرية`), RTL-first (`dir="rtl"`, with `dir="ltr"` on phone, email, password, and URL inputs)

---

## 1. Governance Structure: 5 Committees × 11 Experts (55 Experts Total)

### Committee Alpha — Product Strategy, Freemium PLG Growth & Egyptian Market Fit (11 Experts)
1. **Product Lead** — Owns Phase 0 scope: free digital profile signup, KUWI badge, `"اطلب كارتك"` conversion funnel, and admin counters.
2. **PLG Growth Architect** — Optimizes time-to-value so a visitor gets a live shareable `/c/[slug]` URL in under 60 seconds without hardware first.
3. **Egyptian Arabic VoC Copywriter** — Ensures all copy uses natural Egyptian colloquial Arabic (`العامية المصرية`) without stiff translationese.
4. **CRO Specialist** — Applies `apple-hig-cro` 1-screen onboarding and Goal-Gradient clarity while respecting zero-pressure rules.
5. **Individual Persona Strategist** — Aligns `/free` fields (name, job title, phone/WhatsApp, optional social link) with Egyptian freelancers, doctors, engineers, and sales reps.
6. **Attribution & Funnel Analyst** — Separates free digital profiles (`FREE_DIGITAL` + legacy `SELF_INDIVIDUAL`) from paid physical, fleet, review, and loyalty cards.
7. **Onboarding UX Specialist** — Eliminates dead-ends after signup by showing live URL, copy action, `/c/[slug]`, `/dashboard`, and `"اطلب كارتك"` immediately.
8. **Retention Strategist** — Connects free digital profiles cleanly to `/dashboard` so users edit links and later convert to a physical card.
9. **Brand Custodian** — Enforces 70/20/10 `#0B0B0F` / `#7C3AED` / `#C8FF2E` palette and `Thamanyah Sans` across all new surfaces.
10. **Competitive Parity Researcher** — Ensures free digital profile parity without importing prohibited gimmicks (no review gating, no discounts, no physical upsell shop).
11. **Fulfillment Liaison** — Ensures card order requests capture clean requester name, normalized Egyptian mobile, source profile slug, and request code `#XXXXXXXX` for WhatsApp handoff.

### Committee Beta — UI/UX, Apple HIG & RTL Accessibility (11 Experts)
1. **Apple HIG Lead** — Enforces Clarity, Deference, Depth, and single-job screens per `apple-design` principles.
2. **RTL & Arabic Typography Specialist** — Enforces `dir="rtl"` layout, `Thamanyah Sans` weights (`400`/`500`/`700`/`900`), and `dir="ltr"` + `inputMode="numeric"` on phone fields.
3. **Mobile Touch Ergonomics Auditor** — Enforces `>= 44×44px` tap targets (`48–56px` on primary CTAs) and `360px+` zero horizontal overflow.
4. **WCAG AA/AAA Contrast Auditor** — Verifies `#0B0B0F` text on `#C8FF2E` (15.8:1 AAA), `#FFFFFF` / `#C8C8D6` on `#13131A`, and `#9A9AB0` muted labels (>= 5.8:1).
5. **Data Entry & Form Specialist** — Enforces clear labels, live validation, `autoComplete`, and non-prepopulated password fields per `entering-data.md`.
6. **Badge Restraint Designer** — Designs a small, tasteful KUWI badge (`K` chip + `بروفايل مجاني من KUWI`) that never overwhelms the user's identity.
7. **Glassmorphism & Motion Specialist** — Uses `kuwi-glass`, `kuwi-glass-strong`, GPU-only transforms, `prefers-reduced-motion`, and `prefers-reduced-transparency`.
8. **Public Profile Conversion Designer** — Places the free-profile footer bar cleanly at the bottom of `/c/[slug]` without obstructing vCard download or contact actions.
9. **Admin KPI Information Architect** — Elevates the 3 Phase 0 counters (`البروفايلات المجانية المنشأة`, `طلبات الكروت`, `معدل التحويل`) prominently in `/admin`.
10. **Empty & Error State Specialist** — Maps server/database errors and missing-migration states to clear, non-technical Arabic guidance.
11. **Cross-Device QA Designer** — Verifies iPhone SE/15 (360–430px), Android Chrome, and desktop layouts with safe-area padding (`env(safe-area-inset-bottom)`).

### Committee Gamma — Architecture, Next.js 16 & Supabase Engineering (11 Experts)
1. **Next.js 16 App Router Architect** — Structures Server Components (`app/free/page.tsx`, `app/c/[slug]/page.tsx`, `app/admin/page.tsx`) and `'use server'` actions cleanly.
2. **Postgres Schema Designer** — Designs `cards.is_free_profile` and `public.card_order_requests` with proper foreign keys, check constraints, and indexes.
3. **RLS Security Engineer** — Locks `card_order_requests` with `ENABLE ROW LEVEL SECURITY`, `REVOKE ALL` from `anon, authenticated`, and deny-all policy `USING (false)`.
4. **Auth & Session Specialist** — Handles seamless auto-confirmed signup + sign-in inside `createFreeDigitalProfileAction`, plus logged-in user reuse (preventing duplicate free cards).
5. **Deduplication & Attribution Engineer** — Deduplicates `(source_card_id, requester_phone)` within 24 hours (non-cancelled) and computes distinct-card conversion rate.
6. **Graceful Degradation Engineer** — Handles Postgres/PostgREST migration-lag errors (`42703`, `42P01`, `PGRST204`, `PGRST205`) cleanly so builds and pages never crash before SQL migration is applied.
7. **Input Validation Engineer** — Validates names, normalized Egyptian phones, URLs (`validateSafeExternalUrl`), and honeypot fields server-side.
8. **Bundle & Payload Specialist** — Keeps client components lean with zero external chart/animation library bloat.
9. **Data Isolation Engineer** — Ensures free profiles never leak private account metadata and admin order management requires `isSuperAdminEmail`.
10. **TypeScript & Static Analysis Specialist** — Keeps `tsc --noEmit` and ESLint clean across all modified/added source files.
11. **Automated Verification Engineer** — Builds `scripts/verify-phase0-parity.ts` to test normalization, attribution math, edge cases, and compliance rules automatically.

### Committee Delta — Red Team: Adversarial Security, Compliance & Edge-Case Audit (11 Experts)
1. **Abuse & Spam Attacker** — Tests signup flooding and order-modal spam; mitigated via distributed `consumeRateLimit` + honeypot `bCheck`.
2. **Counter-Inflation Attacker** — Attacks raw click tracking and repeat order submissions; mitigated via DB-backed `card_order_requests`, 24h `(source_card_id, phone)` deduplication, and distinct-card numerator capped at `100%`.
3. **IDOR & Privilege Escalation Tester** — Probes `updateCardOrderStatusAction` and `getAdminDashboardData` as non-admin; blocked by `isSuperAdminEmail` server-side gate and `USING (false)` RLS.
4. **Open Redirect & XSS Attacker** — Tests `javascript:` / `data:` / localhost URLs in `/free` optional links; blocked via `validateSafeExternalUrl` and React safe escaping.
5. **Auth Race-Condition Tester** — Tests double-click on `/free` submit and duplicate card creation; mitigated by existing-card check + unique constraint + cleanup rollback if `business_cards` insert fails.
6. **Google & Brand Rules Compliance Auditor** — Audits every Phase 0 route/component for zero Google logo (`GoogleIcon`), zero 5-star imagery, zero review gating, and zero Maps ranking promises.
7. **Scope-Creep Enforcer** — Audits for zero physical products (no stands, no stickers, no metal cards, no custom-logo printing, no bundles, no shop page).
8. **Payments Boundary Auditor** — Confirms zero edits to `lib/brand-config.ts` payment behavior, pricing numbers, `vodafone_cash`, `instapay_url`, or checkout logic.
9. **Git & Deploy Safety Auditor** — Verifies `feature/competitor-parity` only, zero touches to `main`, and zero deploy commands executed.
10. **Safari/iOS & Arabic-Indic Digit Breaker** — Tests `٠١٠...` / `۰۱۰...` numerals, `+20` prefixes, and mobile `16px` input zoom rules.
11. **Migration-Lag Chaos Tester** — Verifies app behavior when `20261201_free_digital_profiles_and_orders.sql` is not yet applied on Supabase.

### Committee Epsilon — Final Judge: Release Gate & Final Verdict (11 Experts)
1. **Chief Product Judge** — Verifies A (free profile signup + KUWI badge + `"اطلب كارتك"` + conversion tracking) and B (admin counters).
2. **Chief Security Judge** — Signs off on RLS, rate limits, honeypot, super-admin gating, and server-only `supabaseAdmin` authority.
3. **Chief Compliance Judge** — Signs off on zero review gating, zero Google logo/5-star imagery, zero discounts, zero Maps ranking claims, zero "works on any phone", and zero physical products.
4. **Chief Apple HIG Judge** — Signs off on touch targets >= 44px, contrast, mobile responsiveness (`360px+`), and accessibility attributes.
5. **Chief Egyptian Arabic Copy Judge** — Signs off on natural Egyptian Arabic UX copy and RTL/LTR numeral handling.
6. **Chief Analytics Judge** — Signs off on conversion rate math (`distinct converted free cards / total free profiles * 100`, capped at `100%`, `0%` on zero denominator).
7. **Chief Architecture Judge** — Signs off on pure helper reuse (`lib/free-profile.ts`), clean types, and graceful schema fallbacks.
8. **Chief QA Judge** — Signs off after `tsc --noEmit`, `eslint`, `verify-phase0-parity.ts`, `verify-loyalty.ts`, and `npm run build` all pass.
9. **Chief DevOps & Git Judge** — Signs off on small atomic commits, clean working tree on `feature/competitor-parity`, PR-ready push, and zero deploy.
10. **Chief Privacy Judge** — Signs off on Egyptian Law No. 151/2020 consent notice on `/free` and `OrderCardModal`.
11. **Presiding Chair** — Issues final Phase 0 approval gate pending user review.

---

## 2. Decision Matrix (D01–D07)

| ID | Topic | Chosen Decision | Rejected Alternative | Delta Red-Team Challenge & Mitigation | Epsilon Judge Verdict |
|---|---|---|---|---|---|
| **D01** | Free Digital Profile Signup Entry | Dedicated `/free` ("اعمل بروفايلك المجاني") 1-screen signup + real-time card preview + instant live `/c/[slug]` URL. | Routing visitors to `/auth/login?mode=signup` followed by the 5-step wizard before seeing a profile. | Double-submit / duplicate card creation or bot signups. Mitigated with `consumeRateLimit`, honeypot `bCheck`, existing-card reuse, and rollback cleanup. | **APPROVED** |
| **D02** | Free Profile Identification & Attribution | Explicit `cards.is_free_profile boolean` + `batch_name = 'FREE_DIGITAL'` (backfilling `SELF_INDIVIDUAL`) + `business_cards.social_links.is_free_profile` fallback. | Guessing free profiles purely from `batch_name` at runtime or scanning all `business_cards` without a card column. | Migration-lag failures (`42703` / `PGRST204`) if SQL migration isn't run yet. Mitigated with `isFreeDigitalProfile()` multi-signal check and graceful fallback selects. | **APPROVED** |
| **D03** | KUWI Badge & Order CTA Placement | Small KUWI badge (`K` + `بروفايل مجاني من KUWI`) + tracked `"اطلب كارتك"` button on free `/c/[slug]` profiles and free `/dashboard` overview. | Showing the badge/order banner on paid, fleet, VIP, review, or loyalty cards. | Unwanted upsell on paid customer cards. Mitigated by gating both badge and CTA strictly on `isFreeDigitalProfile(...) === true`. | **APPROVED** |
| **D04** | Conversion Tracking Mechanism | Explicit 1-step `OrderCardModal` writing to `public.card_order_requests` via server action, then handing off to WhatsApp. | Tracking raw clicks on a WhatsApp `<a>` link via `/api/card-event`. | `/api/card-event` intentionally skips authenticated users (owners!) and raw link clicks are easily inflated by bots/accidents. Server-validated DB table solves both. | **APPROVED** |
| **D05** | Conversion Rate Calculation | `convertedFreeProfiles / freeProfilesCreated * 100` where `convertedFreeProfiles` = distinct non-cancelled `source_card_id`s belonging to free profiles (capped at `100%`, `0%` when 0). | Dividing total order requests by total profiles (can exceed 100% if one owner/visitor requests twice). | Counter inflation above 100% or division by zero. Mitigated with 24h `(source_card_id, phone)` dedup + distinct card-set numerator + zero guard. | **APPROVED** |
| **D06** | Security, Privacy & RLS | `card_order_requests` locked via RLS (`USING (false)`, `REVOKE ALL` from `anon, authenticated`), all writes/reads via `supabaseAdmin`, super-admin check on `/admin` updates. | Allowing client inserts into `card_order_requests` via anon key. | Direct PostgREST tampering / PII exposure. Blocked completely at DB + server-action layers; Egyptian Law 151/2020 notice included. | **APPROVED** |
| **D07** | Compliance, Copy & Scope Boundaries | Zero Google logo / 5-star imagery on Phase 0 UI, zero review gating, zero discounts, zero Maps ranking claims, zero "works on any phone", zero physical product features, zero payment edits. | Reusing `GoogleIcon` login button on `/free` or bundling physical upsell options inside the order modal. | `GoogleIcon` on `/free` would violate the "no Google logo" rule. Excluded `GoogleIcon` from `/free` and added static compliance assertions in `verify-phase0-parity.ts`. | **APPROVED** |

---

## 3. Compliance & Guardrail Matrix

| Rule | Status | Verification Mechanism |
|---|---|---|
| Software only (no physical stands, stickers, metal cards, custom-logo printing, bundles, shop page) | Enforced | Scope review + `verify-phase0-parity.ts` forbidden-term scan |
| No review gating | Enforced | Independent `/free` and `card_order_requests` flow; zero review linkage |
| No Google logo or 5-star imagery in Phase 0 UI | Enforced | `GoogleIcon` excluded from `app/free`, `components/free`, `OrderCardModal` + static scan |
| No discounts / crossed-out prices | Enforced | Copy review + static scan |
| No promises of better Google Maps ranking | Enforced | Copy review + static scan |
| No "works on any phone" / "يشتغل على أي موبايل" | Enforced | Copy review + static scan |
| Never touch payments logic | Enforced | Zero edits to pricing, `vodafone_cash`, `instapay_url`, or `lib/brand-config.ts` |
| Never deploy / never touch `main` / PR only | Enforced | Branch `feature/competitor-parity` only; no deploy commands run |

---

## 4. Step-by-Step Verification Log

- **Step 1 (`9c6f617`) — Branch & Decision Log:** Created `feature/competitor-parity` from `main`; logged all 5 committees × 11 experts (55 experts total), D01–D07 decision matrix, and compliance rules in `docs/parity-log.md`.
- **Step 2 (`41a27a7`) — Migration, Types, Helpers & Tests:** Added `supabase/migrations/20261201_free_digital_profiles_and_orders.sql`, `types/smart-cards.ts` updates, `lib/free-profile.ts`, and `scripts/verify-phase0-parity.ts`. Passed `npx tsc --noEmit`, `npx eslint`, `node scripts/verify-phase0-parity.ts`, and `node scripts/verify-loyalty.ts` (14 assertions).
- **Step 3 (`ed871c9`) — `/free` Signup Flow & Order Modal:** Added `app/actions/free-profile.ts`, `app/free/page.tsx`, `components/free/FreeProfileSignupClient.tsx`, `components/cards/OrderCardModal.tsx`, and updated `app/actions/dashboard.ts`. Passed `npx tsc --noEmit`, `npx eslint` (0 errors, 0 warnings), and `node scripts/verify-phase0-parity.ts`.
- **Step 4 (`cef003f`) — KUWI Badge & Tracked Order CTA:** Updated `app/c/[slug]/page.tsx`, `components/cards/SmartBusinessCardClient.tsx`, `components/dashboard/UnifiedClientDashboard.tsx`, `components/ui/SiteNavbar.tsx`, `components/ui/SiteFooter.tsx`, `app/page.tsx`, and `app/individuals/page.tsx`. Passed `npx tsc --noEmit`, `npx eslint`, and `node scripts/verify-phase0-parity.ts` across all 8 Phase 0 files.
- **Step 5 (`6b3fc2b`) — Admin Counters & Order Table:** Updated `app/actions/admin.ts`, `app/admin/page.tsx`, and `components/admin/AdminBatchDashboard.tsx` with `freeProfilesCreated`, `cardOrderRequests`, `freeToCardConversionRate`, and order status management. Passed `npx tsc --noEmit`, `npx eslint`, and `node scripts/verify-phase0-parity.ts`.
- **Step 6 (Final Verification & PR Push):**
  - `npx tsc --noEmit`: passed (exit code 0)
  - `npx eslint app components lib types scripts`: passed (exit code 0, 0 errors, 0 warnings)
  - `node scripts/verify-phase0-parity.ts`: passed all unit assertions and 8-file compliance scan (exit code 0)
  - `node scripts/verify-loyalty.ts`: passed all 14 assertions (exit code 0)
  - `npm run build`: passed Next.js 16.4.6 (Turbopack) compilation and route generation including `/free`, `/c/[slug]`, `/admin`, `/dashboard` (exit code 0)
  - Scope & Git Audit: `feature/competitor-parity` only, zero changes to payments logic, zero physical product features, zero deploys run, `main` untouched. Unrelated local working-tree edits (`public/images/kuwi-google-review-card.jpg`, `app/google-reviews/page.tsx`, `components/marketing/KuwiReviewCardMockup.tsx`) left untouched and excluded from all Phase 0 commits.
