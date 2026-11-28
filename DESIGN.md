# KUWI Design System (`DESIGN.md`)

Unified Apple HIG + Glossy Dark Architecture across all KUWI surfaces (Landing, Auth, Activation, Personal Dashboard, Public Card, Restaurant Loyalty, Company Fleet, and Admin).

## 1. Color System (70 / 20 / 10 Rule)
- **70% Neutral Base**:
  - Canvas Obsidian: `#0B0B0F`
  - Glass Surface 1: `#13131A` (`rgba(19, 19, 26, 0.78)` + `backdrop-filter: blur(20px) saturate(160%)`)
  - Interactive Surface 2: `#1B1B26`
  - Pure White Primary Ink: `#FFFFFF`
  - Secondary Ink (AA+): `#C8C8D6`
  - Muted Ink (AA >= 5.8:1 on `#13131A`): `#9A9AB0`
  - Hairline Border: `1px solid rgba(255, 255, 255, 0.10)`
- **20% Electric Violet**:
  - Primary Brand Violet: `#7C3AED`
  - Violet Hover: `#6D28D9`
  - Violet Ink Highlight on Dark (AA): `#A78BFA`
  - Violet Ambient Glow: `rgba(124, 58, 237, 0.22)`
- **10% Electric Lime**:
  - Primary Action & Highlight: `#C8FF2E`
  - Text on Electric Lime: `#0B0B0F` (15.8:1 AAA contrast)
  - Lime Soft Surface: `rgba(200, 255, 46, 0.12)`

## 2. Typography
- **Font Family**: `'Thamanyah Sans'` loaded via `@font-face` (`font-display: swap`) from `/public/fonts/` (`Light` 300, `Regular` 400, `Medium` 500, `Bold` 700, `Black` 900).
- **Hierarchy**:
  - Headings (`h1`, `h2`, `h3`, hero display): `900` (Black)
  - Primary CTAs & Badges: `700` (Bold)
  - UI Labels & Nav Items: `500` (Medium)
  - Body Copy: `400` (Regular), comfortable leading (`1.5–1.7`)

## 3. Glossy Craft, Touch & Accessibility
- **Glassmorphism & Hairlines**: `1px` crisp borders + top specular highlight `inset 0 1px 0 rgba(255, 255, 255, 0.12)`.
- **Touch Targets**: Minimum `44 × 44px` on every interactive control (`48–56px` for primary CTAs).
- **Tactile Motion**: Smooth GPU transitions (`220–300ms cubic-bezier(0.22, 1, 0.36, 1)`) with `active:scale-[0.98]`, honoring `prefers-reduced-motion` and `prefers-reduced-transparency`.
- **Mobile First (360px+)**: Zero horizontal overflow, collapsible mobile navbars, bottom tab bars on dashboards.

## 4. Commercial & Copy Rules
- Authentic Egyptian colloquial Arabic (`العامية المصرية`) starting from real customer pain points.
- Hardware scope: NFC + QR smart cards ONLY (never promise acrylic stands).
- Pure Hormozi value stacking + 365-day guarantee (never discounts or crossed-out prices).
