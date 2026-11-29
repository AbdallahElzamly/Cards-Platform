# KUWI Super Admin Dashboard — 5×11 Expert Committee Audit & Architecture Log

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
