import type {
  RawDeal,
  RawLineItem,
  InternalDiscrepancy,
  ReconConfigValues,
  Severity,
} from "./types";

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  info: 3,
};

export interface EngineDeal {
  deal: RawDeal;
  lineItems: RawLineItem[];
  discrepancies: InternalDiscrepancy[];
  clean: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function fmtMoney(n: number | null, currency: string | null): string {
  if (n === null || Number.isNaN(n)) return "—";
  const code = currency || "USD";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `$${round2(n).toLocaleString("en-US")}`;
  }
}

function fmtNum(n: number | null): string {
  if (n === null || Number.isNaN(n)) return "—";
  return n.toLocaleString("en-US");
}

function fmtDate(s: string | null): string {
  if (!s) return "—";
  const d = parseDate(s);
  if (!d) return s;
  return d.toISOString().slice(0, 10);
}

function parseDate(s: string | null): Date | null {
  if (!s) return null;
  const trimmed = s.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function addMonths(d: Date, months: number): Date {
  const next = new Date(d.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

function pct(value: number, base: number): number {
  if (base === 0) return value === 0 ? 0 : 100;
  return round2(((value - base) / Math.abs(base)) * 100);
}

const PRODUCTS_PROP = "products";
const AMOUNT_PROP = "amount";
const ADDRESSABLE_PROP = "addressable_customers";
const GO_LIVE_PROP = "go_live_date";
const CONTRACT_END_PROP = "contract_end_date";
const CURRENCY_PROP = "deal_currency_code";

function reconcileDeal(
  deal: RawDeal,
  lineItems: RawLineItem[],
  cfg: ReconConfigValues,
): InternalDiscrepancy[] {
  const out: InternalDiscrepancy[] = [];
  const tol = cfg.deltaTolerancePct / 100;
  const dealId = deal.hs_object_id;

  const push = (d: Omit<InternalDiscrepancy, "id">, keyExtra?: string) => {
    const base = `${dealId}:${d.checkType}:${d.subType}:${d.productName ?? "-"}`;
    const id = keyExtra ? `${base}:${keyExtra}` : base;
    out.push({ id, ...d });
  };

  // Integrity: won deal with no line items (highest priority)
  if (lineItems.length === 0) {
    push({
      dealId,
      checkType: "integrity",
      checkLabel: "Integrity",
      subType: "no_line_items",
      severity: "critical",
      productName: null,
      message:
        "Deal entered Won (Sales) but has no associated line items — nothing to reconcile against.",
      dealValue: `${deal.products.length} product(s) selected`,
      lineItemValue: "0 line items",
      deltaPct: null,
      targetProperty: null,
      suggestedValue: null,
      rawSuggested: null,
      amountImpact: null,
    });
    return out;
  }

  // 6.1 Products multi-select vs line items
  const liNames = Array.from(
    new Set(lineItems.map((li) => li.name).filter((n) => !!n)),
  );
  const liNameSet = new Set(liNames.map((n) => n.toLowerCase()));
  const dealProductSet = new Set(deal.products.map((p) => p.toLowerCase()));
  const correctedProducts = liNames.slice().sort();
  const correctedProductsRaw = correctedProducts.join(";");

  for (const p of deal.products) {
    if (!liNameSet.has(p.toLowerCase())) {
      push({
        dealId,
        checkType: "products",
        checkLabel: "Product Mismatch",
        subType: "selected_not_sold",
        severity: "medium",
        productName: p,
        message: `"${p}" is selected on the deal but has no matching line item.`,
        dealValue: "Selected",
        lineItemValue: "No line item",
        deltaPct: null,
        targetProperty: PRODUCTS_PROP,
        suggestedValue: correctedProducts.join(", "),
        rawSuggested: correctedProductsRaw,
        amountImpact: null,
      });
    }
  }
  for (const name of liNames) {
    if (!dealProductSet.has(name.toLowerCase())) {
      push({
        dealId,
        checkType: "products",
        checkLabel: "Product Mismatch",
        subType: "sold_not_selected",
        severity: "info",
        productName: name,
        message: `"${name}" was sold (line item exists) but is not selected on the deal.`,
        dealValue: "Not selected",
        lineItemValue: "Sold",
        deltaPct: null,
        targetProperty: PRODUCTS_PROP,
        suggestedValue: correctedProducts.join(", "),
        rawSuggested: correctedProductsRaw,
        amountImpact: null,
      });
    }
  }

  // 6.2 Amount vs sum of line items
  const sumLI = round2(
    lineItems.reduce((acc, li) => acc + (li.amount ?? 0), 0),
  );
  const dealAmount = deal.amount;
  if (dealAmount !== null) {
    const overTolerance =
      sumLI === 0 ? dealAmount !== 0 : Math.abs(dealAmount - sumLI) / sumLI > tol;
    if (overTolerance) {
      push({
        dealId,
        checkType: "amount",
        checkLabel: "Amount Recon",
        subType: "amount_mismatch",
        severity: "high",
        productName: null,
        message: "Deal amount does not match the sum of line-item amounts.",
        dealValue: fmtMoney(dealAmount, deal.deal_currency_code),
        lineItemValue: fmtMoney(sumLI, deal.deal_currency_code),
        deltaPct: sumLI === 0 ? null : pct(dealAmount, sumLI),
        targetProperty: AMOUNT_PROP,
        suggestedValue: fmtMoney(sumLI, deal.deal_currency_code),
        rawSuggested: sumLI,
        amountImpact: round2(sumLI - dealAmount),
      });
    }
  }

  const utilization = cfg.utilizationPct / 100;

  // 6.4 Forecast ceiling — per product. Each product carries its own
  // addressable-customer count, so forecasted operations (addressable ×
  // utilization) are compared against that line item's quantity ceiling.
  for (const li of lineItems) {
    const liAc = li.addressable_customers;
    const liCeiling =
      li.quantity !== null && li.quantity > 0 ? li.quantity : null;
    if (liAc === null || liCeiling === null) continue;
    const forecastOps = liAc * utilization;
    const delta = (forecastOps - liCeiling) / liCeiling;
    if (delta > tol) {
      push({
        dealId,
        checkType: "forecast",
        checkLabel: "Forecast Ceiling",
        subType: "over_ceiling",
        severity: "high",
        productName: li.name,
        message: `Forecasted operations for "${li.name}" exceed the contract-supported quantity ceiling.`,
        dealValue: `${fmtNum(liAc)} addressable`,
        lineItemValue: `${fmtNum(liCeiling)} max qty`,
        deltaPct: pct(forecastOps, liCeiling),
        targetProperty: ADDRESSABLE_PROP,
        suggestedValue: `${fmtNum(liCeiling)} addressable customers`,
        rawSuggested: liCeiling,
        amountImpact: null,
      });
    }
  }

  // 6.3 Per-product minimum check (deduped per product name — duplicate line
  // items are surfaced separately by the integrity duplicate check). Uses each
  // product's own addressable-customer count.
  {
    const minimumSeen = new Set<string>();
    for (const li of lineItems) {
      const liAc = li.addressable_customers;
      if (liAc === null) continue;
      if (li.price === null || li.minimum === null || li.price <= 0) continue;
      const productKey = li.name.toLowerCase();
      if (minimumSeen.has(productKey)) continue;
      minimumSeen.add(productKey);
      const impliedCharge = round2(liAc * li.price);
      const reconcileAc = Math.ceil(li.minimum / li.price);
      const liCeiling =
        li.quantity !== null && li.quantity > 0 ? li.quantity : null;
      const boundedAc =
        liCeiling !== null ? Math.min(reconcileAc, liCeiling) : reconcileAc;
      if (impliedCharge < li.minimum) {
        push({
          dealId,
          checkType: "minimum",
          checkLabel: "Minimum Check",
          subType: "below_floor",
          severity: "critical",
          productName: li.name,
          message: `Implied charge for "${li.name}" is below the contractual minimum floor.`,
          dealValue: fmtMoney(impliedCharge, deal.deal_currency_code),
          lineItemValue: fmtMoney(li.minimum, deal.deal_currency_code),
          deltaPct: pct(impliedCharge, li.minimum),
          targetProperty: ADDRESSABLE_PROP,
          suggestedValue: `${fmtNum(boundedAc)} addressable customers`,
          rawSuggested: boundedAc,
          amountImpact: null,
        });
      } else if (impliedCharge > li.minimum * (1 + tol)) {
        push({
          dealId,
          checkType: "minimum",
          checkLabel: "Minimum Check",
          subType: "over_minimum",
          severity: "medium",
          productName: li.name,
          message: `Implied charge for "${li.name}" exceeds the minimum by more than the tolerance — possible over-forecast.`,
          dealValue: fmtMoney(impliedCharge, deal.deal_currency_code),
          lineItemValue: fmtMoney(li.minimum, deal.deal_currency_code),
          deltaPct: pct(impliedCharge, li.minimum),
          targetProperty: ADDRESSABLE_PROP,
          suggestedValue: `${fmtNum(boundedAc)} addressable customers`,
          rawSuggested: boundedAc,
          amountImpact: null,
        });
      }
    }
  }

  // 6.6 Addressable customers vs implied (line amount ÷ unit price) — per
  // product. Implied customers = the line item's amount divided by its tier-1
  // minimum unit price. Surfaces products where the booked revenue is
  // inconsistent with that product's stated addressable-customer count, even
  // when no other check fires. Zero/negative-amount lines (e.g. voided
  // duplicates) carry no revenue signal and are skipped.
  for (const li of lineItems) {
    const liAc = li.addressable_customers;
    if (liAc === null || liAc === 0) continue;
    if (
      li.price === null ||
      li.price <= 0 ||
      li.amount === null ||
      li.amount <= 0
    )
      continue;
    const implied = Math.round(li.amount / li.price);
    const liCeiling =
      li.quantity !== null && li.quantity > 0 ? li.quantity : null;
    const boundedImplied =
      liCeiling !== null ? Math.min(implied, liCeiling) : implied;
    if (Math.abs(implied - liAc) / Math.abs(liAc) > tol) {
      push({
        dealId,
        checkType: "addressable",
        checkLabel: "Addressable Recon",
        subType: "implied_mismatch",
        severity: "medium",
        productName: li.name,
        message: `Implied customers for "${li.name}" (amount ÷ unit price = ${fmtNum(implied)}) differ from its ${fmtNum(liAc)} addressable customers by more than the tolerance.`,
        dealValue: `${fmtNum(liAc)} addressable`,
        lineItemValue: `${fmtNum(implied)} implied`,
        deltaPct: pct(liAc, implied),
        targetProperty: ADDRESSABLE_PROP,
        suggestedValue: `${fmtNum(boundedImplied)} addressable customers`,
        rawSuggested: boundedImplied,
        amountImpact: null,
      });
    }
  }

  // 6.5 Date checks
  const goLive = parseDate(deal.go_live_date);
  const close = parseDate(deal.closedate);
  if (goLive && close) {
    const gap = daysBetween(goLive, close);
    if (Math.abs(gap) > cfg.dateWindowDays) {
      const before = gap < 0;
      push({
        dealId,
        checkType: "dates",
        checkLabel: "Date Check",
        subType: before ? "golive_before_close" : "golive_gap",
        severity: before ? "high" : "medium",
        productName: null,
        message: before
          ? `Go-live date is ${Math.abs(gap)} days before close date.`
          : `Go-live date is ${gap} days after close date (beyond the ${cfg.dateWindowDays}-day window).`,
        dealValue: fmtDate(deal.go_live_date),
        lineItemValue: fmtDate(deal.closedate),
        deltaPct: null,
        targetProperty: GO_LIVE_PROP,
        suggestedValue: fmtDate(deal.closedate),
        rawSuggested: isoDate(close),
        amountImpact: null,
      });
    }
  }

  // 6.5 Contract end / term validation
  if (goLive && deal.contract_end_date) {
    const end = parseDate(deal.contract_end_date);
    if (end) {
      const expectedEnd = addMonths(goLive, cfg.contractTermMonths);
      const expectedTermDays = daysBetween(expectedEnd, goLive);
      const actualTermDays = daysBetween(end, goLive);
      if (expectedTermDays > 0) {
        const delta = Math.abs(actualTermDays - expectedTermDays) / expectedTermDays;
        if (delta > tol) {
          push({
            dealId,
            checkType: "dates",
            checkLabel: "Date Check",
            subType: "term_deviation",
            severity: "medium",
            productName: null,
            message: `Contract end date implies a ${actualTermDays}-day term vs. the expected ${expectedTermDays}-day (${cfg.contractTermMonths}-month) term.`,
            dealValue: fmtDate(deal.contract_end_date),
            lineItemValue: `${fmtDate(isoDate(expectedEnd))} (expected)`,
            deltaPct: pct(actualTermDays, expectedTermDays),
            targetProperty: CONTRACT_END_PROP,
            suggestedValue: fmtDate(isoDate(expectedEnd)),
            rawSuggested: isoDate(expectedEnd),
            amountImpact: null,
          });
        }
      }
    }
  }

  // Optional integrity checks
  const nameCounts = new Map<string, number>();
  for (const li of lineItems) {
    const key = li.name.toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const li of lineItems) {
    const key = li.name.toLowerCase();
    if ((nameCounts.get(key) ?? 0) > 1) {
      nameCounts.set(key, -1); // emit once
      push({
        dealId,
        checkType: "integrity",
        checkLabel: "Integrity",
        subType: "duplicate_line_item",
        severity: "info",
        productName: li.name,
        message: `Multiple line items exist for "${li.name}" — may double-count amount.`,
        dealValue: "—",
        lineItemValue: `${lineItems.filter((x) => x.name.toLowerCase() === key).length} duplicates`,
        deltaPct: null,
        targetProperty: null,
        suggestedValue: null,
        rawSuggested: null,
        amountImpact: null,
      });
    }
  }
  for (const li of lineItems) {
    if (li.quantity === null || li.quantity === 0) {
      push({
        dealId,
        checkType: "integrity",
        checkLabel: "Integrity",
        subType: "zero_quantity",
        severity: "info",
        productName: li.name,
        message: `Line item "${li.name}" has a zero or missing quantity.`,
        dealValue: "—",
        lineItemValue: fmtNum(li.quantity),
        deltaPct: null,
        targetProperty: null,
        suggestedValue: null,
        rawSuggested: null,
        amountImpact: null,
      }, li.hs_object_id);
    }
  }

  // Currency sanity
  const badDealCurrency =
    deal.deal_currency_code && deal.deal_currency_code.toUpperCase() !== "USD";
  const badLineCurrency = lineItems.find(
    (li) =>
      li.hs_line_item_currency_code &&
      li.hs_line_item_currency_code.toUpperCase() !== "USD",
  );
  if (badDealCurrency || badLineCurrency) {
    push({
      dealId,
      checkType: "integrity",
      checkLabel: "Integrity",
      subType: "currency_mismatch",
      severity: "high",
      productName: null,
      message: "Currency is not USD — all deals are expected to be USD.",
      dealValue: deal.deal_currency_code ?? "—",
      lineItemValue:
        badLineCurrency?.hs_line_item_currency_code ?? deal.deal_currency_code ?? "—",
      deltaPct: null,
      targetProperty: CURRENCY_PROP,
      suggestedValue: "USD",
      rawSuggested: "USD",
      amountImpact: null,
    });
  }

  return out;
}

export function runReconciliation(
  deals: RawDeal[],
  lineItems: RawLineItem[],
  cfg: ReconConfigValues,
): EngineDeal[] {
  const liByDeal = new Map<string, RawLineItem[]>();
  for (const li of lineItems) {
    const list = liByDeal.get(li.deal_id) ?? [];
    list.push(li);
    liByDeal.set(li.deal_id, list);
  }

  // Scope: Sales pipeline (31984117) AND ever entered "Won (Sales)"
  // (hs_v2_date_entered_166091754 set). Mirrors the HubSpot filterGroups
  // [pipeline EQ 31984117 AND HAS_PROPERTY hs_v2_date_entered_166091754].
  const SALES_PIPELINE = "31984117";
  const inScope = deals.filter(
    (d) =>
      !!d.hs_v2_date_entered_166091754 && d.pipeline === SALES_PIPELINE,
  );

  return inScope.map((deal) => {
    const items = liByDeal.get(deal.hs_object_id) ?? [];
    const discrepancies = reconcileDeal(deal, items, cfg).sort(
      (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity],
    );
    return {
      deal,
      lineItems: items,
      discrepancies,
      clean: discrepancies.length === 0,
    };
  });
}

export { SEVERITY_RANK };
