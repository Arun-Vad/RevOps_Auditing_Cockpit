---
name: Recon reconciliation checks
description: How to add or change a reconciliation check in the Recon tool (engine, UI, exports).
---

# Adding a reconciliation check

The Recon engine (`artifacts/api-server/src/recon/engine.ts`) emits discrepancies with a
free-string `checkType` + `checkLabel`. Adding a new check is mostly engine-only:

- **Engine**: push a discrepancy with a new `checkType`. No type/spec change needed —
  `Discrepancy.checkType` is a plain string in the OpenAPI schema, so no codegen rerun.
- **Frontend** (`ReconTable.tsx`, `SummaryHeader.tsx`): consumes checkType generically —
  the check filter, per-check expandable grouping, and counts-by-check chips all derive
  from the data automatically. Nothing to wire per check.
- **Import CSV**: generic — driven by `targetProperty` + `rawSuggested`. Conflicts on the
  same `targetProperty` within a deal resolve **most-severe-wins**, override beats accept at
  equal severity; among equal-severity non-overrides it is first-seen (not user-priority).
- **Workbook export** (`exports.ts`): NOT generic — you must add an explicit
  `addDetailSheet("<Sheet Name>", "<checkType>")` call or the check won't get its own tab.

**Why:** the export detail sheets are an explicit hardcoded list; everything else is
data-driven. This is the one easy-to-miss step when adding a check.

## Addressable Recon check
Implied customers = (largest-amount line item's amount) ÷ (its unit price). Flags when it
diverges from the deal's `addressable_customers` beyond tolerance. Uses the largest-**amount**
(revenue) line item as the deal's representative line (not largest price). It shares
`targetProperty = addressable_customers` with the minimum and forecast checks, so accepted
fixes can collide under the most-severe-wins import-CSV rule (addressable is `medium`).
