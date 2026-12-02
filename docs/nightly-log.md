# KUWI Nightly Improver Log

## 2026-12-02 (`auto/2026-12-02` from `main` @ `a13cb09`)

- **What was done:**
  - Removed remaining `"works on any phone"` (`أي موبايل` / `شغّال على أي موبايل`) claims from `components/marketing/KuwiCardMockup.tsx` (replaced with `"لمسة NFC سريعة أو مسحة QR"` on front and `"بديل QR جاهز بالكاميرا"` on back) and `app/google-reviews/page.tsx` (updated `painPoints` tag/description and FAQ answer in natural Egyptian Arabic for NFC-capable phones + camera-based QR fallback).
  - Improved `components/marketing/KuwiCardMockup.tsx` accessibility: added `aria-live="polite"` on the flip card container, `role="img"` + `aria-hidden="true"` on the decorative NFC wave SVG, and `aria-pressed={side === 'back'}` + keyboard `focus-visible` ring on the flip toggle button while preserving KUWI brand colors (`#7C3AED`, `#C8FF2E`, `#0B0B0F`) and `>= 44px` touch target.
  - Added `scripts/verify-policy-copy.ts` to check 8 marketing pages and components against `"works on any phone"` phrases, marketing `GoogleIcon` usage, 5-star imagery/claims, and Google Maps ranking promises.
- **What was skipped:**
  - `GoogleIcon` in `components/auth/MerchantLoginForm.tsx` and `components/cards/StepByStepCardWizard.tsx` (part of Google OAuth authentication flow — excluded by rule 3).
  - Pricing/plan `slabs` on marketing pages (excluded by rule 3).
  - Items in `docs/parity-log.md` (present only on `feature/competitor-parity` / `sync-latest`, not on `main`).
- **Verification:**
  - `node scripts/verify-policy-copy.ts` — passed (48/48 checks)
  - `node scripts/verify-loyalty.ts` — passed (14/14 checks)
  - `npx tsc --noEmit` — passed (exit 0)
  - `npm run lint` — passed (exit 0)
  - `npm run build` — passed (`next build`, exit 0)
