# KUWI Super Admin Dashboard & Customer UI — 5×11 Expert Committee Audit & Architecture Log

## Part 1 — Super Admin Dashboard (`fix/admin-dashboard`)

**Branch:** `fix/admin-dashboard` (branched from `main`)  
**Release Mode:** PR Only — Zero deployments, zero changes to `main`, zero changes to pricing or payments.  
**Brand Tokens:** `#0B0B0F` (Obsidian canvas), `#13131A` (flat surface), `#1B1B26` (elevated control), `#7C3AED` (Electric Violet primary), `#C8FF2E` (Electric Lime accent), `#FFFFFF` / `#C8C8D6` / `#9A9AB0` text hierarchy, `Thamanyah Sans` font, RTL-first.

---

## 1. Problems Identified (From Founder Phone Screenshot & Code Audit)

1. **Broken Brand Identity:** `/admin` used generic light-mode `#FAFAFA`, `#FFFFFF`, `neutral-950`, and `#181818` surfaces across all tabs instead of KUWI's dark obsidian/violet/lime Apple-clean system.
2. **Missing Card Deletion & Auditability:** Super Admins had no way to delete duplicate/test/mistaken cards (single or bulk), no confirmation showing customer/tap risk, no 10-second Undo safety net, no Trash restore/permanent delete workflow, and no audit log or RLS delete lock.
3. **Unreadable Filter & Input Contrast:** `input` and `select` elements across Inventory, Loyalty, Companies, and Individual provisioning relied on unstyled `bg-neutral-50` or browser defaults in a `.dark` root (`html.dark` / `globals.css`), producing low-contrast / white-on-light text and invisible `<option>` dropdowns.
4. **No Sorting or Scale Controls:** The cards inventory table had no clickable column sorting, no URL-persisted query state, and fetched a hard `.limit(500)` cap with no pagination or virtualized windowing for thousands of cards.
5. **Unusable Mobile Table (`390px`):** Horizontal table overflow cramped buttons, small 36px tap targets violated Apple HIG (`44px+`), and details/link actions lacked clear Arabic labels.

---

## 2. 5-Committee × 11-Expert Deliberation Log

Each committee comprises the 11 specialists defined in `.agents/rules/five-committees-nine-experts.md` (System Designer, Product Owner, UX Designer, UI Designer, Next.js 16/Supabase Web Dev, CRO Expert, Conversion Copywriter, Landing Specialist, Hormozi Strategist, Cybersecurity Red-Teamer, QA Release Lead).

### Committee Proposals (Builders: Alpha, Beta, Gamma)

- **Committee Alpha (System & Schema First):**
  - Introduce soft-delete columns (`deleted_at`, `deleted_by`) on `public.cards` plus `public.admin_audit_logs`, chunked 1,000-row fetches in `getAdminDashboardData`, and strict `getAdminUser()` server gates + Postgres RLS denying non-service-role deletes.
  - Replace hardcoded light classes in `AdminBatchDashboard.tsx` and `AdminLoyaltyPanel.tsx` with `#0B0B0F` / `#13131A` flat architectural surfaces and `.kuwi-input` dark tokens.
- **Committee Beta (UX, Accessibility & Mobile Ergonomics):**
  - Split Inventory into Active (`الكروت النشطة`) and Trash (`سلة المحذوفات`) views, build a dedicated `AdminDeleteModal` displaying card code/owner and explicit customer/tap risk warnings, trigger a 10-second live-countdown Undo toast after soft-delete, and enforce `min-h-[44px]` touch targets + WCAG AA dark contrast (`#FFFFFF` on `#13131A` / `#1B1B26`, `#9A9AB0` placeholders >= 4.5:1) including native `<option>` backgrounds.
  - Render dedicated stacked mobile cards (`md:hidden`) at `390px` with clearly labeled buttons (`فتح التفاصيل`, `نسخ الرابط`, `رابط التفعيل`, `حذف الكارت`) while keeping a sticky-first-column desktop table (`hidden md:block`).
- **Committee Gamma (URL State, Sortability & Scale):**
  - Extract a pure TypeScript engine (`lib/admin-cards-query.ts`) handling URL-synced state (`tab`, `view`, `q`, `status`, `product`, `batch`, `sort`, `dir`, `page`, `pageSize`), multi-column asc/desc sorting on every column, search/filter composition, and configurable pagination (`25` / `50` / `100` per page) tested to thousands of records without layout lag.

### Committee Delta (11-Expert Red-Team Critique)

1. **Security & Data Destruction Risks:**
   - *Attack:* Without restricting `permanentlyDeleteCardsAction` to already-trashed rows (`.not('deleted_at', 'is', null)`), a forged client call could bypass soft-delete and wipe live customer cards irreversibly.
   - *Attack:* Pre-migration safety — if the code runs before the founder executes SQL migration `20261202_admin_soft_delete_and_audit.sql` on hosted Supabase, queries hardcoding `.select('deleted_at')` or `.is('deleted_at', null)` would crash `/admin` and public `/q/[code]` scans with Postgres `42703`.
   - *Attack:* Public NFC/QR taps (`/q/[code]`), public card pages (`/c/[slug]`), and client `/dashboard` could still serve a soft-deleted card unless filtered consistently, and RLS policies on `cards` / `business_cards` must block `owner` updates once `deleted_at IS NOT NULL`.
2. **UI & Contrast Risks:**
   - *Attack:* Browser `<select>` option menus on Windows/Chrome inherit transparent/light backgrounds unless styled explicitly with `select option { background-color: #13131A; color: #FFFFFF; }`.
   - *Attack:* Overusing heavy dark shadows behind text or thick borders violates Apple clean minimal hierarchy; surfaces must rely on subtle `1px border-white/10` separation.
   - *Attack:* Putting `?tab=` in `key={params.tab}` on `<AdminBatchDashboard>` in `app/admin/page.tsx` remounts state unexpectedly when changing URL query parameters.
3. **Compliance & Scope Guardrails:**
   - *Attack:* Ensure no changes touch payment/pricing logic, and confirm zero review-gating copy, zero Google logo marks, zero 5-star imagery, and zero discounts are introduced anywhere in admin labels or templates.

### Committee Epsilon (Final Judge Binding Verdict)

Approve and merge Alpha + Beta + Gamma while resolving every Delta red-team finding:

1. **Graceful Pre-Migration Compatibility + Hard RLS Migration:**
   - Write [supabase/migrations/20261202_admin_soft_delete_and_audit.sql](../supabase/migrations/20261202_admin_soft_delete_and_audit.sql) with `deleted_at`, `deleted_by`, indexes, `admin_audit_logs`, and strict `deleted_at IS NULL` + `REVOKE DELETE` RLS rules.
   - Use `select('*')` and runtime existence checks (`schemaReady.softDelete`, `schemaReady.auditLog`) so `/admin`, `/q/[code]`, `/c/[slug]`, and `/dashboard` never crash even before SQL migration execution, while displaying a clear pre-migration admin notice and safely refusing soft-delete until the migration is applied.
2. **Two-Step Safe Deletion + 10s Undo + Audit Trail:**
   - Single and bulk soft-delete require modal confirmation listing card code/owner/name and surfacing amber/rose customer-impact warnings whenever `(scan_count > 0 || owner_id || business_card || status === 'active')`.
   - Soft-delete sets `deleted_at` + `deleted_by`, shows a 10-second `تراجع (Undo)` toast calling `restoreCardsAction`, and logs every soft-delete, restore, and permanent delete (Trash-only `.not('deleted_at', 'is', null)`) in `admin_audit_logs`.
3. **Full KUWI Dark Rebrand + Contrast + URL-Synced Scale:**
   - Rebrand ALL 5 admin tabs (`overview`, `loyalty`, `companies`, `individuals`, `inventory`) to `#0B0B0F` / `#13131A` / `#7C3AED` / `#C8FF2E` with `Thamanyah Sans` and WCAG AA inputs/selects.
   - Persist `tab`, `view`, `q`, `status`, `product`, `batch`, `sort`, `dir`, `page`, `pageSize` in URL query parameters (`router.replace(..., { scroll: false })`) with sticky RTL first column on desktop, sortable headers on every column, pagination (`25`/`50`/`100`), and 390px mobile cards.

---

## 3. Risks & Operational Prerequisites

- **Database Migration Prerequisite:** Before soft-delete, Trash restore, permanent delete, and audit logging become active in production Supabase, an admin must run `supabase/migrations/20261202_admin_soft_delete_and_audit.sql` in Supabase SQL Editor. Until applied, `/admin` continues working safely in read/create/edit mode and displays a non-blocking banner reminding the owner to apply the migration when attempting deletion.
- **No Production Deploy / PR Only:** All work resides strictly on branch `fix/admin-dashboard` created from `main`. `main` and live Cloudflare Workers remain untouched pending founder review.


---

## Part 2 — Super Admin Command Center Visual Dashboard (Analytics & Interactive Charts)

### Scope & Hard Constraints
- Branch: `fix/admin-dashboard` (atomic commits, PR only, **never deploy**, **never touch `main`**, **no changes to payments or pricing**, **never mutate existing customer data**).
- Brand & Apple HIG: `#0B0B0F` canvas, `#13131A` flat architectural surfaces, `#1B1B26` interactive surface, `#7C3AED` primary violet, `#C8FF2E` electric lime accent, pure white / `#C8C8D6` / `#9A9AB0` AA+ contrast ink, `Thamanyah Sans`, RTL-first, zero heavy shadows behind text, zero thick strokes (`<= 2px`), `44px+` touch targets on mobile (`390px`), friendly Egyptian colloquial Arabic copy and tooltips.

---

## Part 3 — Customer Dashboard UI Fixes (`fix/customer-ui`)

### Scope & Hard Constraints
- Branch: `fix/customer-ui` branched from `main` (`a13cb09`) — small atomic commits, **PR only — never deploy, never touch `main`, payments, or pricing**.
- Brand & Apple HIG (`toggles.md`, `right-to-left.md`, `layout.md`): `#0B0B0F` canvas, `#13131A` surfaces, `#7C3AED` primary, `#C8FF2E` accent lime, white text, `Thamanyah Sans`, RTL-first, clean minimal Apple spacing, `44px+` tap targets, mobile `390px`.
- Rules: no review gating, no Google logo, no 5-star imagery, no discounts.

---

### 1. Builder Proposals (Committees Alpha, Beta, Gamma — 11 Experts Each)

- Pre-migration fallback query path in `app/actions/admin.ts` if `20261203` SQL RPC hasn't been executed yet in a target environment.

#### Customer UI — Committees Alpha, Beta, Gamma (11 Experts Each)
- Define `lib/card-type.ts` (`isGoogleReviewCard`, `isPersonalCard`, `getCardTypeMeta`, `sanitizeVisibleFieldsForCardType`) and enforce strict separation in backend actions, `/q/[code]`, `/c/[slug]`, `SmartBusinessCardClient`, and Admin creation/table.
- Create accessible RTL `<KuwiSwitch>` (`components/ui/KuwiSwitch.tsx`) with `min-h-[44px]` tap targets, `#C8FF2E` active track, `-translate-x-[22px]` in RTL, and `navigator.vibrate(10)` feedback.
- Hide Google review UI on non-`review` cards and upgrade all Privacy/Edit toggles in `UnifiedClientDashboard.tsx` to `<KuwiSwitch>`.

---

### 2. Red-Team Attack (Committee Delta — 11 Experts)

| # | Concrete Attack Vector | Mitigation Required by Delta |
|---|---|---|
| D1 | **PII / Raw IP Leakage** in city or activity queries (`loyalty_visits.ip_hash`, `rate_limit_events.actor_key`, arbitrary JSONB keys) | SQL RPC & TS normalizer strictly select ONLY aggregated `(city, country, count)` — zero IPs, hashes, or emails in analytics payloads; `normalizeAnalyticsPayload` whitelists every field. |
| D2 | **Cache Auth Bypass & Direct Client RPC Invocation** (`SECURITY DEFINER` RPC callable by `anon`/`authenticated` or cache hit bypassing auth check) | `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated` in SQL; grant ONLY to `service_role, postgres`. In Server Actions, `await getAdminUser()` runs **first before any cache read**. |
| D3 | **Full-Table Browser Payload Regression** (`getAdminDashboardData()` still calls `fetchAllCardsChunked()` shipping thousands of rows on page load) | Replace `fetchAllCardsChunked` in `getAdminDashboardData()` with `getAdminCardsPageAction` returning only 1 page (25–100 rows), and move CSV export server-side (`exportAdminCardsCsvAction`). |
| D4 | **Bundle Bloat & React 19 Compatibility** (installing heavy SVG/d3 libraries inflating bundle or failing peer deps) | Install `chart.js` with explicit tree-shaken controller registration in `lib/chart-setup.ts`, dynamically destroying `Chart` instances cleanly on effect cleanup. |
| D5 | **390px Mobile Clipping & Unreadable Labels** (tiny donut slices untappable on touch screens, long Arabic shop/batch labels overflowing canvas, out-of-bounds tooltips) | Pair clickable donuts & bars with `min-h-[44px]` accessible legend/filter buttons, truncate canvas tick labels to 16 chars while showing full label in tooltip, use `2-column` KPI grid on `390px`, enforce zero horizontal overflow. |
| D6 | **Division-by-Zero & Pre-Migration Runtime Crash** (`previous === 0` producing `NaN%`, missing `card_order_requests` or un-migrated RPC crashing `/admin`) | Use `computePeriodDelta` deterministic branches, guard optional tables with `to_regclass(...) IS NOT NULL` in SQL, and fallback cleanly to bounded server aggregation if `42883` / `PGRST202` occurs. |
| C-D1 | **Backend Bypass via Crafted FormData/Action Calls:** A personal-card user submits `google_review_url` or calls `updateCardGoogleReviewAction` directly even though UI hides it | `updateCardGoogleReviewAction` rejects non-`review` cards; `updateBusinessCardProfileAction` checks `isGoogleReviewCard(card.product)` and strips/ignores `google_review_url` & `tap_opens_google_review` from FormData and `social_links`. |
| C-D2 | **Legacy `review_url` Data Leakage:** Older personal `business` cards created before separation may still have stale `google_review_url` or `tap_opens_google_review: true` in `business_cards` JSON | Gate `/q/[code]` redirect AND `SmartBusinessCardClient` public review button on `isGoogleReviewCard(card.product)` — never redirect or render Google review buttons on personal cards. |
| C-D3 | **Rapid Toggle Stale State / Race Condition:** User taps 3 iOS switches quickly in succession on Privacy/Edit and the second response overwrites the first optimistic update | Keep `visibleFieldsRef` updated synchronously before `startTransition` and persist each instantaneous toggle cleanly with crisp confirmation toast feedback. |
| C-D4 | **RTL Switch Direction & `390px` Mobile Fit:** Translating a switch the wrong direction on `dir="rtl"` confuses On vs Off; putting switches + long labels in cramped columns causes wrapping/clipping on `390px` | Explicitly test `dir="rtl"` knob translation & computed track background (`#C8FF2E` vs dark grey) and 1-column mobile / 2-column tablet grid at `390px` with `min-h-[44px]` tap targets and zero overflow. |
| C-D5 | **Policy Compliance:** Any leftover "Google logo", "5 stars", discounts, or review gating language | Enforce static verification test checking all modified files and inspect `390px` screenshots for review cards as well as personal cards. |

---

### 3. Final Decision (Committee Epsilon — 11 Experts)

Adopted both merged architectures with all Delta mitigations as strict merge gates:
- **Admin Command Center:** `supabase/migrations/20261203_admin_command_center_analytics.sql`, `lib/admin-analytics.ts`, `lib/admin-cards-query.ts`, `lib/chart-setup.ts`, `components/admin/charts/*`.
- **Customer UI Separation & Switches:** `lib/card-type.ts`, `components/ui/KuwiSwitch.tsx`, `UnifiedClientDashboard.tsx`, `SmartBusinessCardClient.tsx`.
