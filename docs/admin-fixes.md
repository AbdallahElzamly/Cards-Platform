# KUWI Customer Dashboard UI Audit & Architecture Decisions (`fix/customer-ui`)

## Customer Dashboard UI Fixes — Card Type Separation & Apple iOS Switches (`fix/customer-ui`)

### Scope & Hard Constraints
- Branch: `fix/customer-ui` branched from `main` (`a13cb09`) — small atomic commits, **PR only — never deploy, never touch `main`, payments, or pricing**.
- Brand & Apple HIG (`toggles.md`, `right-to-left.md`, `layout.md`): `#0B0B0F` canvas, `#13131A` surfaces, `#7C3AED` primary, `#C8FF2E` accent lime, white text, `Thamanyah Sans`, RTL-first, clean minimal Apple spacing, `44px+` tap targets, mobile `390px`.
- Rules: no review gating, no Google logo, no 5-star imagery, no discounts.

---

### 1. Builder Proposals (Committees Alpha, Beta, Gamma — 11 Experts Each)

#### Committee Alpha — Card Type Capabilities & Security Model (11 Experts)
- Define a single shared pure TypeScript capability helper `lib/card-type.ts`:
  - `isGoogleReviewCard(product)`: strictly `product === 'review'`.
  - `isPersonalCard(product)`: `product === 'business' || !product`.
  - `getCardTypeMeta(product)`: explicit Arabic labels (`كارت شخصي / أعمال`, `كارت تقييم جوجل`, `كارت ولاء مطاعم`) and semantic styling tokens.
  - `sanitizeVisibleFieldsForCardType(fields, product)`: removes `google_review_url` whenever `!isGoogleReviewCard(product)`.
- Enforce strict separation in the backend (`app/actions/dashboard.ts`), public redirect (`/q/[code]`), public profile (`/c/[slug]` + `SmartBusinessCardClient`), AND Admin creation/table (`app/actions/admin.ts`, `AdminBatchDashboard.tsx`).

#### Committee Beta — Apple iOS Switch UX (`toggles.md` & `right-to-left.md`) (11 Experts)
- Create a single reusable accessible component `components/ui/KuwiSwitch.tsx`:
  - `role="switch"`, `aria-checked`, `aria-label`, keyboard Enter/Space support via native `<button type="button">`, crisp `focus-visible:ring-2 focus-visible:ring-[#C8FF2E]`.
  - Track: `w-[52px] h-[30px] rounded-full p-[3px]` — **On = `#C8FF2E`**; **Off = `#3A3A4A` dark grey**.
  - Knob: `w-[24px] h-[24px] rounded-full bg-white` sliding smoothly with `transition-transform duration-200 ease-out`.
  - **RTL direction:** In `dir="rtl"`, On slides the knob to the natural RTL leading/active side (`-translate-x-[22px]` vs `translate-x-0`), while the row label stays on the opposite side with **zero `"tap me"` hint text**.
  - Row container & compact toggle button enforce **`min-h-[44px]`** tap area.
  - Trigger light tactile feedback via `navigator.vibrate(10)` when supported.

#### Committee Gamma — Customer Dashboard Cleanup & Instant-Apply Flow (11 Experts)
- Hide all Google review UI across `UnifiedClientDashboard.tsx` (Overview card, Edit section, Privacy field row & redirect switch) on non-`review` cards (`business` personal cards, loyalty cards).
- Replace every `"ظاهر"` / `"مخفي"` pill in Privacy (and Quick Privacy drawer) and every `"إخفاء"` / `"إظهار"` text button in Edit with `<KuwiSwitch>`, preserving instant-apply server persistence + confirmation toast.
- Also hide non-applicable features cleanly (e.g. fleet custody card controls only appear on company fleet cards; Google review tools only appear on `review` cards).

---

### 2. Red-Team Attack (Committee Delta — 11 Experts)

| # | Concrete Attack Vector | Mitigation Required by Delta |
|---|---|---|
| D1 | **Backend Bypass via Crafted FormData/Action Calls:** A personal-card user submits `google_review_url` or calls `updateCardGoogleReviewAction` directly even though UI hides it | `updateCardGoogleReviewAction` rejects non-`review` cards; `updateBusinessCardProfileAction` checks `isGoogleReviewCard(card.product)` and strips/ignores `google_review_url` & `tap_opens_google_review` from FormData and `social_links`. |
| D2 | **Legacy `review_url` Data Leakage:** Older personal `business` cards created before separation may still have stale `google_review_url` or `tap_opens_google_review: true` in `business_cards` JSON | Gate `/q/[code]` redirect AND `SmartBusinessCardClient` public review button on `isGoogleReviewCard(card.product)` — never redirect or render Google review buttons on personal cards. |
| D3 | **Rapid Toggle Stale State / Race Condition:** User taps 3 iOS switches quickly in succession on Privacy/Edit and the second response overwrites the first optimistic update | Keep `visibleFieldsRef` updated synchronously before `startTransition` and persist each instantaneous toggle cleanly with crisp confirmation toast feedback. |
| D4 | **RTL Switch Direction & `390px` Mobile Fit:** Translating a switch the wrong direction on `dir="rtl"` confuses On vs Off; putting switches + long labels in cramped columns causes wrapping/clipping on `390px` | Explicitly test `dir="rtl"` knob translation & computed track background (`#C8FF2E` vs dark grey) and 1-column mobile / 2-column tablet grid at `390px` with `min-h-[44px]` tap targets and zero overflow. |
| D5 | **Policy Compliance:** Any leftover "Google logo", "5 stars", discounts, or review gating language | Enforce static verification test checking all modified files and inspect `390px` screenshots for review cards as well as personal cards. |

---

### 3. Final Decision (Committee Epsilon — 11 Experts)

Approved the unified implementation plan across 5 atomic commits on `fix/customer-ui`:
1. `docs(dashboard)`: governance audit log (`docs/admin-fixes.md`).
2. `feat(dashboard)`: `lib/card-type.ts` + server & public route enforcement (`app/actions/dashboard.ts`, `app/q/[code]/page.tsx`, `app/c/[slug]/page.tsx`, `SmartBusinessCardClient.tsx`).
3. `feat(admin)`: explicit card type selector on individual card creation + type badge in admin table (`app/actions/admin.ts`, `AdminBatchDashboard.tsx`).
4. `feat(dashboard)`: accessible RTL `<KuwiSwitch>` + full `UnifiedClientDashboard.tsx` separation & switch upgrade.
5. `test(dashboard)`: automated verification script (`scripts/test-customer-ui.mjs`), ESLint, `tsc --noEmit`, `next build`, and `390×844` mobile screenshots for personal Privacy, personal Edit, and review card Privacy.
