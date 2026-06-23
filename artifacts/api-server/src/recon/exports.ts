import ExcelJS from "exceljs";
import Papa from "papaparse";
import { getEngineDeals, getDecisions, getConfig } from "./state";
import type { EngineDeal } from "./engine";
import type { InternalDiscrepancy, StoredDecision } from "./types";

function dealName(deals: EngineDeal[], dealId: string): string {
  return deals.find((d) => d.deal.hs_object_id === dealId)?.deal.dealname ?? dealId;
}

function decisionLabel(d: StoredDecision | undefined): string {
  if (!d || d.action === "pending") return "Pending";
  if (d.action === "accept") return "Accept line-item";
  if (d.action === "keep") return "Keep deal value";
  return "Manual override";
}

function finalValue(
  disc: InternalDiscrepancy,
  dec: StoredDecision | undefined,
): string {
  if (!dec || dec.action === "pending") return "";
  if (dec.action === "accept") return disc.suggestedValue ?? "";
  if (dec.action === "keep") return "(kept deal value)";
  return dec.overrideValue ?? "";
}

export async function buildWorkbook(): Promise<Buffer> {
  const deals = getEngineDeals();
  const decisions = getDecisions();
  const cfg = getConfig();
  const all = deals.flatMap((d) => d.discrepancies);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Recon";
  wb.created = new Date();

  const headerStyle = (row: ExcelJS.Row) => {
    row.font = { bold: true, color: { argb: "FFFFFFFF" } };
    row.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F2937" },
      };
    });
  };

  // Summary
  const summary = wb.addWorksheet("Summary");
  summary.columns = [
    { header: "Metric", key: "metric", width: 40 },
    { header: "Value", key: "value", width: 24 },
  ];
  headerStyle(summary.getRow(1));
  const flagged = deals.filter((d) => !d.clean).length;
  const amountImpact = all
    .filter((d) => d.amountImpact !== null && decisions.get(d.id)?.action === "accept")
    .reduce((acc, d) => acc + (d.amountImpact ?? 0), 0);
  const potentialImpact = all
    .filter((d) => d.amountImpact !== null)
    .reduce((acc, d) => acc + (d.amountImpact ?? 0), 0);
  summary.addRow({ metric: "Deals in scope", value: deals.length });
  summary.addRow({ metric: "Deals flagged", value: flagged });
  summary.addRow({ metric: "Deals clean", value: deals.length - flagged });
  summary.addRow({ metric: "Total discrepancies", value: all.length });
  summary.addRow({
    metric: "Resolved discrepancies",
    value: all.filter((d) => decisions.get(d.id)?.action && decisions.get(d.id)?.action !== "pending").length,
  });
  summary.addRow({ metric: "$ impact (accepted amount corrections)", value: amountImpact });
  summary.addRow({ metric: "$ impact (all amount corrections)", value: potentialImpact });
  summary.addRow({ metric: "", value: "" });
  summary.addRow({ metric: "Counts by check type", value: "" });
  const counts = new Map<string, { label: string; n: number }>();
  for (const d of all) {
    const e = counts.get(d.checkType);
    if (e) e.n += 1;
    else counts.set(d.checkType, { label: d.checkLabel, n: 1 });
  }
  for (const [, v] of counts) summary.addRow({ metric: `  ${v.label}`, value: v.n });
  summary.addRow({ metric: "", value: "" });
  summary.addRow({ metric: "Config — delta tolerance %", value: cfg.deltaTolerancePct });
  summary.addRow({ metric: "Config — utilization %", value: cfg.utilizationPct });
  summary.addRow({ metric: "Config — date window (days)", value: cfg.dateWindowDays });
  summary.addRow({ metric: "Config — contract term (months)", value: cfg.contractTermMonths });

  const detailColumns = [
    { header: "Deal", key: "deal", width: 28 },
    { header: "Deal ID", key: "dealId", width: 16 },
    { header: "Product", key: "product", width: 20 },
    { header: "Finding", key: "finding", width: 24 },
    { header: "Severity", key: "severity", width: 12 },
    { header: "Deal Value", key: "dealValue", width: 18 },
    { header: "Line-Item (Truth)", key: "truth", width: 20 },
    { header: "Delta %", key: "delta", width: 12 },
    { header: "Suggested", key: "suggested", width: 24 },
  ];

  const addDetailSheet = (name: string, checkType: string) => {
    const ws = wb.addWorksheet(name);
    ws.columns = detailColumns;
    headerStyle(ws.getRow(1));
    for (const d of all.filter((x) => x.checkType === checkType)) {
      ws.addRow({
        deal: dealName(deals, d.dealId),
        dealId: d.dealId,
        product: d.productName ?? "",
        finding: d.subType.replace(/_/g, " "),
        severity: d.severity,
        dealValue: d.dealValue,
        truth: d.lineItemValue,
        delta: d.deltaPct === null ? "" : `${d.deltaPct}%`,
        suggested: d.suggestedValue ?? "",
      });
    }
    return ws;
  };

  addDetailSheet("Product Mismatches", "products");
  addDetailSheet("Amount Recon", "amount");
  addDetailSheet("Minimum Check", "minimum");
  addDetailSheet("Addressable Recon", "addressable");
  addDetailSheet("Forecast Check", "forecast");
  addDetailSheet("Date Check", "dates");
  addDetailSheet("Integrity", "integrity");

  // Decisions
  const dec = wb.addWorksheet("Decisions");
  dec.columns = [
    { header: "Deal", key: "deal", width: 28 },
    { header: "Deal ID", key: "dealId", width: 16 },
    { header: "Check", key: "check", width: 18 },
    { header: "Finding", key: "finding", width: 22 },
    { header: "Target Property", key: "target", width: 24 },
    { header: "Suggested", key: "suggested", width: 24 },
    { header: "Decision", key: "decision", width: 18 },
    { header: "Final Value", key: "final", width: 24 },
  ];
  headerStyle(dec.getRow(1));
  for (const d of all) {
    const dd = decisions.get(d.id);
    dec.addRow({
      deal: dealName(deals, d.dealId),
      dealId: d.dealId,
      check: d.checkLabel,
      finding: d.subType.replace(/_/g, " "),
      target: d.targetProperty ?? "",
      suggested: d.suggestedValue ?? "",
      decision: decisionLabel(dd),
      final: finalValue(d, dd),
    });
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function buildImportCsv(): string {
  const deals = getEngineDeals();
  const decisions = getDecisions();
  const all = deals.flatMap((d) => d.discrepancies);

  // dealId -> property -> { value, rank }. When two decided discrepancies
  // target the same property on one deal, the most severe wins (deterministic),
  // and an explicit manual override beats an accepted suggestion at equal severity.
  const sevRank: Record<string, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    info: 3,
  };
  type Pick = { value: string | number; rank: number; override: boolean };
  const corrections = new Map<string, Map<string, Pick>>();
  for (const d of all) {
    if (!d.targetProperty) continue;
    const dec = decisions.get(d.id);
    if (!dec || dec.action === "pending" || dec.action === "keep") continue;
    const isOverride = dec.action === "override";
    const raw = isOverride ? (dec.overrideValue ?? "") : d.rawSuggested;
    if (raw === null || raw === "") continue;
    const rank = sevRank[d.severity] ?? 99;
    const byProp = corrections.get(d.dealId) ?? new Map<string, Pick>();
    const existing = byProp.get(d.targetProperty);
    const better =
      !existing ||
      rank < existing.rank ||
      (rank === existing.rank && isOverride && !existing.override);
    if (better) byProp.set(d.targetProperty, { value: raw, rank, override: isOverride });
    corrections.set(d.dealId, byProp);
  }

  const usedProps = new Set<string>();
  for (const byProp of corrections.values()) {
    for (const p of byProp.keys()) usedProps.add(p);
  }
  const propOrder = [
    "amount",
    "products",
    "addressable_customers",
    "go_live_date",
    "contract_end_date",
    "deal_currency_code",
  ].filter((p) => usedProps.has(p));

  const fields = ["hs_object_id", ...propOrder];
  const rows: Record<string, string | number>[] = [];
  for (const [dealId, byProp] of corrections) {
    const row: Record<string, string | number> = { hs_object_id: dealId };
    for (const p of propOrder) {
      const v = byProp.get(p);
      row[p] = v === undefined ? "" : v.value;
    }
    rows.push(row);
  }

  return Papa.unparse({ fields, data: rows });
}
