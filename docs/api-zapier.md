# KUWI Public REST API v1 & Zapier Integration Guide

KUWI provides a rate-limited, owner-scoped REST API and signed outbound webhooks so you can connect your KUWI Smart Card leads, profiles, and analytics directly to **Zapier**, **Make**, **Google Sheets**, or internal CRMs.

---

## 1. Authentication (Bearer API Keys)

Generate an API key from **Dashboard → أدوات النمو → API والـ Webhooks (Zapier)**.

- Keys are prefixed `kuwi_live_...` and shown **once** at creation time.
- KUWI stores only the **SHA-256 hash** (`key_hash`) in `api_keys`.
- Pass your token in every request header:
  ```http
  Authorization: Bearer kuwi_live_your_token_here
  ```
- Rate limit: **120 requests per 15 minutes** per API key (`HTTP 429` if exceeded).

---

## 2. REST Endpoints (`/api/v1/*`)

| Method | Endpoint | Scope | Description |
|---|---|---|---|
| `GET` | `/api/v1/cards` | `cards:read` | Lists your digital profiles, codes, slugs, and public URLs. |
| `GET` | `/api/v1/leads?limit=50&since=ISO` | `leads:read` | Lists captured leads with `lead_score`, `stage`, `tags`, and CRM notes. |
| `POST` | `/api/v1/leads` | `leads:write` | Creates a new lead programmatically on an owned card and triggers webhooks. |
| `GET` | `/api/v1/analytics?range=30d` | `analytics:read` | Returns per-card views, NFC vs QR counts, conversion rate, top cities, and iOS/Android split (zero raw IPs). |

---

## 3. Outbound Webhooks & Zapier Catch Hook

1. In Zapier, choose **Webhooks by Zapier → Catch Hook** and copy the `https://hooks.zapier.com/...` URL.
2. Paste the URL into **Dashboard → أدوات النمو → إضافة Webhook**.
   - Local/private IPs (`localhost`, `127.0.0.1`, `10.*`, `192.168.*`, `169.254.*`) are strictly blocked for SSRF protection.
3. Click **اختبار فوري (Test Ping)** — Zapier receives the flat JSON payload:
   ```json
   {
     "event": "lead.created",
     "timestamp": "2026-11-29T02:45:00.000Z",
     "card_slug": "ahmed-ali",
     "visitor_name": "سارة محمود",
     "visitor_phone": "01012345678",
     "visitor_email": "sara@example.com",
     "source": "nfc",
     "lead_score": 78,
     "stage": "new"
   }
   ```
4. **Signature Verification (`X-KUWI-Signature`):**
   Every webhook includes:
   - `X-KUWI-Timestamp`: ISO-8601 timestamp
   - `X-KUWI-Signature`: `sha256=<HMAC_SHA256(signing_secret, "${timestamp}.${rawBody}")>`
