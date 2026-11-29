# Apple Wallet & Google Wallet Pass Structure Guide (KUWI)

KUWI generates compliant structural payloads for both **Apple Wallet** (`pass.json`) and **Google Wallet** (`GenericClass` / `GenericObject`) via:

- Library: `lib/wallet-pass.ts`
- Download endpoint: `GET /api/wallet/[slug]?provider=apple|google`

> **Important Security Note:** Unsigned `.pkpass` archives and unsigned Google Wallet URLs are rejected by iOS Wallet and Android Google Wallet. KUWI intentionally exports valid JSON structures and **never** forges signatures. Complete the signing steps below when your Apple / Google issuer credentials are provisioned.

---

## 1. Apple Wallet (`.pkpass`) Production Signing Setup

1. **Prerequisites (Apple Developer Program):**
   - Register a Pass Type ID (e.g., `pass.eg.kuwi.smartcard`) in Apple Developer Certificates, Identifiers & Profiles.
   - Generate a Pass Type ID Certificate (`.cer`), export the `.p12` private key + certificate from Keychain Access.
   - Download Apple's **WWDR G4** intermediate certificate.
2. **Environment Variables:**
   ```env
   APPLE_PASS_TYPE_ID=pass.eg.kuwi.smartcard
   APPLE_TEAM_ID=YOUR_10_CHAR_TEAM_ID
   APPLE_PASS_CERT_PEM_BASE64=...
   APPLE_PASS_KEY_PEM_BASE64=...
   APPLE_WWDR_CERT_PEM_BASE64=...
   ```
3. **Bundle Assembly Flow (external signer worker or Node build job):**
   - Start from `buildAppleWalletPassJson(card, origin)` -> save as `pass.json`.
   - Include `icon.png` (29x29), `icon@2x.png` (58x58), `logo.png` (160x50).
   - Compute SHA-1 hashes of every file in the bundle into `manifest.json`.
   - Create a detached PKCS#7 DER signature of `manifest.json` using the Pass Type cert + private key + WWDR intermediate -> save as `signature`.
   - Zip (`pass.json`, `manifest.json`, `signature`, icons) with `Content-Type: application/vnd.apple.pkpass`.

---

## 2. Google Wallet (`GenericObject`) Production JWT Setup

1. **Prerequisites (Google Pay & Wallet Console):**
   - Create a Google Pay & Wallet Issuer account (`GOOGLE_WALLET_ISSUER_ID`).
   - Create a Google Cloud Service Account with the **Google Wallet Object Issuer** role and download its JSON credentials (`client_email` + `private_key`).
2. **Environment Variables:**
   ```env
   GOOGLE_WALLET_ISSUER_ID=3388000000012345678
   GOOGLE_WALLET_SA_CLIENT_EMAIL=wallet-signer@project.iam.gserviceaccount.com
   GOOGLE_WALLET_SA_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
   ```
3. **Signing Flow:**
   - Start from `buildGoogleWalletPassObject(card, origin)`.
   - Construct an RS256 JWT with claims:
     - `iss`: `GOOGLE_WALLET_SA_CLIENT_EMAIL`
     - `aud`: `google`
     - `typ`: `savetowallet`
     - `origins`: `["https://kuwi.eg"]`
     - `payload`: `{ genericClasses: [structure.genericClass], genericObjects: [structure.genericObject] }`
   - Link the user directly to `https://pay.google.com/gp/v/save/<SIGNED_JWT>`.
