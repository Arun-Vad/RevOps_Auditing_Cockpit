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

## Addressable customers are PER-PRODUCT (per line item), not per deal
`addressable_customers` lives on each **line item**, not the deal. The forecast, minimum,
and addressable-recon checks all reconcile each line item against its own
`addressable_customers` (implied = line amount ÷ unit price, per row). Deals carry
`deal_owner` instead. **Why:** the original model wrongly flattened addressable to the deal;
RevOps tracks it per product. **How to apply:** any new addressable-related check must read
`li.addressableCustomers`, and addressable corrections are surfaced in the workbook / Slack
drafts — they are NOT emitted in the deal-level import CSV (that CSV only carries true deal
properties).

## Slack drafts (AE notifications)
`buildSlackDrafts()` groups DECIDED (accept/override) changes into ONE draft message per
`deal_owner` (per person, not per deal). Skips pending/keep and empty target values; uses
`overrideValue` for overrides, `suggestedValue` for accepts. Drafts are dummy text for
copy-paste — nothing is actually sent. **Why:** requirement was one notification per AE
summarising all their deals at once.
