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

---

# KUWI Phase 1 — Core Analytics, 30s Onboarding, Offline Sharing & Multi-Profile Governance Log

**Phase:** Phase 1 (Software Only — Per-Card Analytics, 30-Second Onboarding, Offline-Safe Sharing & NTAG215 Compact vCard, Multi-Profile Account Switching)  
**Branch:** `feature/competitor-parity` (PR-only against `main`; zero deploys; zero payment/pricing changes)

## 5. Phase 1 Committees (5 Committees × 11 Experts = 55 Experts)

### Committee Alpha — Product Strategy & Conversion (11 Experts)
1. **Product Lead** — Owns Phase 1 pillars (1–4) and strict stop gate prior to Phase 2.
2. **Analytics Strategist** — Defines views, NFC taps, QR scans (`?src=nfc|qr`), link clicks, conversion rate, top cities, iOS/Android split, and period comparison.
3. **30s Onboarding Architect** — Strips onboarding (`/start`) to Name, Shop, optional Google review link, and instant auto-confirmed creation with zero email verification.
4. **Offline Sharing Specialist** — Guarantees NTAG215 `<= 350`-byte vCard compatibility, offline PNG/SVG QR generation, and branded loading/offline fallbacks.
5. **Multi-Profile Persona Strategist** — Enables up to 5 profiles per account (Work, Personal, Storefront) with 1-tap switching and primary profile pinning.
6. **Egyptian Arabic VoC Copywriter** — Keeps all Phase 1 UI in natural Egyptian colloquial Arabic (`العامية المصرية`).
7. **CRO Specialist** — Applies `apple-hig-cro` 1-step forms and bottom-thumb CTAs.
8. **Attribution Analyst** — Ensures QR codes embed `?src=qr` so scans accurately separate from NFC (`?src=nfc`) and direct traffic.
9. **Brand Custodian** — Enforces `#0B0B0F` / `#13131A` / `#7C3AED` / `#C8FF2E` + `Thamanyah Sans` everywhere, including loading and offline screens.
10. **Retention Lead** — Uses primary-profile sorting so returning users land on their active main profile immediately.
11. **Fulfillment Liaison** — Ensures NTAG215 compact vCard stays `<= 350` UTF-8 bytes even with Arabic names.

### Committee Beta — UI/UX, Apple HIG & RTL Accessibility (11 Experts)
1. **Apple HIG Lead** — Enforces single-job screens, Clarity, Deference, and Depth across `/start`, analytics, and profile switcher.
2. **RTL & Arabic Typography Specialist** — Enforces `dir="rtl"` with `dir="ltr"` on date, phone, email, password, and URL inputs.
3. **Touch Ergonomics Auditor** — Enforces `>= 44×44px` controls on date filter pills, profile switcher pills, and QR download buttons.
4. **WCAG Contrast Auditor** — Verifies contrast across `#0B0B0F`, `#13131A`, `#FFFFFF`, `#C8C8D6`, `#9A9AB0`, and `#C8FF2E`.
5. **Chart & Data-Viz Designer** — Builds clean RTL period comparison badges, top-cities bars, and iOS/Android split indicators.
6. **Loading & Offline State Designer** — Eliminates black-screen Suspense/offline states via `KuwiBrandedLoader` and `/offline`.
7. **QR Visual Craft Designer** — High-contrast `#0B0B0F` on `#FFFFFF` SVG/PNG QR output with quiet zone (`margin: 3`) for instant camera scanning.
8. **Data Entry Specialist** — Zero password prepopulation, dynamic validation, and 3-field `/start` layout.
9. **Motion & Reduced-Transparency Auditor** — Honors `prefers-reduced-motion` and `prefers-reduced-transparency`.
10. **Mobile 360px QA Designer** — Ensures zero horizontal overflow on 360px viewports with horizontal-scroll pill strips where needed.
11. **Error State Copywriter** — Friendly Arabic empty states when analytics or cities have zero visits yet.

### Committee Gamma — Architecture, Next.js 16 & Supabase Engineering (11 Experts)
1. **App Router Architect** — Structures `/start`, `/offline`, `/api/qr/[slug]`, `/api/vcard/[slug]?compact=1`, and loading boundaries cleanly.
2. **Pure Analytics Engine Engineer** — Implements `lib/card-analytics.ts` for date-window filtering (`7d`/`14d`/`30d`/`90d`/custom) and previous-period delta calculation.
3. **UTF-8 Byte-Budget Engineer** — Implements `lib/vcard-compact.ts` iterating Unicode code points `[...str]` so Arabic characters are never split mid-sequence under 350 bytes.
4. **Offline QR Engineer** — Uses local `qrcode` package (`lib/qr-download.ts`) for browser + server PNG/SVG rendering with zero external API reliance.
5. **Service Worker Engineer** — Upgrades `public/sw.js` (`kuwi-static-v2`) to precache `/offline` and serve KUWI-branded HTML instead of `#000`.
6. **Postgres & Migration Engineer** — Adds `business_cards.profile_label`, `business_cards.is_primary`, and composite `scans` indexes with `42703`/`PGRST204` graceful fallbacks.
7. **Multi-Profile Server Action Engineer** — Implements `app/actions/profiles.ts` enforcing `MAX_PROFILES_PER_ACCOUNT = 5` and atomic cleanup on error.
8. **Security & Rate-Limit Engineer** — Adds distributed `consumeRateLimit` to `/api/vcard/[slug]`, `/api/qr/[slug]`, and `createAdditionalProfileAction`.
9. **Privacy & PII Engineer** — Sanitizes `city`/`country` headers and guarantees zero raw IP storage in `scans` or analytics DTOs.
10. **Static Analysis Engineer** — Keeps `tsc --noEmit` and `eslint` clean with zero React 19 `set-state-in-effect` violations.
11. **Automated Test Engineer** — Builds `scripts/verify-phase1-parity.ts` testing analytics math, UTF-8 byte budget, QR SVG/PNG generation, and compliance rules.

### Committee Delta — Red Team: Adversarial Security, Privacy & Edge-Case Audit (11 Experts)
1. **Raw IP Leak Hunter** — Audits `lib/record-scan.ts`, `lib/card-analytics.ts`, and migrations to ensure zero raw IPs are stored or returned.
2. **NTAG215 Overflow Attacker** — Tests long Arabic names + long companies + URLs to verify `utf8ByteLength <= 350` never fails or corrupts multi-byte UTF-8.
3. **Multi-Profile Abuse Attacker** — Attempts to create >5 profiles or hijack another user's `cardId` in `setPrimaryProfileAction`; blocked server-side via `owner_id === user.id` and cap check.
4. **Public Endpoint DoS Tester** — Floods `/api/vcard/[slug]` and `/api/qr/[slug]`; mitigated via `consumeRateLimit` + strict slug regex validation.
5. **XSS / SVG Injection Attacker** — Tests special characters inside `business_cards` fields rendered into vCard or QR; escaped cleanly via `escapeVCardText` and `URL` encoding.
6. **Review-Gating & Google Brand Auditor** — Verifies `/start` and `QuickOnboardingClient` have zero `GoogleIcon`, zero 5-star imagery, zero review gating, and zero Maps ranking promises.
7. **Scope & Payments Auditor** — Confirms zero pricing/payment changes and zero physical product features (stands, stickers, metal cards, bundles, shop).
8. **Black-Screen / Offline Chaos Tester** — Tests Suspense fallback, route loading, and SW offline HTML to ensure KUWI branding always renders instead of blank `#000`.
9. **Date-Filter Edge-Case Tester** — Tests empty ranges, custom inverted `from > to` dates, and zero-previous-period division.
10. **Migration-Lag Chaos Tester** — Verifies `is_primary` and `profile_label` degrade cleanly to `social_links` before `20261202_phase1_analytics_and_profiles.sql` is applied.
11. **Git & Deploy Safety Auditor** — Verifies `feature/competitor-parity` only, zero touches to `main`, zero deploys.

### Committee Epsilon — Final Judge: Release Gate (11 Experts)
1. **Chief Product Judge** — Signs off on Phase 1 pillars (1–4).
2. **Chief Privacy Judge** — Signs off on zero raw IP storage and city/country sanitization.
3. **Chief Security Judge** — Signs off on RLS, rate limits on public endpoints, and ownership checks.
4. **Chief Compliance Judge** — Signs off on zero review gating, zero Google logo/5-star imagery, zero discounts, zero Maps ranking claims, zero "works on any phone".
5. **Chief Apple HIG Judge** — Signs off on 30-second onboarding, >=44px controls, contrast, and branded loaders.
6. **Chief Hardware-Interop Judge** — Signs off on `<= 350`-byte UTF-8 NTAG215 vCard guarantee.
7. **Chief Offline/PWA Judge** — Signs off on offline vCard Blob fallback, local PNG/SVG QR generation, and KUWI offline HTML.
8. **Chief Analytics Judge** — Signs off on date presets/custom range and period comparison math.
9. **Chief QA Judge** — Signs off after `tsc`, `eslint`, `verify-phase1-parity.ts`, `verify-phase0-parity.ts`, `verify-loyalty.ts`, and `npm run build`.
10. **Chief Git/DevOps Judge** — Signs off on small atomic commits and PR-ready branch state.
11. **Presiding Chair** — Enforces hard stop after Phase 1 awaiting user approval.

## 6. Phase 1 Decision Matrix (D1.1–D1.7)

| ID | Topic | Chosen Decision | Rejected Alternative | Delta Mitigation | Epsilon Verdict |
|---|---|---|---|---|---|
| **D1.1** | Per-Card Analytics | Pure `computePerCardAnalytics` supporting `7d`/`14d`/`30d`/`90d`/custom dates, period-over-period delta, NFC vs QR split, link clicks, conversion rate, top 5 cities, iOS/Android split. | Fixed 7d/30d-only charts without city, device, or custom date comparison. | Sanitized `city`/`country`, zero raw IP storage, 0-division guards. | **APPROVED** |
| **D1.2** | 30-Second Onboarding | `/start` + quick mode in `IndividualOnboardingWizard` with Name, Shop, optional Google Review link, and `email_confirm: true` (zero email verification). | Multi-screen 5-step wizard before first card creation. | Zero `GoogleIcon`, zero 5-star imagery, zero review gating, `validateSafeExternalUrl`. | **APPROVED** |
| **D1.3** | NTAG215 Compact vCard | `buildCompactVCard` enforcing `utf8ByteLength <= 350` via code-point-safe trimming at `/api/vcard/[slug]?compact=1` + offline client Blob fallback. | Unbounded full vCard (fails NTAG215 504B/350B payload budgets with Arabic text/notes). | Code-point iteration `[...str]` prevents split UTF-8 bytes; strict `<= 350` assertion in tests. | **APPROVED** |
| **D1.4** | Never a Black Screen | Branded `KuwiBrandedLoader`, `app/loading.tsx`, `app/c/[slug]/loading.tsx`, `app/offline/page.tsx`, and upgraded `public/sw.js` (`kuwi-static-v2`). | Blank `#0B0B0F` Suspense div and plain `#000` SW offline HTML. | Honors `prefers-reduced-motion`, high-contrast `#C8FF2E` retry button. | **APPROVED** |
| **D1.5** | Downloadable PNG/SVG QR | Local `qrcode` library in `lib/qr-download.ts`, `ProfileQrCard.tsx`, and rate-limited `/api/qr/[slug]` encoding `?src=qr`. | External `api.qrserver.com` dependency (breaks offline and lacks SVG download). | `consumeRateLimit` on `/api/qr/[slug]`, strict slug regex, offline local generation. | **APPROVED** |
| **D1.6** | Multi-Profile Switching | Up to 5 profiles per account via `app/actions/profiles.ts`, `ProfileSwitcherBar.tsx`, and `is_primary` sorting on `/dashboard`. | 1-card limit per individual account. | Server-side `owner_id` check + 5-profile cap + rollback cleanup + `social_links` fallback. | **APPROVED** |
| **D1.7** | Security & Rate Limits | RLS on all tables, rate limiting on `/api/vcard/[slug]`, `/api/qr/[slug]`, and `createAdditionalProfileAction`, strict server input validation. | Unthrottled public API endpoints. | Distributed Postgres-backed `consumeRateLimit` with memory fallback. | **APPROVED** |

## 7. Phase 1 Verification Log
- **Step 1 (`063b7c2`) — Governance, Migration, Pure Libs & Tests:** Appended Phase 1 5×11 committees & D1.1–D1.7 decisions to `docs/parity-log.md`, installed `qrcode` + `@types/qrcode`, created `supabase/migrations/20261202_phase1_analytics_and_profiles.sql`, updated `types/smart-cards.ts`, created `lib/card-analytics.ts`, `lib/vcard-compact.ts`, `lib/qr-download.ts`, and `scripts/verify-phase1-parity.ts`. Passed `tsc --noEmit`, `eslint`, `verify-phase1-parity.ts`, and `verify-phase0-parity.ts`.
- **Step 2 (`a7ae9cd`) — Per-Card Analytics:** Hardened `lib/record-scan.ts` (sanitized city/country, zero raw IPs stored), expanded `app/dashboard/page.tsx` to 180-day scan/event/lead bundles with primary-first sorting, created `components/dashboard/PerCardAnalyticsPanel.tsx` (views, NFC taps, QR scans, link clicks, conversion rate, top 5 cities, iOS/Android split, 7d/14d/30d/90d/custom date filters + period comparison), and wired into `UnifiedClientDashboard.tsx`. Passed `tsc --noEmit`, `eslint` (0 warnings), and `verify-phase1-parity.ts`.
- **Step 3 (`cc53290`) — 30-Second Onboarding:** Extended `app/actions/free-profile.ts`, created `app/start/page.tsx` & `components/free/QuickOnboardingClient.tsx` (Name, Shop, optional Google Review link, Done, auto-confirmed with no email verification), updated `FreeProfileSignupClient.tsx`, `IndividualOnboardingWizard.tsx`, and `SiteFooter.tsx`. Passed `tsc --noEmit`, `eslint`, `verify-phase1-parity.ts`, and `verify-phase0-parity.ts`.
- **Step 4 (`0d4197e`) — Offline-Safe Sharing:** Updated `app/api/vcard/[slug]/route.ts` (rate-limited + `?compact=1` `<=350` bytes NTAG215 mode), created `app/api/qr/[slug]/route.ts` (rate-limited PNG/SVG QR), `components/cards/ProfileQrCard.tsx`, `components/ui/KuwiBrandedLoader.tsx`, `components/ui/OfflineRetryButton.tsx`, `app/loading.tsx`, `app/c/[slug]/loading.tsx`, `app/offline/page.tsx`, upgraded `public/sw.js` (`kuwi-static-v2` branded offline fallback), updated `SmartBusinessCardClient.tsx` & `UnifiedClientDashboard.tsx` (branded loader, offline compact vCard Blob fallback, local PNG/SVG QR). Passed `tsc --noEmit`, `eslint`, `verify-phase1-parity.ts`, and `verify-phase0-parity.ts`.
- **Step 5 (`0712b69`) — Multi-Profile Account Switching:** Created `app/actions/profiles.ts` (`MAX_PROFILES_PER_ACCOUNT = 5`, rate-limited creation, primary pinning), updated `app/actions/dashboard.ts` (`profile_label` persistence), created `components/dashboard/ProfileSwitcherBar.tsx`, and wired switcher + modal + label editing into `UnifiedClientDashboard.tsx`. Passed `tsc --noEmit`, `eslint`, and `verify-phase1-parity.ts`.
- **Step 6 (Full Verification & PR Push):**
  - `npx tsc --noEmit`: passed (exit code 0)
  - `npx eslint app components lib types scripts`: passed (exit code 0, 0 errors, 0 warnings)
  - `node scripts/verify-phase1-parity.ts`: passed all unit assertions and 12-file compliance scan (exit code 0)
  - `node scripts/verify-phase0-parity.ts`: passed all unit assertions and 8-file compliance scan (exit code 0)
  - `node scripts/verify-loyalty.ts`: passed all 14 assertions (exit code 0)
  - `npm run build`: passed Next.js 16.4.6 (Turbopack) compilation and route generation including `/start`, `/offline`, `/api/qr/[slug]`, `/api/vcard/[slug]`, `/dashboard`, `/c/[slug]`, `/free`, `/admin` (exit code 0)
  - Scope & Git Audit: `feature/competitor-parity` only, zero payment/pricing changes, zero physical products, zero deploys, `main` untouched.

---

## 8. Phase 2 Governance — 5 Committees × 11 Experts (Custom Designs/QR, Reviews Monitor & Drafts, Wallet Structure, Follow-Up Automation, Email Signature)

### Committee Alpha — Product & UX Strategy (11 Experts)
1. **Product Lead** — Scopes Phase 2 deliverables (5–10): 5 card design layouts, custom QR with contrast gate, allowed-source review count monitor (stub-ready), owner-approved AI review reply drafts, Apple/Google Wallet pass JSON structures + docs, editable lead follow-up automation, and email signature generator.
2. **Conversion Strategist** — Keeps card customization visual and immediate with live side-by-side preview in `Edit` & `QR` tabs without adding friction.
3. **Arabic Copywriter (Egyptian)** — Crafts warm Egyptian Arabic review reply templates, clear contrast warnings, and ready-to-use follow-up email templates.
4. **Print & Camera Scan Lead** — Enforces dark-on-light foreground/background contrast (`>= 4.5:1`) so customized QR codes never fail physical/screen camera scans.
5. **Hospitality & SMB Advisor** — Shapes review reply tones (دافئ / رسمي / اعتذار وحل) so restaurant/clinic owners respond fast while keeping 100% manual approval.
6. **Sales Ops Specialist** — Designs lead follow-up variables (`{{visitor_name}}`, `{{owner_name}}`, `{{company}}`, `{{card_url}}`) with instant Resend or `mailto:` delivery.
7. **Branding & Signature Designer** — Structures table-based HTML email signatures with clickable card CTA and PNG QR for Gmail, Outlook, and Apple Mail.
8. **Wallet Experience Lead** — Ensures Apple/Google Wallet JSON exports transparently show issuer signing requirements without misleading users.
9. **Compliance & Trust Officer** — Audits every Phase 2 feature against zero review gating, zero Google logo, zero 5-star imagery, zero Maps ranking claims, and zero physical products.
10. **Information Architect** — Keeps mobile navigation compact by grouping growth/assistant tools cleanly without bloating the mobile bottom bar.
11. **Merchant Empathy Reviewer** — Guarantees graceful empty states and instant copy/export feedback for non-technical Egyptian business owners.

### Committee Beta — UI/UX & Apple HIG Craft (11 Experts)
1. **Design System Enforcer** — Preserves KUWI `#0B0B0F`, `#7C3AED`, `#C8FF2E`, `Thamanyah Sans`, and RTL-first hierarchy.
2. **Touch Target Inspector** — Enforces `>= 44px` hit areas on layout pickers, QR presets, tone pills, and signature copy buttons.
3. **Color Luminance Mathematician** — Implements exact WCAG 2.1 sRGB linearization contrast checker in `lib/qr-contrast.ts`.
4. **RTL & BiDi Typographer** — Ensures `dir="ltr"` on hex inputs, Place IDs, email addresses, URLs, and HTML code blocks.
5. **Layout Preview Designer** — Builds distinct visual geometry across `classic`, `executive`, `split_glass`, `compact_bio`, and `creator_grid`.
6. **Human-in-the-Loop UI Designer** — Highlights `"المسودة للمراجعة والنسخ اليدوي فقط — لا يوجد نشر تلقائي"` visibly above every AI reply draft.
7. **Email Client Safe-Preview Designer** — Renders email signature preview as clean JSX (never `dangerouslySetInnerHTML`) with Dark/Light email preview switch.
8. **Motion & Accessibility Reviewer** — Ensures instant contrast feedback pills include both color and clear Arabic text (`ممتاز / مقبول / غير قابل للمسح`).
9. **Wallet Transparency Designer** — Pairs Apple/Google Wallet JSON downloads with explicit certificate/JWT signing notice badge.
10. **Mobile 360px QA Designer** — Keeps customizer grids responsive with zero horizontal overflow.
11. **Feedback Toast Reviewer** — Surface non-blocking success/error toasts for snapshot checks, template saves, and clipboard copies.

### Committee Gamma — Architecture, Next.js 16 & Supabase Engineering (11 Experts)
1. **App Router Architect** — Keeps `'use server'` modules strictly `async function`-only (`app/actions/reviews.ts`, `app/actions/lead-followup.ts`) with pure helpers in `lib/`.
2. **QR Engine Engineer** — Updates `lib/qr-download.ts` and `/api/qr/[slug]` to consume validated `qr_config` with safe fallback to `#0B0B0F` on `#FFFFFF`.
3. **Allowed-Source Review Engineer** — Builds `lib/review-monitor.ts` supporting official Google Places API v1 when `GOOGLE_PLACES_API_KEY` + `place_id` exist, and clean stub/manual snapshot tracking otherwise.
4. **AI Reply Engine Engineer** — Builds `lib/review-reply-ai.ts` with optional `GEMINI_API_KEY` REST integration and zero-dependency Egyptian Arabic / English fallback generator.
5. **Wallet Schema Engineer** — Implements `lib/wallet-pass.ts` + `/api/wallet/[slug]` generating Apple `pass.json` (`PKBarcodeFormatQR`) and Google Wallet `GenericObject` payloads.
6. **Email Automation Engineer** — Implements `lib/lead-followup.ts` + Resend REST API support when `RESEND_API_KEY` is configured + `queued_manual` / `mailto:` fallback.
7. **HTML Escaping & Signature Engineer** — Implements strict HTML escaping in `lib/email-signature.ts` and table-based inline-styled signature templates.
8. **Postgres & RLS Engineer** — Authors `supabase/migrations/20261203_phase2_designs_reviews_automation.sql` enabling RLS on all 4 new tables with owner-only policies.
9. **Migration-Lag Resilience Engineer** — Handles Postgres/PostgREST `42703`, `42P01`, `PGRST204`, `PGRST205` across all Phase 2 server actions.
10. **Rate-Limit & Validation Engineer** — Protects `/api/wallet/[slug]`, snapshot checks, AI reply generation, and follow-up sends with `consumeRateLimit` + URL/email validation.
11. **Automated QA Engineer** — Writes `scripts/verify-phase2-parity.ts` validating luminance math, inverted QR rejection, review deltas, reply safety flags, wallet JSON schemas, and compliance rules.

### Committee Delta — Red Team: Adversarial Security, Policy & Edge-Case Audit (11 Experts)
1. **QR Scannability Attacker** — Submits `#7C3AED` on `#6D28D9` (low contrast ~1.2:1) and `#FFFFFF` on `#0B0B0F` (inverted dark background); rejected by `validateQrColors` (`< 4.5:1` or inverted luminance) both client-side and server-side.
2. **Scraping & ToS Auditor** — Checks `lib/review-monitor.ts` to verify ZERO HTML scraping of Google Maps; only official `places.googleapis.com/v1` API or explicit manual/stub snapshots.
3. **Auto-Posting & Policy Attacker** — Checks `app/actions/reviews.ts` and `lib/review-reply-ai.ts` for any outbound write call to Google/Meta review endpoints; confirmed zero auto-post paths (`autoPostSupported: false`).
4. **Wallet Crypto Integrity Auditor** — Verifies `lib/wallet-pass.ts` never generates fake Apple `.pkpass` signatures or unsigned bogus ZIPs claiming device installability; exports structural JSON + `docs/wallet-passes.md` signing guide.
5. **Email Header Injection Attacker** — Attempts CRLF `\r\nBcc:` inside lead names/subjects; stripped cleanly in `renderFollowupTemplate` and `buildMailtoHref`.
6. **HTML Signature XSS Attacker** — Injects `<script>` or `" onclick="` inside `fullName`/`jobTitle`; neutralized cleanly by `escapeHtml` in `lib/email-signature.ts`.
7. **Cross-Tenant RLS Attacker** — Tests ownership checks in `reviews.ts` and `lead-followup.ts` (`canUserManageCard` + `auth.uid() = owner_id` RLS policies).
8. **Compliance Hard-Rule Auditor** — Scans all Phase 2 files for `GoogleIcon`, 5-star imagery, review gating, discounts, Maps ranking promises, and "works on any phone".
9. **React 19 / Next 16 Build Auditor** — Checks for synchronous `setState` in `useEffect` and non-async exports in `'use server'` modules.
10. **Edge Runtime Compatibility Tester** — Confirms zero Node-only native bindings that could break OpenNext / Cloudflare builds.
11. **Git Scope & Payment Auditor** — Confirms payments logic untouched, zero physical products, `feature/competitor-parity` only, never deployed.

### Committee Epsilon — Final Judge: Release Gate (11 Experts)
1. **Chief Product Judge** — Signs off on Phase 2 items (5)–(10).
2. **Chief Accessibility & QR Judge** — Signs off on WCAG 2.1 `>= 4.5:1` non-inverted QR enforcement.
3. **Chief Compliance Judge** — Signs off on allowed-source-only monitor, mandatory owner reply approval, zero review gating, and zero Google logo / 5-star imagery.
4. **Chief Security Judge** — Signs off on strict RLS on 4 new tables, CRLF/HTML sanitization, URL validation, and rate limits.
5. **Chief Wallet Architecture Judge** — Signs off on accurate Apple & Google Wallet JSON structures and `docs/wallet-passes.md`.
6. **Chief Growth/Automation Judge** — Signs off on editable lead follow-up automation (Resend + `mailto:` fallback) and Gmail/Outlook table signature generator.
7. **Chief Arabic UX Judge** — Signs off on natural Egyptian Arabic tone across reviews assistant, customizer, and follow-up templates.
8. **Chief Static-Analysis Judge** — Signs off on clean `tsc --noEmit` and `eslint`.
9. **Chief QA Judge** — Signs off on `verify-phase2-parity.ts`, regression suites (`phase0`, `phase1`, `loyalty`), and `npm run build`.
10. **Chief Git/PR Judge** — Signs off on small atomic commits and cloud push to `feature/competitor-parity`.
11. **Presiding Chair** — Authorizes seamless progression from Phase 2 → Phase 3 → Phase 4 per user's blanket approval.

## 9. Phase 2 Decision Matrix (D2.1–D2.7)

| ID | Topic | Chosen Decision | Rejected Alternative | Delta Mitigation | Epsilon Verdict |
|---|---|---|---|---|---|
| **D2.1** | Multiple Card Designs | 5 distinct structural layouts (`classic`, `executive`, `split_glass`, `compact_bio`, `creator_grid`) synced across live preview & `/c/[slug]`. | Theme colors alone without structural layout choices. | Persisted safely in `social_links.design_layout`; validated enum. | **APPROVED** |
| **D2.2** | Custom QR Contrast Check | Exact WCAG 2.1 luminance checker (`lib/qr-contrast.ts`) requiring `>= 4.5:1` AND dark-on-light polarity (`fgLum < bgLum`). | Allowing arbitrary light-on-dark or low-contrast hex pairs. | Client badge + server action rejection + safe fallback `#0B0B0F/#FFFFFF`. | **APPROVED** |
| **D2.3** | Review Count Monitor | `lib/review-monitor.ts` using official Google Places API v1 when configured, else clean manual/stub snapshot provider + delta log. | Scraping Google Maps HTML or making Maps ranking claims. | Zero scraping; transparent `live_api` vs `manual_stub` indicator badge. | **APPROVED** |
| **D2.4** | AI Review Reply Drafts | Bilingual (`ar-EG` / `en`) draft studio with optional Gemini REST API + deterministic template fallback; manual copy & approval only. | Auto-posting replies to external platforms. | `autoPostSupported: false`, explicit notice & `approved` status log. | **APPROVED** |
| **D2.5** | Wallet Pass Structure | Valid Apple Wallet `pass.json` + Google Wallet `GenericClass`/`GenericObject` exports at `/api/wallet/[slug]` + `docs/wallet-passes.md`. | Fabricating unsigned `.pkpass` zips pretending to work in Apple Wallet. | Explicit `signingRequired: true` field + step-by-step signing docs. | **APPROVED** |
| **D2.6** | Lead Follow-Up Automation | Editable templates with `{{variables}}`, delay setting, Resend API integration when present + `queued_manual` / `mailto:` fallback. | Requiring mandatory paid SMTP credentials before dashboard use. | CRLF header stripping, email validation, rate limits, owner RLS. | **APPROVED** |
| **D2.7** | Email Signature Generator | Table-based HTML signature with inline styles, `/api/qr/[slug]?format=png` embed, rich HTML copy + source copy. | Unescaped string interpolation or `dangerouslySetInnerHTML` preview. | Strict `escapeHtml` + pure React JSX preview + 1-click clipboard HTML. | **APPROVED** |

## 10. Phase 2 Verification Log
- **Step 2.1 (`cc55400`) — Governance, Migration & Types:** Logged Phase 2 5×11 committees & D2.1–D2.7 in `docs/parity-log.md`, created `supabase/migrations/20261203_phase2_designs_reviews_automation.sql` (strict RLS on `review_count_snapshots`, `review_reply_drafts`, `lead_email_templates`, `lead_followup_logs` + `visitor_email` on `card_leads`), updated `types/smart-cards.ts`.
- **Step 2.2 (`2b043e1`) — 5 Card Design Layouts & Custom QR Contrast Check:** Created `lib/qr-contrast.ts` (WCAG 2.1 `>= 4.5:1` + dark-on-light polarity check), `QrCustomizerPanel.tsx`, updated `lib/qr-download.ts`, `/api/qr/[slug]`, `ProfileQrCard.tsx`, `LiveCardMiniPreview.tsx`, `SmartBusinessCardClient.tsx`, and `UnifiedClientDashboard.tsx`.
- **Step 2.3 (`c5d7519`) — Allowed-Source Review Monitor & AI Reply Drafts:** Created `lib/review-monitor.ts` (official Google Places API v1 + `manual_stub`), `lib/review-reply-ai.ts` (`ar-EG` / `en`, `autoPostSupported: false`), `app/actions/reviews.ts`, `ReviewsAssistantPanel.tsx`, and Dashboard `growth` tab.
- **Step 2.4 (`4586fac`) — Apple & Google Wallet Pass Structures:** Created `lib/wallet-pass.ts`, `/api/wallet/[slug]` (`provider=apple|google`), `docs/wallet-passes.md`, and Dashboard export buttons.
- **Step 2.5 (`2c4f17d`) — Lead Follow-Up Automation & Email Signature:** Created `lib/lead-followup.ts`, `app/actions/lead-followup.ts`, `LeadFollowupPanel.tsx`, `lib/email-signature.ts`, `EmailSignatureGenerator.tsx`, and optional `visitor_email` lead field.
- **Step 2.6 (Full Verification & Cloud Push):**
  - `npx tsc --noEmit`: passed (exit code 0)
  - `npx eslint app components lib types scripts`: passed (0 errors, 0 warnings)
  - `node scripts/verify-phase2-parity.ts`: passed all unit assertions and 13-file compliance scan (exit code 0)
  - `node scripts/verify-phase1-parity.ts`, `verify-phase0-parity.ts`, `verify-loyalty.ts`: all passed (exit code 0)
  - `npm run build`: passed Next.js 16.4.6 (Turbopack) build including `/api/wallet/[slug]` (exit code 0)
  - Git Push: pushed `feature/competitor-parity` to `origin` (`main` untouched, zero deploys, zero payment/physical product changes).

---

## 11. Phase 3 Governance — 5 Committees × 11 Experts (Teams, CRM + REST API/Webhooks/Zapier, Business-Card OCR, Achievements, SEO, PWA)

### Committee Alpha — Product & UX Strategy (11 Experts)
1. **Product Lead** — Scopes Phase 3 pillars (11–16): Teams (roles/shared templates/per-member cards/analytics), Light CRM (tags/notes/score 0–100/CSV/webhooks/REST API/Zapier), Business-Card OCR scanner, subtle playful Achievements, accurate SEO pages (`/nfc-compatibility`, `/help`, `/blog`), and PWA upgrade.
2. **B2B Fleet & HR Strategist** — Designs team RBAC (`owner`/`admin`/`member`/`viewer`) extending existing `companies` fleets without breaking `/org/[slug]`.
3. **CRM & Growth Lead** — Defines deterministic `0–100` lead scoring (phone validity + email + note intent + traffic source + CRM stage) plus stage funnel (`جديد`, `تم التواصل`, `مهتم`, `مكتمل`, `مؤرشف`).
4. **Developer Ecosystem Lead** — Designs clean Bearer `kuwi_live_...` API keys, SSRF-safe HMAC-signed outbound webhooks, Zapier Catch Hook & Polling endpoints (`/api/v1/leads`, `/api/v1/cards`, `/api/v1/analytics`), and `docs/api-zapier.md`.
5. **Networking Capture Lead** — Designs camera/image + pasted-text business-card OCR scanner converting physical paper cards into editable leads cleanly with zero paid SaaS dependency.
6. **Gamification Restraint Advisor** — Ensures achievements are subtle, non-spammy, collapsible milestone chips on Dashboard `Overview` (never gate or reward reviews).
7. **Accuracy & Compatibility Officer** — Audits `/nfc-compatibility` to state exact iOS (`XS+` automatic background reading, `7/8/X` Control Center reader) and Android NFC requirements + QR fallback — strictly NEVER claiming "works on any phone".
8. **Egyptian Arabic Content Strategist** — Authors searchable `/help` FAQ and 4 practical `/blog` guides in clear Egyptian colloquial Arabic with zero ranking promises, zero discounts, and zero physical products.
9. **Mobile PWA Lead** — Upgrades `manifest.ts` & `public/sw.js` (`kuwi-static-v3`) with RTL app shortcuts and dismissible Dashboard install prompt.
10. **Information Architect** — Keeps Team controls inside the `companies` tab and API/Webhooks inside the `growth` tab so mobile bottom navigation remains uncluttered.
11. **Merchant Empathy Reviewer** — Validates every empty state, 44px touch target, and inline Arabic error feedback.

### Committee Beta — UI/UX & Apple HIG Craft (11 Experts)
1. **Design System Enforcer** — Maintains KUWI dark obsidian/violet/lime tokens, `Thamanyah Sans`, and high-contrast accessible typography.
2. **Touch Target Inspector** — Guarantees `>= 44px` buttons across team role selectors, CRM stage chips, OCR capture panel, and SEO search inputs.
3. **CSV & Data Safety Designer** — Formats UTF-8 BOM Arabic Excel CSV downloads with formula-injection protection.
4. **Subtlety & Restraint Reviewer** — Keeps achievements compact and collapsible without confetti overlays or intrusive popups.
5. **Compatibility Matrix Designer** — Builds clear scannable iPhone/Android compatibility cards on `/nfc-compatibility` with realistic hardware expectations.
6. **Help Center UX Lead** — Implements instant client-side category & keyword filtering on `/help`.
7. **Blog Typographer** — Uses balanced `max-w-3xl` readable measure, clear subheadings, and clean reading rhythm on `/blog/[slug]`.
8. **RTL & BiDi Engineer** — Enforces `dir="ltr"` on API keys, webhook URLs, HTTP snippets, phone numbers, and CSV headers.
9. **Mobile 360px QA Designer** — Ensures Team leaderboards, CRM cards, and SEO compatibility tables never overflow horizontally on 360px viewports.
10. **Motion & Reduced-Transparency Auditor** — Honors `prefers-reduced-motion` across interactive cards and PWA banners.
11. **Navigation Consistency Reviewer** — Links `/nfc-compatibility`, `/help`, and `/blog` cleanly from `SiteFooter.tsx`.

### Committee Gamma — Architecture, Next.js 16 & Supabase Engineering (11 Experts)
1. **App Router Architect** — Implements `/api/v1/{cards,leads,analytics}/route.ts`, `/nfc-compatibility`, `/help`, `/blog`, `/blog/[slug]`, `sitemap.ts`, and `robots.ts` on Next.js 16 async `params`.
2. **Cryptography & Auth Engineer** — Implements `lib/api-keys.ts` (`crypto.randomBytes`, SHA-256 hash stored in `api_keys` — never plaintext) and `lib/webhooks.ts` (HMAC-SHA256 signature headers).
3. **Edge-Compatible Runtime Engineer** — Ensures all `crypto` usage works cleanly in Next.js server bundles and Cloudflare Workers.
4. **Teams & RBAC Engineer** — Implements `lib/teams.ts` + `app/actions/teams.ts` enforcing last-owner protection and company-scoped authorization.
5. **CRM & Lead Scoring Engineer** — Implements `lib/lead-scoring.ts` and `app/actions/crm-api.ts` handling pre-migration fallback gracefully.
6. **OCR Text Parser Engineer** — Builds `lib/ocr-contact-parser.ts` supporting Arabic/English names, Egyptian `+20`/`01x` mobiles, emails, and job titles + optional `GEMINI_API_KEY` Vision extraction.
7. **Service Worker & Manifest Engineer** — Upgrades `app/manifest.ts` and `public/sw.js` (`kuwi-static-v3`) caching SEO help/compatibility routes plus `/offline`.
8. **Postgres & RLS Engineer** — Authors `supabase/migrations/20261204_phase3_teams_crm_api_achievements.sql` enabling RLS on all 6 new tables.
9. **Rate-Limit Engineer** — Enforces `consumeRateLimit` across all public REST v1 endpoints, webhook test triggers, API key creation, and OCR actions.
10. **Migration-Lag Engineer** — Preserves graceful `42703`/`42P01`/`PGRST204`/`PGRST205` fallbacks everywhere.
11. **Automated Test Engineer** — Builds `scripts/verify-phase3-parity.ts` testing RBAC, lead scoring, CSV escaping, API key hashing, SSRF rejection, OCR extraction, achievements, and compliance rules.

### Committee Delta — Red Team: Adversarial Security, Privacy & Edge-Case Audit (11 Experts)
1. **SSRF & Internal Network Attacker** — Sends `http://127.0.0.1:8080`, `http://169.254.169.254/latest/meta-data`, `http://localhost`, and `http://10.0.0.5` to webhook registration; blocked strictly by `validateWebhookTargetUrl`.
2. **API Key Leakage Auditor** — Verifies `api_keys` stores ONLY `key_hash` (SHA-256) and `key_prefix`; plaintext key is shown once on creation and never queryable later.
3. **CSV Formula Injection Attacker** — Injects `=CMD|'/C calc'!A0`, `+SUM(1,2)`, `@import` into visitor names/notes; neutralized via `escapeCsvCell` prefix quoting.
4. **Privilege Escalation Attacker** — Attempts to add/remove team members or apply templates as a `member` or `viewer` or non-company user; blocked server-side via `canPerformTeamAction` and company ownership verification.
5. **OCR Payload & Image Abuse Tester** — Tests oversized payloads and malformed base64 images; rejected server-side with strict 3MB/mime validation and rate limits.
6. **SEO Claim & Phone Compatibility Auditor** — Audits `/nfc-compatibility` and `/blog` to confirm explicit iOS/Android hardware requirements and ZERO occurrences of `"works on any phone"` / `"يشتغل على أي موبايل"`.
7. **Google & Rating Compliance Auditor** — Verifies zero `GoogleIcon`, zero 5-star imagery, zero review gating, and zero Maps ranking promises across all Phase 3 routes and components.
8. **Achievement Anti-Gating Auditor** — Confirms achievements only reward digital card usage (views, leads, QR, multi-profile) and never reward review ratings or gating.
9. **Cross-Tenant API Scope Attacker** — Verifies `/api/v1/*` restricts returned cards/leads/analytics strictly to the `api_keys.owner_id` owning the Bearer token.
10. **Physical Products & Pricing Guardrail Auditor** — Confirms zero stands/stickers/metal cards/bundles/shop pages and zero payment changes.
11. **Cloudflare / OpenNext Build Auditor** — Confirms zero native C++ OCR packages breaking Next/Cloudflare compilation.

### Committee Epsilon — Final Judge: Release Gate (11 Experts)
1. **Chief Product Judge** — Signs off on Phase 3 pillars (11–16).
2. **Chief Security Judge** — Signs off on SHA-256 API key hashing, SSRF webhook protection, HMAC signing, CSV sanitization, RBAC, and RLS on every table.
3. **Chief Compliance Judge** — Signs off on accurate `/nfc-compatibility` hardware disclosures and zero forbidden claims/products.
4. **Chief CRM/API Judge** — Signs off on REST v1 endpoints, Zapier docs, lead scoring `0–100`, and webhook delivery.
5. **Chief OCR/UX Judge** — Signs off on zero-dependency camera + text OCR scanner with user confirmation before saving.
6. **Chief SEO/Content Judge** — Signs off on `/nfc-compatibility`, `/help`, `/blog`, `/sitemap.ts`, and `/robots.ts`.
7. **Chief PWA Judge** — Signs off on `manifest.ts` shortcuts, `kuwi-static-v3` SW, and non-intrusive install banner.
8. **Chief Static-Analysis Judge** — Signs off on clean `tsc --noEmit` and `eslint`.
9. **Chief QA Judge** — Signs off on `verify-phase3-parity.ts`, prior regression tests, and `npm run build`.
10. **Chief Git/PR Judge** — Signs off on atomic commits and push to `origin/feature/competitor-parity`.
11. **Presiding Chair** — Authorizes seamless transition to Phase 4.

## 12. Phase 3 Decision Matrix (D3.1–D3.8)

| ID | Topic | Chosen Decision | Rejected Alternative | Delta Mitigation | Epsilon Verdict |
|---|---|---|---|---|---|
| **D3.1** | Teams & RBAC | `team_members` + `team_templates` scoped to `companies`, 4 roles (`owner`/`admin`/`member`/`viewer`), shared design/QR rollout, team analytics. | Duplicating a separate org model detached from `companies` fleet. | Last-owner guard, server-side role matrix `canPerformTeamAction`, RLS. | **APPROVED** |
| **D3.2** | Light CRM & Scoring | Tags, notes, stage funnel, deterministic `0–100` score, formula-safe CSV export on `card_leads`. | Unbounded freeform scores or unescaped CSV cells. | Formula injection prefix escaping, `0..100` SQL + TS clamp, owner check. | **APPROVED** |
| **D3.3** | Outbound Webhooks | SSRF-validated webhook URLs, HMAC-SHA256 `X-KUWI-Signature`, flat Zapier JSON payload + test ping. | Calling arbitrary user URLs without private-IP filtering. | `validateWebhookTargetUrl` blocks localhost/RFC1918/metadata IPs. | **APPROVED** |
| **D3.4** | Public REST API v1 | `GET /api/v1/cards`, `GET/POST /api/v1/leads`, `GET /api/v1/analytics` authenticated via SHA-256 hashed Bearer tokens + rate limits. | Storing plaintext API keys or querying via cookie-only endpoints. | SHA-256 `key_hash` storage, `consumeRateLimit`, strict `owner_id` scoping. | **APPROVED** |
| **D3.5** | Business-Card OCR | Pure Arabic/English regex/heuristic parser (`lib/ocr-contact-parser.ts`) + optional Gemini Vision REST extraction + editable preview. | Installing native `tesseract.js`/WASM binaries that break Cloudflare Edge bundles. | Strict 3MB upload cap, rate limits, manual review before saving lead. | **APPROVED** |
| **D3.6** | Subtle Achievements | Quiet collapsible achievement badges on Dashboard `Overview` driven by `lib/achievements.ts`. | Modal popups or review-linked rewards. | Pure digital-profile milestones only, collapsible state. | **APPROVED** |
| **D3.7** | Accurate SEO Pages | `/nfc-compatibility` (accurate iOS/Android breakdown + QR backup), `/help` (searchable), `/blog` + `sitemap.ts` + `robots.ts`. | Generic compatibility hype ("works on any phone"). | Explicit iPhone XS+/7-8-X vs Android NFC section + compliance scanner check. | **APPROVED** |
| **D3.8** | PWA Upgrade | RTL manifest shortcuts (`/dashboard`, `/start`, `/free`), SW `kuwi-static-v3`, dismissible install banner. | Blocking splash or aggressive install nags. | Hides automatically when already standalone; honors Apple/Android prompt flows. | **APPROVED** |

## 13. Phase 3 Verification Log
- **Step 3.1 (`dd42303`) — Governance, Migration & Types:** Logged Phase 3 5×11 committees & D3.1–D3.8 in `docs/parity-log.md`, created `supabase/migrations/20261204_phase3_teams_crm_api_achievements.sql` (strict RLS on `team_members`, `team_templates`, `user_webhooks`, `api_keys`, `user_achievements`, `blog_posts` + CRM columns on `card_leads`), updated `types/smart-cards.ts`.
- **Step 3.2 (`7f05480`) — Teams RBAC, Shared Templates & Analytics:** Created `lib/teams.ts`, `app/actions/teams.ts`, `components/dashboard/TeamWorkspacePanel.tsx`, and wired into `UnifiedClientDashboard.tsx`.
- **Step 3.3 (`2cb30ac`) — Light CRM, Webhooks & Bearer REST API v1:** Created `lib/lead-scoring.ts` (0–100 score + formula-safe CSV), `lib/api-keys.ts` (SHA-256 hash only), `lib/webhooks.ts` (SSRF IP blocking + HMAC-SHA256), `lib/api-auth.ts`, `app/actions/crm-api.ts`, updated `app/actions/leads.ts`, created `/api/v1/{cards,leads,analytics}/route.ts`, `docs/api-zapier.md`, `LeadsCrmPanel.tsx`, `IntegrationsApiPanel.tsx`.
- **Step 3.4 (`f80b681`) — Business-Card OCR Scanner & Achievements:** Created `lib/ocr-contact-parser.ts` (with Unicode Arabic regex fix), `app/actions/ocr-lead.ts`, `BusinessCardOcrScanner.tsx`, `lib/achievements.ts`, and `AchievementsStrip.tsx`.
- **Step 3.5 (`7b4b724`) — Accurate SEO Pages & PWA Upgrade:** Created `lib/blog-content.ts`, `/nfc-compatibility` (accurate iOS/Android + QR breakdown, never "works on any phone"), `/help` (`HelpCenterClient.tsx`), `/blog` + `/blog/[slug]`, `sitemap.ts`, `robots.ts`, updated `SiteFooter.tsx`, `manifest.ts`, `public/sw.js` (`kuwi-static-v3`), and `PwaInstallBanner.tsx`.
- **Step 3.6 (Full Verification & Cloud Push):**
  - `npx tsc --noEmit`: passed (exit code 0)
  - `node scripts/verify-phase3-parity.ts`: passed all unit assertions and 25-file compliance scan (exit code 0)
  - `node scripts/verify-phase2-parity.ts`, `verify-phase1-parity.ts`, `verify-phase0-parity.ts`, `verify-loyalty.ts`: all passed (exit code 0)
  - `npm run build`: passed Next.js 16.4.6 (Turbopack) build including `/api/v1/*`, `/nfc-compatibility`, `/help`, `/blog`, `/blog/[slug]`, `/robots.txt`, `/sitemap.xml` (exit code 0)
  - Git Push: pushed `feature/competitor-parity` to `origin` (`main` untouched, zero deploys, zero payment/physical product changes).

---

## 14. Phase 4 Governance — 5 Committees × 11 Experts (Multi-Platform Reviews, AI Egyptian Arabic Articles, Feature-Flagged Meeting Notes)

### Committee Alpha — Product & UX Strategy (11 Experts)
1. **Product Lead** — Scopes Phase 4 features (17–19): Multi-platform review links (Google, Facebook, TripAdvisor, optional other) with equal prominence and zero gating; Egyptian Arabic AI article generator for shop profile/blog (owner-approved before publishing); and strictly feature-flagged (OFF by default) text-only AI call/meeting notes with explicit consent and delete-on-request.
2. **Anti-Gating Ethics Officer** — Mandates equal button/card size, equal visual weight, zero rating pre-check, zero unhappy-customer routing, Google default, and a clear Dashboard compliance banner (`REVIEW_POLICY_NOTE_AR`).
3. **Egyptian Arabic Editorial Lead** — Crafts the AI shop article generator so outputs feel genuinely Egyptian colloquial/accessible without hype or forbidden claims.
4. **Human-in-the-Loop Reviewer** — Guarantees AI articles save ONLY as `status = 'draft'` and require explicit owner editing & `"اعتماد ونشر المقال"` click before public visibility on `/blog/[slug]` or `/c/[slug]`.
5. **Privacy & Legal Risk Advisor** — Evaluates Feature (19) under Egyptian Personal Data Protection Law No. 151/2020 & telecom recording consent rules: keeps feature flag `FEATURE_AI_MEETING_NOTES` strictly `false` (OFF) by default, skips server/client raw audio recording & storage completely, requires explicit two-party consent acknowledgment, and enforces 1-click hard deletion.
6. **Public Card Conversion Lead** — Ensures the equal-prominence multi-platform review links section on `/c/[slug]` lets visitors pick any platform freely in one tap.
7. **Shop Profile Discovery Lead** — Displays owner-published articles neatly inside `/c/[slug]` when published rows exist.
8. **Hospitality & Local Business Advisor** — Covers Cairo/Alexandria cafes, clinics, and salons needing Google, Facebook, TripAdvisor, or custom booking/review URLs side-by-side.
9. **Brand & Visual Neutrality Auditor** — Verifies ZERO Google logo (`GoogleIcon`) and ZERO 5-star imagery anywhere in Phase 4 UI.
10. **Information Architect** — Places Multi-Platform Reviews, AI Article Studio, and conditional Meeting Notes cleanly inside Dashboard `growth` tab.
11. **Merchant Empathy Reviewer** — Keeps every toggle, URL validation error, and consent box clear and concise in Egyptian Arabic.

### Committee Beta — UI/UX & Apple HIG Craft (11 Experts)
1. **Visual Equality Auditor** — Enforces identical card padding, typography, border styling, and height across Google, Facebook, TripAdvisor, and custom review cards on `/c/[slug]`.
2. **Design System Enforcer** — Keeps `#0B0B0F`, `#13131A`, `#7C3AED`, `#C8FF2E`, `Thamanyah Sans`, and RTL-first discipline.
3. **Compliance Banner Designer** — Designs a prominent high-contrast `REVIEW_POLICY_NOTE_AR` callout above Dashboard multi-review toggles.
4. **Editorial Draft UI Designer** — Shows explicit `"مسودة — لن تُنشر قبل موافقتك"` status chip beside live title/excerpt/markdown editor.
5. **Consent Screen Specialist** — Designs an explicit un-bypassable consent confirmation card unlocking meeting note summarization ONLY when the feature flag is enabled.
6. **Touch Target Inspector** — Enforces `>= 44px` buttons across review platform links, publish triggers, and `"حذف نهائي"` delete controls.
7. **RTL & BiDi Typographer** — Keeps review URLs and slugs `dir="ltr"` cleanly.
8. **Empty State & Fallback Designer** — Smoothly hides meeting notes UI when flag is OFF (`false` default).
9. **Mobile 360px QA Designer** — Uses 1-col / balanced equal-width grid on mobile so no review platform overshadows another.
10. **Accessibility & Contrast Auditor** — Maintains WCAG AA/AAA text contrast across status badges and links.
11. **Toast & Feedback Lead** — Gives instant confirmation on saving review links, publishing drafts, and deleting notes.

### Committee Gamma — Architecture, Next.js 16 & Supabase Engineering (11 Experts)
1. **App Router Architect** — Loads published profile articles cleanly in `app/c/[slug]/page.tsx` with migration-safe `try/catch` fallback.
2. **Multi-Review Normalization Engineer** — Builds `lib/multi-reviews.ts` normalizing legacy `google_review_url` into `review_links` with Google default and strict `validateSafeExternalUrl`.
3. **AI Article Engine Engineer** — Builds `lib/ai-article-generator.ts` with optional `GEMINI_API_KEY` REST generation + structured Egyptian Arabic template fallback + forbidden-claim sanitizer.
4. **Blog Publishing Engineer** — Builds `app/actions/ai-articles.ts` revalidating `/blog`, `/blog/[slug]`, and `/c/[slug]` strictly upon explicit owner publish approval.
5. **Feature-Flag Architect** — Implements `isMeetingNotesFeatureEnabled()` returning `false` unless `FEATURE_AI_MEETING_NOTES === 'true'` or `NEXT_PUBLIC_FEATURE_AI_MEETING_NOTES === 'true'`.
6. **Zero-Audio Privacy Engineer** — Designs `meeting_notes` schema and `app/actions/meeting-notes.ts` with ZERO audio storage columns (`consent_confirmed = true` CHECK constraint, text transcript/summary/action items only).
7. **Postgres & RLS Engineer** — Authors `supabase/migrations/20261205_phase4_multi_reviews_ai_blog_notes.sql` with strict owner-only RLS policies.
8. **Rate-Limit Engineer** — Protects AI article draft generation and meeting summarization via `consumeRateLimit`.
9. **Migration-Lag Engineer** — Handles `42P01`/`42703`/`PGRST204`/`PGRST205` gracefully everywhere.
10. **Static Analysis Engineer** — Keeps `tsc --noEmit` and `eslint` at 0 errors / 0 warnings.
11. **Automated QA Engineer** — Builds `scripts/verify-phase4-parity.ts` testing equal-prominence normalization, draft-only AI generation, feature flag default OFF, SQL schema audio exclusion, and full compliance scanning.

### Committee Delta — Red Team: Adversarial Security, Policy & Legal Audit (11 Experts)
1. **Review-Gating Hunter** — Audits `lib/multi-reviews.ts`, `MultiPlatformReviewsPanel.tsx`, and `SmartBusinessCardClient.tsx` to verify ZERO rating gates, ZERO "satisfied vs unsatisfied" bifurcations, and strictly equal button dimensions.
2. **Call-Recording Legal & Privacy Red Team** — Flags raw voice/call recording under Egyptian Law No. 151/2020 & telecom interception rules; enforces: (a) feature OFF by default, (b) **audio recording & file storage skipped/excluded** from schema & server actions (only text transcripts entered/confirmed after explicit consent), (c) hard SQL `CHECK (consent_confirmed = true)`, (d) immediate hard delete.
3. **AI Hallucination & Compliance Attacker** — Checks `lib/ai-article-generator.ts` outputs to block discounts, Maps ranking claims, "works on any phone", and unapproved auto-publishing.
4. **Stored XSS & URL Injection Attacker** — Validates all platform review URLs via `validateSafeExternalUrl` (`javascript:` / internal hosts blocked) and renders article markdown safely as plain paragraphs without HTML injection.
5. **Authorization Bypass Attacker** — Tests `publishOwnerArticleAction` and `deleteMeetingNoteAction` against cross-user IDs; blocked by strict `owner_id === user.id` checks and RLS.
6. **Brand Trademark & Star-Imagery Auditor** — Verifies ZERO `GoogleIcon` and ZERO 5-star icons/text (`★★★★★`, `5 نجوم`) across Phase 4.
7. **Feature-Flag Bypass Tester** — Calls `createMeetingNoteAction` when `FEATURE_AI_MEETING_NOTES` is unset; immediately rejected server-side before hitting DB.
8. **Consent Bypass Tester** — Attempts `createMeetingNoteAction` with `consentConfirmed: false` even when flag is ON; rejected at both TS guard and SQL CHECK constraint.
9. **Physical Products & Payments Auditor** — Confirms zero stands/stickers/metal cards/bundles/shop and zero payment changes.
10. **Edge Bundle Compatibility Tester** — Confirms pure fetch/JS compatibility with Next.js 16 + OpenNext.
11. **Git Scope & Deploy Safety Auditor** — Confirms `feature/competitor-parity` only, `main` untouched, zero deploys.

### Committee Epsilon — Final Judge: Release Gate (11 Experts)
1. **Chief Product Judge** — Signs off on Phase 4 items (17–19).
2. **Chief Anti-Gating & Policy Judge** — Signs off on equal-prominence multi-platform review links and mandatory Dashboard policy disclosure.
3. **Chief Editorial & AI Safety Judge** — Signs off on human-in-the-loop Egyptian Arabic AI article drafts (`draft` -> owner approval -> publish).
4. **Chief Privacy & Legal Judge** — Signs off on keeping AI Meeting Notes OFF by default, skipping audio recording/storage, enforcing explicit consent, and guaranteeing hard delete on request.
5. **Chief Security Judge** — Signs off on RLS, rate limits, URL sanitization, and ownership validation.
6. **Chief Brand/HIG Judge** — Signs off on KUWI palette, Egyptian Arabic clarity, RTL discipline, and >=44px targets.
7. **Chief Static-Analysis Judge** — Signs off on clean `tsc --noEmit` and `eslint`.
8. **Chief Regression QA Judge** — Signs off on `verify-phase0` through `verify-phase4` + `verify-loyalty` + `npm run build`.
9. **Chief Cloud Ops Judge** — Verifies migration ordering (`20261201`–`20261205`) and optional env var documentation for the user.
10. **Chief Git/PR Judge** — Signs off on clean atomic commit history and push to `origin/feature/competitor-parity`.
11. **Presiding Chair** — Authorizes final completion report and user apply checklist.

## 15. Phase 4 Decision Matrix (D4.1–D4.6)

| ID | Topic | Chosen Decision | Rejected Alternative | Delta Mitigation | Epsilon Verdict |
|---|---|---|---|---|---|
| **D4.1** | Multi-Platform Reviews | Support `google` (default), `facebook`, `tripadvisor`, `other` with identical UI prominence and free visitor choice. | Rating pre-check or highlighting positive-only paths. | Identical CSS/layout classes for every card + `REVIEW_POLICY_NOTE_AR`. | **APPROVED** |
| **D4.2** | Compliance & Imagery Guard | Neutral UI icon + text label on review buttons; zero `GoogleIcon`, zero 5-star imagery, zero Maps ranking claims. | Displaying 5-star icons or platform logos. | Automated regex assertions in `verify-phase4-parity.ts`. | **APPROVED** |
| **D4.3** | AI Arabic Article Generator | Generates Egyptian Arabic `blog_posts` strictly as `status: 'draft'`; owner edits and clicks Publish before live visibility. | Auto-publishing AI content directly to `/blog`. | Forbidden-claim filter + explicit `"مسودة"` status badge + owner RLS. | **APPROVED** |
| **D4.4** | Meeting Notes Feature Flag | Strictly behind `FEATURE_AI_MEETING_NOTES` / `NEXT_PUBLIC_FEATURE_AI_MEETING_NOTES` (`false` default). | Enabling call notes globally without operator opt-in. | Server actions hard-reject requests whenever flag !== `'true'`. | **APPROVED** |
| **D4.5** | Audio Recording Policy Skip | **Documented Skip:** Audio file recording & audio storage excluded to avoid wiretapping/privacy risk under Egyptian Law 151/2020; accepts text notes/transcripts only after explicit consent. | Capturing/uploading `.webm`/`.wav` call recordings to storage. | Zero audio columns in `meeting_notes` table + `CHECK (consent_confirmed = true)`. | **APPROVED** |
| **D4.6** | Delete on Request | Immediate hard `DELETE` (`deleteMeetingNoteAction`) scoped strictly to `owner_id`. | Soft-delete retaining transcripts indefinitely. | Permanent row deletion + owner-only Supabase RLS. | **APPROVED** |

## 16. Phase 4 Verification Log
- **Step 4.1 (`3018dc2`) — Governance, Migration & Types:** Logged Phase 4 5×11 committees & D4.1–D4.6 in `docs/parity-log.md`, created `supabase/migrations/20261205_phase4_multi_reviews_ai_blog_notes.sql` (strict RLS, `consent_confirmed = true` check constraint, zero audio storage columns), updated `types/smart-cards.ts`.
- **Step 4.2 (`db1533e`) — Equal-Prominence Multi-Platform Review Links:** Created `lib/multi-reviews.ts`, `updateCardReviewLinksAction` in `app/actions/dashboard.ts`, equal-prominence review grid in `SmartBusinessCardClient.tsx`, and `MultiPlatformReviewsPanel.tsx` with mandatory Dashboard anti-gating notice (`REVIEW_POLICY_NOTE_AR`). Zero `GoogleIcon`, zero 5-star imagery, zero gating.
- **Step 4.3 (`e34c38b`) — Egyptian Arabic AI Article Generator:** Created `lib/ai-article-generator.ts` (draft by default + forbidden-claim filter), `app/actions/ai-articles.ts`, `AiArticleStudioPanel.tsx`, and published profile articles display on `/c/[slug]`.
- **Step 4.4 (`09531ce`) — Feature-Flagged AI Call/Meeting Notes (OFF by Default):** Created `lib/meeting-notes.ts` (`isMeetingNotesFeatureEnabled()` strictly `false` default), `app/actions/meeting-notes.ts` (consent check, text-only, immediate permanent delete on request), and `MeetingNotesPanel.tsx` (hidden when flag OFF).
- **Step 4.5 (Final End-to-End Verification & Cloud Push):**
  - `npx tsc --noEmit`: passed (exit code 0)
  - `npx eslint app components lib types scripts --max-warnings 0`: passed (0 errors, 0 warnings)
  - `node scripts/verify-phase4-parity.ts`: passed all unit assertions and 8-file compliance scan (exit code 0)
  - `node scripts/verify-phase3-parity.ts` (25 files), `verify-phase2-parity.ts` (13 files), `verify-phase1-parity.ts` (12 files), `verify-phase0-parity.ts` (8 files), `verify-loyalty.ts` (14 assertions): all passed (exit code 0)
  - `npm run build`: passed Next.js 16.4.6 (Turbopack) full production build (exit code 0)
  - Git Push: pushed all commits on `feature/competitor-parity` to `origin` (`main` untouched, zero deploys, zero payment/physical product changes).

