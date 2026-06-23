export interface RawDeal {
  hs_object_id: string;
  dealname: string;
  pipeline: string | null;
  dealstage: string | null;
  hs_v2_date_entered_166091754: string | null;
  hs_v2_date_entered_2386004168: string | null;
  amount: number | null;
  deal_currency_code: string | null;
  products: string[];
  deal_owner: string | null;
  closedate: string | null;
  go_live_date: string | null;
  contract_end_date: string | null;
}

export interface RawLineItem {
  hs_object_id: string;
  deal_id: string;
  name: string;
  quantity: number | null;
  price: number | null;
  amount: number | null;
  minimum: number | null;
  addressable_customers: number | null;
  hs_line_item_currency_code: string | null;
}

export type Severity = "critical" | "high" | "medium" | "info";
export type DecisionAction = "pending" | "accept" | "keep" | "override";

export interface InternalDiscrepancy {
  id: string;
  dealId: string;
  checkType: string;
  checkLabel: string;
  subType: string;
  severity: Severity;
  productName: string | null;
  message: string;
  dealValue: string;
  lineItemValue: string;
  deltaPct: number | null;
  targetProperty: string | null;
  suggestedValue: string | null;
  rawSuggested: string | number | null;
  amountImpact: number | null;
}

export interface ReconConfigValues {
  deltaTolerancePct: number;
  utilizationPct: number;
  dateWindowDays: number;
  contractTermMonths: number;
}

export interface StoredDecision {
  action: DecisionAction;
  overrideValue: string | null;
}
