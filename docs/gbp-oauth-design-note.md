# Design Note: Google Business Profile (GBP) OAuth 2.0 Review Replies (Future Phase)

## Current State (Phase B — Read-Only)
- KUWI currently reads public business rating, review count, and up to 5 recent reviews **read-only** via the official **Google Places API v1** using a server-side `GOOGLE_PLACES_API_KEY` (cached in `card_place_reviews_cache`, 6h TTL, daily quota guarded).
- **Google Places API does not support posting replies** to reviews.
- Direct replying from the KUWI platform is intentionally **disabled** behind a placeholder button (`الرد على التقييمات من المنصة — قريباً (GBP OAuth)`).

## Future Architecture for Live Replies (GBP OAuth 2.0)
1. **Google Cloud & API Access**:
   - Enable **Google Business Profile API** (`mybusinessaccountmanagement.googleapis.com` + `mybusiness.googleapis.com` v4 reviews endpoint) and complete Google's GBP API access review.
2. **OAuth 2.0 Flow**:
   - Scope: `https://www.googleapis.com/auth/business.manage` (offline access + `prompt=consent` for refresh token).
   - Store encrypted `access_token`, `refresh_token`, `token_expires_at`, and verified `gbp_account_id` / `gbp_location_id` in a client-denied table (`gbp_oauth_connections`) encrypted with AES-256-GCM / KMS (never exposed to browser).
3. **Location Ownership Verification**:
   - Merchant selects their verified GBP location after OAuth consent; KUWI checks that the GBP location's `metadata.placeId` matches `cards.google_place_id` before enabling reply actions.
4. **Human-in-the-Loop & Audit Trail**:
   - Reuse existing `review_reply_drafts` approval flow: merchant reviews/edits draft → clicks "Publish Reply" → server calls `PUT https://mybusiness.googleapis.com/v4/accounts/{accountId}/locations/{locationId}/reviews/{reviewId}/reply`.
   - Rate-limit publish calls per card and log every published reply (`published_at`, `published_by`, `review_id`) for compliance.
5. **Policy Guardrails**:
   - Never auto-post AI replies without explicit merchant click; never gate reviews or incentivize positive ratings.
