# Architecture, Flowchart & Graphify Sync Rule

Whenever ANY feature, page, route, button, workflow, server action, API endpoint, database table/column/RLS policy, or permission toggle is added or modified in this workspace (in this or any future conversation):

1. Update `docs/ARCHITECTURE_AND_FLOWCHART.md` with the new or changed route, component/button click arrows (`source -> action -> destination`), and permission gates.
2. Update `docs/DATABASE_SETUP_GUIDE.md` with any new SQL migration, table, RPC, index, or RLS policy added, keeping execution order exact.
3. Run `graphify update .` (or refresh `graphify-out/`) after code changes so the dependency graph stays synced with zero broken modules or circular imports.
4. Preserve all existing KUWI safety rules:
   - Work only on a `feat/...` branch unless explicitly instructed otherwise; never commit secrets or deploy unprompted.
   - Keep `isSuperAdminEmail` founder bypass intact while gating product/company/account/card features cleanly via `lib/feature-matrix.ts` + `lib/permissions-service.ts`.
   - Keep Loyalty hidden from public sales pages while preserving its code.
