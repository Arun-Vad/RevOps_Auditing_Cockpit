import type {
  RawDeal,
  RawLineItem,
  ReconConfigValues,
  StoredDecision,
  DecisionAction,
  InternalDiscrepancy,
} from "./types";
import { runReconciliation, type EngineDeal, SEVERITY_RANK } from "./engine";
import { sampleDeals, sampleLineItems } from "./sampleData";
import { parseDealsCsv, parseLineItemsCsv } from "./csv";

const DEFAULT_CONFIG: ReconConfigValues = {
  deltaTolerancePct: 10,
  utilizationPct: 100,
  dateWindowDays: 7,
  contractTermMonths: 12,
};

const HUBSPOT_PORTAL = "25390998";

interface SessionState {
  source: "none" | "sample" | "upload";
  deals: RawDeal[];
  lineItems: RawLineItem[];
  config: ReconConfigValues;
  decisions: Map<string, StoredDecision>;
}

// Seed with the realistic sample dataset so the app is demo-ready on first load.
const state: SessionState = {
  source: "sample",
  deals: sampleDeals.map((d) => ({ ...d, products: [...d.products] })),
  lineItems: sampleLineItems.map((li) => ({ ...li })),
  config: { ...DEFAULT_CONFIG },
  decisions: new Map(),
};

function hubspotUrl(dealId: string): string {
  return `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-3/${dealId}`;
}

function finalForDecision(
  disc: InternalDiscrepancy,
  decision: StoredDecision | undefined,
): { action: DecisionAction; overrideValue: string | null; finalValue: string | null } {
  if (!decision || decision.action === "pending") {
    return { action: "pending", overrideValue: null, finalValue: null };
  }
  if (decision.action === "accept") {
    return { action: "accept", overrideValue: null, finalValue: disc.suggestedValue };
  }
  if (decision.action === "keep") {
    return { action: "keep", overrideValue: null, finalValue: null };
  }
  return {
    action: "override",
    overrideValue: decision.overrideValue,
    finalValue: decision.overrideValue,
  };
}

export interface ComputedDeal {
  engine: EngineDeal;
}

export function getEngineDeals(): EngineDeal[] {
  return runReconciliation(state.deals, state.lineItems, state.config);
}

export function getDecisions(): Map<string, StoredDecision> {
  return state.decisions;
}

export function getConfig(): ReconConfigValues {
  return state.config;
}

export function getSource(): SessionState["source"] {
  return state.source;
}

export function buildResult() {
  const engineDeals = getEngineDeals();
  const validIds = new Set<string>();

  const deals = engineDeals.map((ed) => {
    const discrepancies = ed.discrepancies.map((disc) => {
      validIds.add(disc.id);
      const decision = state.decisions.get(disc.id);
      const resolved = finalForDecision(disc, decision);
      return {
        id: disc.id,
        dealId: disc.dealId,
        checkType: disc.checkType,
        checkLabel: disc.checkLabel,
        subType: disc.subType,
        severity: disc.severity,
        productName: disc.productName,
        message: disc.message,
        dealValue: disc.dealValue,
        lineItemValue: disc.lineItemValue,
        deltaPct: disc.deltaPct,
        targetProperty: disc.targetProperty,
        suggestedValue: disc.suggestedValue,
        decision: resolved.action,
        overrideValue: resolved.overrideValue,
        finalValue: resolved.finalValue,
      };
    });

    const d = ed.deal;
    return {
      id: d.hs_object_id,
      dealname: d.dealname,
      pipeline: d.pipeline,
      dealstage: d.dealstage,
      hubspotUrl: hubspotUrl(d.hs_object_id),
      enteredWonSales: d.hs_v2_date_entered_166091754,
      enteredFinanceProcessed: d.hs_v2_date_entered_2386004168,
      financeProcessed: !!d.hs_v2_date_entered_2386004168,
      currency: d.deal_currency_code,
      amount: d.amount,
      products: d.products,
      owner: d.deal_owner,
      closedate: d.closedate,
      goLiveDate: d.go_live_date,
      contractEndDate: d.contract_end_date,
      lineItems: ed.lineItems.map((li) => ({
        id: li.hs_object_id,
        name: li.name,
        quantity: li.quantity,
        price: li.price,
        amount: li.amount,
        minimum: li.minimum,
        addressableCustomers: li.addressable_customers,
        currency: li.hs_line_item_currency_code,
      })),
      discrepancies,
      clean: ed.clean,
    };
  });

  // Prune decisions for discrepancies that no longer exist
  for (const key of Array.from(state.decisions.keys())) {
    if (!validIds.has(key)) state.decisions.delete(key);
  }

  const allDiscrepancies = engineDeals.flatMap((ed) => ed.discrepancies);
  const flaggedDeals = engineDeals.filter((ed) => !ed.clean).length;
  const resolved = allDiscrepancies.filter((d) => {
    const dec = state.decisions.get(d.id);
    return dec && dec.action !== "pending";
  }).length;

  const countsMap = new Map<string, { checkLabel: string; count: number }>();
  for (const d of allDiscrepancies) {
    const existing = countsMap.get(d.checkType);
    if (existing) existing.count += 1;
    else countsMap.set(d.checkType, { checkLabel: d.checkLabel, count: 1 });
  }
  const countsByCheckType = Array.from(countsMap.entries())
    .map(([checkType, v]) => ({
      checkType,
      checkLabel: v.checkLabel,
      count: v.count,
    }))
    .sort((a, b) => b.count - a.count);

  let amountImpactTotal = 0;
  let amountImpactPotential = 0;
  for (const d of allDiscrepancies) {
    if (d.amountImpact === null) continue;
    amountImpactPotential += d.amountImpact;
    const dec = state.decisions.get(d.id);
    if (dec && dec.action === "accept") amountImpactTotal += d.amountImpact;
  }

  return {
    source: state.source,
    config: { ...state.config },
    summary: {
      totalDeals: engineDeals.length,
      flaggedDeals,
      cleanDeals: engineDeals.length - flaggedDeals,
      totalDiscrepancies: allDiscrepancies.length,
      resolvedDiscrepancies: resolved,
      countsByCheckType,
      amountImpactTotal: Math.round(amountImpactTotal * 100) / 100,
      amountImpactPotential: Math.round(amountImpactPotential * 100) / 100,
    },
    deals,
  };
}

export function loadSample() {
  state.source = "sample";
  state.deals = sampleDeals.map((d) => ({ ...d, products: [...d.products] }));
  state.lineItems = sampleLineItems.map((li) => ({ ...li }));
  state.decisions.clear();
  return buildResult();
}

export function uploadData(dealsCsv: string, lineItemsCsv: string) {
  const deals = parseDealsCsv(dealsCsv);
  const lineItems = parseLineItemsCsv(lineItemsCsv);
  if (deals.length === 0) {
    throw new Error("No valid deals found in deals CSV (need an hs_object_id column).");
  }
  state.source = "upload";
  state.deals = deals;
  state.lineItems = lineItems;
  state.decisions.clear();
  return buildResult();
}

export function updateConfig(partial: Partial<ReconConfigValues>) {
  state.config = {
    deltaTolerancePct: partial.deltaTolerancePct ?? state.config.deltaTolerancePct,
    utilizationPct: partial.utilizationPct ?? state.config.utilizationPct,
    dateWindowDays: partial.dateWindowDays ?? state.config.dateWindowDays,
    contractTermMonths:
      partial.contractTermMonths ?? state.config.contractTermMonths,
  };
  return buildResult();
}

export function setDecisions(
  items: { discrepancyId: string; action: DecisionAction; overrideValue?: string | null }[],
) {
  for (const item of items) {
    if (item.action === "pending") {
      state.decisions.delete(item.discrepancyId);
    } else {
      state.decisions.set(item.discrepancyId, {
        action: item.action,
        overrideValue: item.overrideValue ?? null,
      });
    }
  }
  return buildResult();
}

export { SEVERITY_RANK };
