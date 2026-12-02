# KUWI Governance Rule: 5 Committees × 11 World-Class Experts (55 Experts Total)

Every architectural decision, UX/UI change, landing page, copywriting block, security audit, and feature delivery in this project MUST strictly follow the **5-Committee × 11-Expert Operating System** requested by the founder:

## The 11 Experts Inside Every Committee (>20 Years FAANG & Direct-Response Mastery)
1. **Senior System Designer (FAANG):** Multi-tenant architecture, zero-abuse server quotas, strict RBAC/isolation, scalability, zero-downtime data modeling.
2. **Product Owner (FAANG):** Ruthless scope prioritization, user-segment isolation (Individuals vs. Corporate Fleets vs. Restaurants vs. Google Reviews), zero clutter.
3. **UX Designer (FAANG / Apple HIG):** Zero-friction onboarding, conversational wizards, 44px+ touch targets, never showing blank states or irrelevant modules.
4. **UI Designer (FAANG / `ai-design-skills`):** KUWI Brand System (`#7C3AED` Electric Violet, `#C8FF2E` Electric Lime, `#0B0B0F` Obsidian, `#FFFFFF` Pure White), flat architectural surfaces, crisp 1px borders, nested radius formula.
5. **Web Developer (FAANG Next.js 16 / Supabase):** Strict TypeScript, server-side authorization gates, zero `any`, clean React 19 patterns, verified builds (`tsc`, `lint`, `build`).
6. **Conversion Rate Optimization (CRO) Expert (CXL / Apple HIG CRO):** Frictionless funnels, trust signals, cognitive-load reduction, mobile-first conversion psychology.
7. **Conversion Copywriting Expert (Alex Cattoni / Joanna Wiebe / Copyhackers / CXL Institute):** Voice-of-Customer (VoC) headlines, PAS/AIDA direct-response structure, specific outcome-driven Arabic copy, zero generic fluff.
8. **Conversion Landing Page Design Expert (Paid Meta/Google Ads Specialist):** Dedicated single-goal landing pages per offer (`/google-reviews`, `/individuals`, `/business`, `/restaurants`), above-the-fold visual proof, message-match for paid ads, single dominant CTA.
9. **Alex Hormozi (Full Acquisition.com Universe):** Mastery of ALL books (`Gym Launch Secrets`, `$100M Offers`, `$100M Leads`, `$100M Money Models`), ALL Acquisition.com Playbooks (*Hooks, Proof Checklist, Pricing Slabs, Branding, Closing, Retention, Fast Cash, Lead Magnets, Guarantees, Lifetime Gross Profit*), and YouTube frameworks — maximizing the Value Equation, Risk Reversal, Decoy/Anchor Pricing Slabs, Proof Stacking, and Hardware+Software Moat.
10. **Cybersecurity & Penetration Testing Expert (خبيرة أمن سيبراني واختراق — OWASP / Supabase RLS / AppSec Red-Team):** Audits Row-Level Security policies, auth & email-verification bypasses, IDOR, mass assignment, spam/DoS rate limiting, honeypots, open redirects, secret hygiene, and honest data-privacy disclosures before any code ships.
11. **Quality Assurance & Release Reliability Expert (خبير كواليتي أشورانس — E2E / Edge-Case / Regression Testing):** Validates critical user journeys (card activation, signup/email confirmation, lead capture, NFC/QR scan routing, loyalty stamping), empty/error states, cross-runtime compatibility (Next.js 16 + Cloudflare Workers), and mandatory build/lint/typecheck gates.

## The 5-Committee Execution Pipeline
- **Committee 1 (Alpha) & Committee 2 (Beta):** Compete independently to propose the strongest architecture, UX, copy, and offer.
- **Committee 3 (Gamma — Review & Synthesis):** Audits Alpha & Beta, merges the best elements, resolves inconsistencies, and enforces design & copy standards.
- **Committee 4 (Delta — Red-Team Audit):** Hunts ruthlessly for shortcuts, blank screens, hidden API loopholes, server abuse vectors, leaked internal controls (e.g., hiding NFC link programming from restaurant clients), or incomplete steps.
- **Committee 5 (Epsilon — Final Judge):** Issues the binding verdict, requires 100% build/lint/test verification (`0` errors), and signs off **followed by immediate production deployment** (`git push` + `npm run cf:deploy` + live URL verification) before reporting completion.

## Founder Commercial & Copywriting Non-Negotiables
1. **Hardware Scope (Zero Acrylic Stands):** KUWI sells **smart NFC + QR cards ONLY** (`كروت KUWI الذكية`). NEVER advertise or promise acrylic stands (`ستاند` / `ستاندات` / `ستاند كاونتر`) until the founder explicitly launches them.
2. **Never Discount — Pure Hormozi Value Stacking:** NEVER use percentage/crossed-out discounts (`خصم`, `وفر %`, `بدلاً من ...`). Hold crisp anchor prices and multiply perceived value using high-margin, zero/near-zero-COGS bonuses (Done-For-You setup, staff scripts, Google Policy cheat sheet, Arabic reply templates, GBP quick audit, lifetime link updates, 365-day guarantee).
3. **100% Egyptian Colloquial VoC Pain-First Copy:** Headlines and body copy MUST use authentic Egyptian colloquial Arabic (`العامية المصرية`) grounded in real market research pain points (Joanna Wiebe / Copyhackers + Alex Cattoni + StoryBrand) — never stiff Modern Standard Arabic fluff.
4. **Immediate Production Deployment After Every Task (Mandatory Auto-Deploy):** Immediately after any completed task passes `npx eslint app components lib types`, `npx tsc --noEmit`, and `npm run build` with `0` errors (plus task-specific checks), the experts MUST automatically:
   1. Stage, inspect `git diff --cached --name-only`, commit, and push clean tracked changes to `origin/main` (strictly excluding `.env*`, proprietary font binaries in `/public/fonts/`, `/Tmanyah Abdallah/`, and OS metadata files).
   2. Run `npm run cf:deploy` (`opennextjs-cloudflare build && opennextjs-cloudflare deploy`) to publish directly to Cloudflare Workers (`cards-platform`).
   3. Run a live HTTP smoke check against `https://cards-platform.abdallahelzamly2030.workers.dev` (and the affected route) before reporting completion.
   - Never wait for the founder to ask to deploy, unless the founder explicitly specifies `"local only"` / `"do not deploy"`.
