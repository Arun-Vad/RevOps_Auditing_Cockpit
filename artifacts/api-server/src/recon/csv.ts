import Papa from "papaparse";
import type { RawDeal, RawLineItem } from "./types";
import { sampleDeals, sampleLineItems } from "./sampleData";

function toNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(/[$,]/g, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

function toStr(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function parseProducts(v: unknown): string[] {
  const s = toStr(v);
  if (!s) return [];
  return s
    .split(/;|\|/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
}

function parseCsv(text: string): Record<string, string>[] {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  return result.data.filter((row) => Object.keys(row).length > 0);
}

export function parseDealsCsv(text: string): RawDeal[] {
  const rows = parseCsv(text);
  return rows
    .map((r) => {
      const id = toStr(r["hs_object_id"]) ?? toStr(r["Record ID"]);
      if (!id) return null;
      const deal: RawDeal = {
        hs_object_id: id,
        dealname: toStr(r["dealname"]) ?? "Untitled Deal",
        pipeline: toStr(r["pipeline"]),
        dealstage: toStr(r["dealstage"]),
        hs_v2_date_entered_166091754: toStr(r["hs_v2_date_entered_166091754"]),
        hs_v2_date_entered_2386004168: toStr(r["hs_v2_date_entered_2386004168"]),
        amount: toNum(r["amount"]),
        deal_currency_code: toStr(r["deal_currency_code"]),
        products: parseProducts(r["products"]),
        deal_owner: toStr(r["deal_owner"]) ?? toStr(r["hubspot_owner_id"]),
        closedate: toStr(r["closedate"]),
        go_live_date: toStr(r["go_live_date"]),
        contract_end_date: toStr(r["contract_end_date"]),
      };
      return deal;
    })
    .filter((d): d is RawDeal => d !== null);
}

export function parseLineItemsCsv(text: string): RawLineItem[] {
  const rows = parseCsv(text);
  return rows
    .map((r, idx) => {
      const dealId =
        toStr(r["deal_id"]) ??
        toStr(r["associated_deal_id"]) ??
        toStr(r["Associated Deal ID"]);
      if (!dealId) return null;
      const li: RawLineItem = {
        hs_object_id: toStr(r["hs_object_id"]) ?? `li-${idx}`,
        deal_id: dealId,
        name: toStr(r["name"]) ?? "Unnamed Line Item",
        quantity: toNum(r["quantity"]),
        price: toNum(r["price"]),
        amount: toNum(r["amount"]),
        minimum: toNum(r["minimum"]),
        addressable_customers: toNum(r["addressable_customers"]),
        hs_line_item_currency_code: toStr(r["hs_line_item_currency_code"]),
      };
      return li;
    })
    .filter((li): li is RawLineItem => li !== null);
}

const DEAL_COLUMNS = [
  "hs_object_id",
  "dealname",
  "pipeline",
  "dealstage",
  "hs_v2_date_entered_166091754",
  "hs_v2_date_entered_2386004168",
  "amount",
  "deal_currency_code",
  "products",
  "deal_owner",
  "closedate",
  "go_live_date",
  "contract_end_date",
];

const LINE_ITEM_COLUMNS = [
  "hs_object_id",
  "deal_id",
  "name",
  "quantity",
  "price",
  "amount",
  "minimum",
  "addressable_customers",
  "hs_line_item_currency_code",
];

export function exampleDealsCsv(): string {
  const rows = sampleDeals.map((d) => ({
    hs_object_id: d.hs_object_id,
    dealname: d.dealname,
    pipeline: d.pipeline ?? "",
    dealstage: d.dealstage ?? "",
    hs_v2_date_entered_166091754: d.hs_v2_date_entered_166091754 ?? "",
    hs_v2_date_entered_2386004168: d.hs_v2_date_entered_2386004168 ?? "",
    amount: d.amount ?? "",
    deal_currency_code: d.deal_currency_code ?? "",
    products: d.products.join(";"),
    deal_owner: d.deal_owner ?? "",
    closedate: d.closedate ?? "",
    go_live_date: d.go_live_date ?? "",
    contract_end_date: d.contract_end_date ?? "",
  }));
  return Papa.unparse({ fields: DEAL_COLUMNS, data: rows });
}

export function exampleLineItemsCsv(): string {
  const rows = sampleLineItems.map((li) => ({
    hs_object_id: li.hs_object_id,
    deal_id: li.deal_id,
    name: li.name,
    quantity: li.quantity ?? "",
    price: li.price ?? "",
    amount: li.amount ?? "",
    minimum: li.minimum ?? "",
    addressable_customers: li.addressable_customers ?? "",
    hs_line_item_currency_code: li.hs_line_item_currency_code ?? "",
  }));
  return Papa.unparse({ fields: LINE_ITEM_COLUMNS, data: rows });
}
