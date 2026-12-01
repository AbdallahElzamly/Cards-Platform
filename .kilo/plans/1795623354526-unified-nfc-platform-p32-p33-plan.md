# Plan: Robust Paginated Auth User Email Lookup Repair

## Overview
Implement a robust, paginated Supabase Admin `listUsers` email lookup utility with explicit result states (`found`, `not_found`, `lookup_error`), whitespace/case normalization, bounded page iteration, server-side-only sanitized logging, and safe Arabic error messages across all callers (`app/actions/admin.ts` and `app/actions/dashboard.ts`).

## Detailed Steps & File Plan
1. **Robust Email Lookup Utility (`findAuthUserByEmail` in `app/actions/admin.ts` & dashboard lookup):**
   - Return `{ status: 'found' | 'not_found' | 'lookup_error'; user?: { id: string; email?: string } }`.
   - Normalize input email: `email.trim().toLowerCase()`.
   - Iterate through Supabase `listUsers({ page, perPage: 1000 })` with a bounded page limit (max 10 pages).
   - If page limit is reached without matching, treat as `lookup_error`.
   - Catch all API errors, missing response data, and thrown exceptions as `lookup_error`.
2. **Update Callers (`app/actions/admin.ts`, `app/actions/dashboard.ts`):**
   - Update loyalty creation, owner assignment, and card ownership transfer.
   - Preserve existing missing-account message for genuine `not_found`.
   - Show safe Arabic message for `lookup_error` without exposing raw errors to browser.
3. **Server-Side Sanitized Logging:**
   - Log diagnostic status/code and context server-side only; never log credentials, tokens, env values, full user records, or customer emails.
4. **Mocked Tests & Validation:**
   - Cover first-page match, later-page match, whitespace/case normalization, genuine absence, API failure, thrown exception, malformed response, and page-limit exhaustion.
5. **Plan Finalization:**
   - Call `open_plan` and `plan_exit`.
