# Recon — HubSpot Deal ↔ Line Item Reconciliation

Interactive RevOps auditing tool that compares HubSpot deal-level properties against finance-processed line items (the source of truth) for every deal that ever entered "Won (Sales)", surfaces discrepancies row-by-row for a human to accept / keep / override, and exports a multi-tab Excel workbook plus a HubSpot deal-update import CSV.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (binds `PORT`, defaults to 8080 in dev; router mounted at `/api`)
- `pnpm --filter @workspace/recon run dev` — run the Recon web frontend (Vite)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- No database / no env required — all reconciliation state is in-memory per server process.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5; exports via `exceljs`, CSV via `papaparse`
- Frontend: React + Vite, TanStack Query (Orval-generated hooks)
- Validation: Zod (`zod/v4`)
- API codegen: Orval (from OpenAPI spec)

## Where things live

- API contract (source of truth): `lib/api-spec/openapi.yaml` — endpoints `GET /recon`, `POST /recon/load-sample`, `POST /recon/upload`, `PATCH /recon/config`, `PUT /recon/decisions`
- Reconciliation engine + state: `artifacts/api-server/src/recon/` (`engine.ts` = §6 checks, `state.ts` = in-memory store + decision pruning, `exports.ts` = workbook + import CSV, `csv.ts` = upload parsing, `sampleData.ts` = demo deals/line items, `types.ts`)
- Recon routes: `artifacts/api-server/src/routes/recon.ts` (includes non-OpenAPI download routes: `GET /recon/export/workbook`, `/recon/export/import-csv`, `/recon/example/deals.csv`, `/recon/example/line-items.csv`)
- Frontend: `artifacts/recon/src/` (`Home.tsx` orchestrates; components `DataSourceControl`, `SummaryHeader`, `ConfigPanel`, `ReconTable`)

## Architecture decisions

- **Line items are the source of truth.** Every check reports the deal value vs the line-item value and suggests bringing the deal in line with the line items.
- **Discrepancy IDs are deterministic and stable**: `${dealId}:${checkType}:${subType}:${productName|'-'}`, plus a per-line-item suffix where a product name can repeat (e.g. zero-quantity). This lets operator decisions survive config-driven re-runs; stale decisions are pruned when their discrepancy no longer fires.
- **Import-CSV conflict policy**: when two decided discrepancies target the same property on one deal, the most severe wins (override beats accept at equal severity). The minimum-floor suggestion is bounded by the forecast ceiling so the two never disagree directionally.
- **In-memory only by design** — no DB. State resets on server restart; "load sample" / upload re-seed it.
- Download endpoints are plain `<a href download>` GET routes (not in the OpenAPI spec) because they stream binary/text files rather than JSON.

## Product

- Load built-in sample data or upload `deals.csv` + `line_items.csv` (exact §5 internal property names; downloadable templates provided).
- Configurable tolerances: 10% delta, 100% utilization, 7-day date window, 12-month term, USD-only.
- Checks: products (§6.1), amount (§6.2), per-product minimum (§6.3), forecast ceiling (§6.4), dates/term (§6.5), addressable recon (§6.6: implied customers = line amount ÷ unit price vs deal addressable_customers), plus integrity checks (no line items, duplicate, zero quantity, currency).
- Each flagged deal shows an "Addressable Customers & Pricing" panel (price/unit, line amount, implied customers, delta vs addressable; rows beyond tolerance highlighted).
- Per-row decisions (accept line item / keep deal / manual override), live impact summary, and two exports: an audit workbook and a HubSpot-ready deal-update import CSV.

## User preferences

- Backend is TypeScript/Express (not Python).
- Persona: director (RevOps) — communicate in product/impact terms.

## Gotchas

- `curl $REPLIT_DEV_DOMAIN` returns `000` (mTLS on the proxy). Hit `http://localhost:8080` directly when testing the API from the shell.
- The deal scope filter is `hs_v2_date_entered_166091754` being set (ever entered "Won (Sales)") — deals without it are excluded entirely.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
