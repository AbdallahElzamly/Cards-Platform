# KUWI v2 — Architecture Breakdown & Miro-Style Click-by-Click Flowchart

## 1. System Architecture Breakdown

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Edge & Hosting** | Cloudflare Workers (`@opennextjs/cloudflare`) + `wrangler.jsonc` | Edge SSR, geo headers (`cf-ipcity`, `cf-region`, `cf-ipcountry`), static assets, zero-GPS scan metadata |
| **Frontend & Routing** | Next.js 16 App Router (`app/`), React 19, Tailwind v4, Rubik + Thamanyah Sans | Egyptian Arabic RTL mobile-first UI (360px+), KUWI colors (`#0B0B0F`, `#7C3AED`, `#C8FF2E`, `#FFFFFF`) |
| **Session & Auth Guard** | `proxy.ts` + `@supabase/ssr` (`lib/supabase/server.ts`) | Cookie session refresh, route protection (`/dashboard/loyalty/*`), Super-Admin check (`lib/admin-auth.ts`) |
| **Database & Strict RLS** | Supabase PostgreSQL (`supabase/migrations/`) + `lib/supabase-admin.ts` | Stateless `service_role` admin client per request; strict `owner_id = auth.uid()` SELECT RLS; writes revoked from `anon`/`authenticated` on sensitive tables |
| **Permanent NFC/QR Gateway** | `/q/[code]` and `/c/[slug]` | Permanent physical chip/QR URLs; all target routing & tracking happen server-side without reprinting |
| **External Integrations** | `lib/google-maps-resolver.ts`, `lib/google-places-reviews.ts` | SSRF-safe `maps.app.goo.gl` resolver + Places API v1 read-only reviews (6h DB cache, daily quota guard); disabled GBP OAuth placeholder |
| **Rate Limiting & Crypto** | `lib/rate-limit.ts` (`rate_limit_events`), `lib/activation-codes.ts` | HMAC-SHA256 single-use secret activation codes + distributed Workers-safe rate limiting |

---

## 2. Miro-Style Click-by-Click Flowcharts (Every Page & Every Button)

### Flow 1: Public Sales & Onboarding Pages (`/`, `/individuals`, `/business`, `/google-reviews`, `/free`, `/auth/login`, `/privacy`, `/terms`)

```mermaid
flowchart LR
  Nav["SiteNavbar (Top Bar & Mobile Menu)"]
  Home["/ (Landing Page)"]
  Ind["/individuals"]
  Biz["/business"]
  GRev["/google-reviews"]
  Free["/free (Free Profile Builder)"]
  Login["/auth/login"]
  Priv["/privacy"]
  Terms["/terms"]
  Dash["/dashboard"]
  Admin["/admin"]

  Nav -->|"Click: الأفراد"| Ind
  Nav -->|"Click: الشركات"| Biz
  Nav -->|"Click: تقييمات جوجل"| GRev
  Nav -->|"Click: دخول"| Login
  Nav -->|"Click: اعمل بروفايلك المجاني"| Free
  Nav -->|"Click: لوحة التحكم (if logged in)"| Dash

  Home -->|"Click: Hero CTA / اعمل بروفايلك المجاني"| Free
  Home -->|"Click: شوف باقات الأفراد"| Ind
  Home -->|"Click: شوف حلول الشركات"| Biz
  Home -->|"Click: شوف كارت التقييمات"| GRev

  Free -->|"Submit: createFreeDigitalProfileAction()"| Dash
  Login -->|"Submit: Sign In (Email/Pass)"| Dash
  Login -->|"Submit: Super-Admin Sign In"| Admin
  Home -->|"Footer Links: الخصوصية / الشروط"| Priv
  Home -->|"Footer Links: الشروط والأحكام"| Terms
```

---

### Flow 2: Physical NFC / QR Scan, Activation & Personal Card (`/q/[code]`, `/activate/[code]`, `/c/[slug]`)

```mermaid
flowchart TD
  Scan["Physical NFC Tap or QR Scan: /q/CODE?src=nfc|qr"]
  Record["recordCardScan(): cf-ipcity, cf-region, cf-ipcountry, device, source -> DB scans"]
  CheckStatus{"Card Status?"}
  Suspended["Render: الكارت موقوف مؤقتاً"]
  Lost["Redirect /c/slug?lost=true OR Lost Notice"]
  Unclaimed["Redirect -> /activate/CODE"]
  CheckProd{"Card Product?"}
  ReviewEmpty{"target_url set?"}
  ReviewGo["307 Redirect -> External Google Review / writereview URL"]
  BizGo["307 Redirect -> /c/slug?counted=1"]
  LoyaltyGo["307 Redirect -> /l/slug (code kept intact)"]

  Scan --> Record --> CheckStatus
  CheckStatus -->|suspended| Suspended
  CheckStatus -->|lost| Lost
  CheckStatus -->|unclaimed| Unclaimed
  CheckStatus -->|active| CheckProd
  CheckProd -->|review| ReviewEmpty
  ReviewEmpty -->|No| Unclaimed
  ReviewEmpty -->|Yes| ReviewGo
  CheckProd -->|business| BizGo
  CheckProd -->|loyalty| LoyaltyGo

  subgraph Activate["/activate/CODE (First-Open Setup)"]
    A1["Enter Secret Code (KW-XXXX-XXXX) + Paste Google Maps Link"]
    A2["Click: معاينة اسم المكان -> previewGoogleReviewSetupAction()"]
    A3["Shows Place Name + writereview URL Preview"]
    A4["Click: تأكيد وربط الكارت -> confirmGoogleReviewSetupAction()"]
    A5["Atomic Consume Code + Update cards + Capture Baseline Snapshot -> /dashboard"]
    A1 --> A2 --> A3 --> A4 --> A5
  end
  Unclaimed --> A1

  subgraph PublicCard["/c/slug (Personal / Business Card)"]
    C1["Click: حفظ جهة الاتصال"]
    C2["Opens OptionalLeadSaveSheet"]
    C3["Click: حفظ الرقم مباشرة (تخطي) -> Instant .vcf Download"]
    C4["Click: إرسال وحفظ -> submitCardLeadAction() -> card_leads -> .vcf Download"]
    C5["Click: واتساب / اتصال / رابط تقييم -> /api/card-event -> External App"]
    C1 --> C2
    C2 -->|Skip| C3
    C2 -->|Optional Form| C4
    PublicCard --> C5
  end
  BizGo --> PublicCard
```

---

### Flow 3: Client Dashboard, Company Portal & 21-Day Course (`/dashboard`, `/dashboard/course`, `/org/[slug]`)

```mermaid
flowchart LR
  DPage["/dashboard (UnifiedClientDashboard)"]
  DCourse["/dashboard/course (Standalone Dark Course + Card Switcher + Syllabus Fallback)"]
  Org["/org/slug (Company Fleet Portal)"]

  TabOver["Tab: نظرة عامة (Overview)"]
  TabEdit["Tab: تعديل الكارت (Edit)"]
  TabPriv["Tab: الخصوصية والفقدان (Privacy)"]
  TabQR["Tab: QR والمشاركة"]
  TabLeads["Tab: العملاء (Leads CRM)"]
  TabGrowth["Tab: أدوات النمو"]
  TabCourse["Tab: تحدي 21 يوم (Course & KPIs)"]
  TabComp["Tab: أسطول الشركة (Companies)"]

  DPage --> TabOver & TabEdit & TabPriv & TabQR & TabLeads & TabGrowth & TabCourse & TabComp
  DCourse --> TabCourse

  TabOver -->|"PerCardAnalyticsPanel"| DailyGeo["Daily Scans Chart + City/Region List"]
  TabOver -->|"GoogleReviewsOverviewPanel: Click تحديث القراءة"| RefreshRev["getCardGoogleReviewsOverviewAction(true) -> Places API Cache"]
  TabOver -->|"Disabled Button: الرد على التقييمات (GBP OAuth)"| GbpNote["Collapsible OAuth 2.0 Design Note"]

  TabEdit -->|"Review Card: Click فحص ومعاينة"| PreviewTarget["previewMerchantMapsLinkAction()"]
  TabEdit -->|"Review Card: Click حفظ الوجهة"| SaveTarget["updateReviewCardTargetUrlAction() -> card_target_changes + target_change_count++"]
  TabEdit -->|"Business Card: Submit Form"| SaveBiz["updateBusinessCardAction() -> business_cards"]

  TabPriv -->|"Click: نشطة / مفقودة (Lost Mode)"| LostAct["updateCardStatusModeAction()"]
  TabPriv -->|"Click: الإبلاغ عن كارت تالف -> Modal Submit"| BrokenAct["reportBrokenCardAction() -> card_fault_reports"]

  TabCourse -->|"Click: تحديد كمشاهد (Day 1..21)"| LessonAct["toggleCourseLessonWatchedAction() -> course_lesson_progress"]
  TabCourse -->|"Click: تم التطبيق اليوم ✓"| DailyAct["logDailyApplyAction() -> challenge_daily_logs"]
  TabCourse -->|"Submit: حفظ سجل الأسبوع"| WeeklyAct["logWeeklyPhotoUpdateAction() -> challenge_weekly_photo_logs"]
  TabCourse -->|"Submit: إرسال فيديو الإرجاع"| VideoAct["submitReturnVideoAction() -> challenge_return_videos"]

  TabComp -->|"Click: فتح بوابة الشركة"| Org
```

---

### Flow 4: Super-Admin Command Center (`/admin`)

```mermaid
flowchart LR
  Admin["/admin (Dark KUWI Command Center — AdminBatchDashboard)"]
  T1["Tab: نظرة عامة (Sparklines + Area Chart + Donuts + Geo Rank + Cross-Filtered Table)"]
  T1B["Tab: الميجا ماتريكس (Phase D)"]
  T2["Tab: الشركات والأسطول"]
  T3["Tab: تجهيز كارت فردي"]
  T4["Tab: جميع الكروت والدفعات"]
  T5["Tab: بلاغات الأعطال"]
  T6["Tab: سجل التغييرات والخريطة"]
  T7["Tab: تقييمات العملاء"]
  T8["Tab: تحدي 21 يوم"]

  Admin --> T1 & T1B & T2 & T3 & T4 & T5 & T6 & T7 & T8

  T4 -->|"Click: توليد الدفعة"| GenBatch["generateBatchAction() -> cards + card_activation_codes -> Once-Only CSV Modal"]
  T4 -->|"Click: تخصيص / نقل ملكية"| AssignOwner["adminTransferCardOwnerAction(createIfMissing) -> cards.owner_id"]
  T4 -->|"Click: تعديل الوجهة"| OverrideTarget["adminOverrideCardTargetAction() -> cards + card_target_changes"]
  T4 -->|"Click: قفل / مقفول 🔒"| LockCard["adminToggleCardLockAction() -> cards.target_locked"]
  T4 -->|"Click: إعادة ضبط"| ResetCard["adminResetCardAction() -> unclaimed + new secret code + clear cache/baseline"]

  T5 -->|"Change Status + Note"| UpdateFault["adminUpdateFaultReportStatusAction() -> card_fault_reports"]
  T6 -->|"View Only"| AuditView["Global card_target_changes + 14d Daily Scans + City/Region Map List"]
  T7 -->|"Click: تحديث القراءة"| AdminRefresh["adminRefreshClientReviewsAction() -> Places Cache"]
  T7 -->|"Submit: حفظ خط الأساس"| SetBase["adminSetBaselineManualAction() -> card_review_baselines"]
  T8 -->|"Change Plan / Status / Payout"| UpsertPlan["adminUpsertChallengeEnrollmentAction() -> challenge_enrollments"]
  T8 -->|"Click: اعتماد / رفض الفيديو"| VerifyVid["adminVerifyReturnVideoAction() -> challenge_return_videos"]
  T1B -->|"Toggle On/Off/Inherit or Assign Role"| MatrixAct["adminSetFeatureOverrideAction / AssignTemplate -> UnifiedClientDashboard + Server Guards"]
```

---

### Flow 5: Phase D Permission Mega Matrix & Feature Gating (`/admin?tab=matrix` -> `/dashboard`)

```mermaid
flowchart LR
  SA["Founder / Super-Admin (/admin?tab=matrix)"]
  P1["Scope 1: Product Paywall (personal / business / company_fleet / review / loyalty)"]
  P2["Scope 2: Package Templates (8 seeded + Custom)"]
  P3["Scope 3: Accounts (Client / Trader Reseller / Sales Rep under Company)"]
  P4["Scope 4: Companies (Enterprise / Fleet Core)"]
  P5["Scope 5: Card Override (Highest Client Priority)"]

  DB["permission_templates + permission_template_assignments + permission_overrides (Service-Role Only)"]
  Engine["resolveEffectivePermissions(): SuperAdmin > Card > Account > Company > Product > Template > Default"]
  Guard["Server Action Guards (dashboard.ts / reviews.ts / challenge.ts)"]
  UI["UnifiedClientDashboard canUse(featureKey) -> Show Tool OR Paid Lock Notice"]

  SA -->|"Click: مفعّل / مقفول / وراثة"| P1 & P3 & P4 & P5
  SA -->|"Click: حفظ القالب أو الدور"| P2 & P3
  P1 & P2 & P3 & P4 & P5 --> DB --> Engine
  Engine --> UI & Guard
```

---

## 3. Complete Page & Button Click Relationship Matrix

| Page / Route | Button / Control | Destination / Server Action | Database / Side Effect |
| :--- | :--- | :--- | :--- |
| `/` | Navbar Links (`الأفراد`, `الشركات`, `تقييمات جوجل`, `دخول`) | Navigate to `/individuals`, `/business`, `/google-reviews`, `/auth/login` | Loyalty links hidden from sales nav/footer |
| `/` | `اعمل بروفايلك المجاني` | Navigate to `/free` (or `/dashboard` if signed in) | Renders free profile builder |
| `/q/[code]` | Any NFC tap or QR scan | Server render + `recordCardScan()` | Inserts `scans` (`city`, `region`, `country`, `device_type`, `source`); redirects to `/activate/[code]`, `/c/[slug]`, or `target_url` |
| `/activate/[code]` (Review) | `معاينة اسم المكان` | `previewGoogleReviewSetupAction()` | Rate-limited; checks hashed secret code + resolves `maps.app.goo.gl` → Place Name |
| `/activate/[code]` (Review) | `تأكيد وربط الكارت` | `confirmGoogleReviewSetupAction()` | Atomically marks code `used_at`; updates `cards`; logs `card_target_changes`; captures `card_review_baselines` |
| `/c/[slug]` | `حفظ جهة الاتصال` | Opens `OptionalLeadSaveSheet` | Tracks `save_contact` event |
| `OptionalLeadSaveSheet` | `حفظ الرقم مباشرة (تخطي)` | Client download `/api/vcard/[slug]` | Instant `.vcf` download without forcing form |
| `OptionalLeadSaveSheet` | `إرسال بياناتي وحفظ جهة الاتصال` | `submitCardLeadAction()` → `.vcf` download | Inserts `card_leads` (`consent_given`, `visitor_phone` or `visitor_email`) |
| `/dashboard` (`overview`) | `تحديث القراءة` | `getCardGoogleReviewsOverviewAction(true)` | 15m cooldown + daily quota; refreshes `card_place_reviews_cache` |
| `/dashboard` (`overview`) | `الرد على التقييمات (GBP OAuth)` | Disabled button (`aria-disabled="true"`) | Toggles engineering OAuth note |
| `/dashboard` (`edit` review) | `فحص ومعاينة المكان` → `تأكيد وحفظ` | `previewMerchantMapsLinkAction()` → `updateReviewCardTargetUrlAction()` | Blocked if `target_locked=true`; updates `cards` + increments `target_change_count` + logs `card_target_changes` |
| `/dashboard` (`overview`, `privacy`) | Shared `Toggle` switches + `role="radiogroup"` mode selector | `updateCardPrivacyAction()` / `updateCardStatusModeAction()` | Instant field visibility & Lost Mode sync in `cards` / `business_cards.social_links` |
| `/c/[slug]` (Owner Bar) | Shared `Toggle` switches + segmented presets (`وضع العمل` / `اجتماعي` / `الكل`) | `updateCardPrivacyAction()` | Instant live visibility update on public card |
| `/dashboard` (`privacy`) | `الإبلاغ عن كارت تالف` | `reportBrokenCardAction()` | Inserts `card_fault_reports` (`status='open'`) |
| `/dashboard` (`course`) | `تحديد كمشاهد` (Days 1–21) | `toggleCourseLessonWatchedAction()` | Upserts/deletes `course_lesson_progress` |
| `/dashboard` (`course`) | `تم التطبيق اليوم ✓` | `logDailyApplyAction()` | Upserts `challenge_daily_logs` for today |
| `/dashboard` (`course`) | `حفظ سجل الأسبوع` | `logWeeklyPhotoUpdateAction()` | Upserts `challenge_weekly_photo_logs` |
| `/dashboard` (`course`) | `إرسال فيديو الإرجاع للمراجعة` | `submitReturnVideoAction()` | Upserts `challenge_return_videos` (`status='pending'`) |
| `/admin` (`inventory`) | `توليد الدفعة` | `generateBatchAction()` | Inserts `cards` + hashed `card_activation_codes`; shows once-only secret CSV |
| `/admin` (`inventory`) | `تخصيص / نقل ملكية` | `adminTransferCardOwnerAction()` | Assigns `cards.owner_id` (optionally creates user with `email_confirm: true`) |
| `/admin` (`inventory`) | `تعديل الوجهة` / `قفل` / `إعادة ضبط` | `adminOverrideCardTargetAction()` / `adminToggleCardLockAction()` / `adminResetCardAction()` | Overrides target + logs audit / toggles lock / resets card + generates fresh secret code |
| `/admin` (`faults`) | Status dropdown + Admin note | `adminUpdateFaultReportStatusAction()` | Updates `card_fault_reports` |
| `/admin` (`reviews`) | `تحديث القراءة` / `حفظ خط الأساس` | `adminRefreshClientReviewsAction()` / `adminSetBaselineManualAction()` | Refreshes Places cache / upserts `card_review_baselines` |
| `/admin` (`challenge`) | Plan/Status/Payout + `اعتماد الفيديو` | `adminUpsertChallengeEnrollmentAction()` / `adminVerifyReturnVideoAction()` | Updates `challenge_enrollments` & `challenge_return_videos` |
| `/admin` (`matrix`) | `مفعّل` / `مقفول` / `وراثة` (Product / Company / Account / Card) | `adminSetFeatureOverrideAction()` | Upserts/deletes `permission_overrides`; immediately gates `/dashboard` UI & Server Actions (Super-Admin stays unlocked) |
| `/admin` (`matrix`) | `حفظ الدور والباقة` (Trader / Sales Rep + Parent Company) | `adminAssignPermissionTemplateAction()` | Upserts `permission_template_assignments` with `account_role` & `parent_company_id` |
| `/admin` (`matrix`) | `+ قالب جديد` / `حفظ قالب الباقة` | `adminUpsertPermissionTemplateAction()` | Upserts `permission_templates` without code edits; refreshes `/admin` and `/dashboard` |
