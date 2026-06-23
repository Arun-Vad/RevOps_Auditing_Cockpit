import React, { useState } from "react";
import { ReconDeal, Discrepancy, useSetDecisions, getGetReconQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Check, X, Edit2, AlertCircle, AlertTriangle, Info, ShieldAlert, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DealSlackDraft } from "@/components/recon/DealSlackDraft";

function SeverityBadge({ severity }: { severity: string }) {
  switch (severity) {
    case 'critical':
      return <Badge variant="destructive" className="bg-destructive/10 text-destructive border-transparent"><ShieldAlert className="w-3 h-3 mr-1"/> Critical</Badge>;
    case 'high':
      return <Badge variant="outline" className="bg-orange-500/10 text-orange-700 border-transparent"><AlertTriangle className="w-3 h-3 mr-1"/> High</Badge>;
    case 'medium':
      return <Badge variant="outline" className="bg-amber-500/10 text-amber-700 border-transparent"><AlertCircle className="w-3 h-3 mr-1"/> Medium</Badge>;
    case 'info':
      return <Badge variant="outline" className="bg-blue-500/10 text-blue-700 border-transparent"><Info className="w-3 h-3 mr-1"/> Info</Badge>;
    default:
      return <Badge variant="outline">{severity}</Badge>;
  }
}

export function ReconTable({ deals, tolerancePct = 10 }: { deals: ReconDeal[]; tolerancePct?: number }) {
  const queryClient = useQueryClient();
  const setDecisions = useSetDecisions();
  
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [filterCheck, setFilterCheck] = useState<string>("all");

  const allDiscrepancies = deals.flatMap(d => d.discrepancies);
  const checkTypes = Array.from(new Set(allDiscrepancies.map(d => d.checkType)));

  let filteredDeals = deals.filter(d => !d.clean);

  if (filterSeverity !== "all") {
    filteredDeals = filteredDeals.map(d => ({
      ...d,
      discrepancies: d.discrepancies.filter(disc => disc.severity === filterSeverity)
    })).filter(d => d.discrepancies.length > 0);
  }

  if (filterCheck !== "all") {
    filteredDeals = filteredDeals.map(d => ({
      ...d,
      discrepancies: d.discrepancies.filter(disc => disc.checkType === filterCheck)
    })).filter(d => d.discrepancies.length > 0);
  }

  // Sort deals by most severe discrepancy
  const severityScore = { critical: 4, high: 3, medium: 2, info: 1 };
  filteredDeals.sort((a, b) => {
    const aMax = Math.max(...a.discrepancies.map(d => severityScore[d.severity as keyof typeof severityScore] || 0));
    const bMax = Math.max(...b.discrepancies.map(d => severityScore[d.severity as keyof typeof severityScore] || 0));
    return bMax - aMax;
  });

  const handleDecision = (discrepancyId: string, action: "accept" | "keep" | "override", overrideValue?: string) => {
    setDecisions.mutate({
      data: { decisions: [{ discrepancyId, action, overrideValue }] }
    }, {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetReconQueryKey(), data);
      },
      onError: () => toast.error("Failed to save decision")
    });
  };

  const handleBulkAcceptDeal = (dealId: string) => {
    const deal = deals.find(d => d.id === dealId);
    if (!deal) return;
    const pendingDiscrepancies = deal.discrepancies.filter(d => d.decision === "pending" || d.decision === "keep");
    if (pendingDiscrepancies.length === 0) return;
    
    setDecisions.mutate({
      data: { 
        decisions: pendingDiscrepancies.map(d => ({ discrepancyId: d.id, action: "accept" }))
      }
    }, {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetReconQueryKey(), data);
        toast.success(`Accepted ${pendingDiscrepancies.length} suggestions for deal`);
      }
    });
  };

  // Bulk "accept all suggestions for this check type". Only discrepancies with
  // an actual suggested correction (targetProperty) are acceptable.
  const handleBulkAcceptCheckType = (checkType: string) => {
    const targets = allDiscrepancies.filter(
      d => d.checkType === checkType && !!d.targetProperty && (d.decision === "pending" || d.decision === "keep"),
    );
    if (targets.length === 0) {
      toast.info("No pending suggestions to accept for this check type");
      return;
    }
    setDecisions.mutate({
      data: { decisions: targets.map(d => ({ discrepancyId: d.id, action: "accept" })) }
    }, {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetReconQueryKey(), data);
        toast.success(`Accepted ${targets.length} ${checkType} suggestions`);
      },
      onError: () => toast.error("Failed to accept suggestions")
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold tracking-tight">Flagged Deals</h2>
        <div className="flex items-center gap-3">
          <Select value={filterSeverity} onValueChange={setFilterSeverity}>
            <SelectTrigger className="w-[140px] h-9 text-sm">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="info">Info</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={filterCheck} onValueChange={setFilterCheck}>
            <SelectTrigger className="w-[160px] h-9 text-sm">
              <SelectValue placeholder="Check Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Checks</SelectItem>
              {checkTypes.map(c => (
                <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {filterCheck !== "all" && (
            <Button
              size="sm"
              variant="outline"
              className="h-9 text-xs font-medium"
              onClick={() => handleBulkAcceptCheckType(filterCheck)}
            >
              <Check className="w-3.5 h-3.5 mr-1.5" />
              <span className="capitalize">Accept all {filterCheck}</span>
            </Button>
          )}
        </div>
      </div>

      {filteredDeals.length === 0 ? (
        <div className="text-center py-16 bg-muted/30 rounded-xl border border-dashed">
          <CheckCircle2 className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
          <h3 className="text-lg font-medium text-foreground">No discrepancies found</h3>
          <p className="text-sm text-muted-foreground">Adjust filters or load different data.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredDeals.map(deal => (
            <Card key={deal.id} className="overflow-hidden border-border/60 shadow-sm transition-all">
              <div className="bg-muted/30 border-b px-5 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <a href={deal.hubspotUrl} target="_blank" rel="noreferrer" className="text-base font-semibold hover:text-primary transition-colors flex items-center gap-1.5">
                    {deal.dealname}
                    <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
                  </a>
                  <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0.5 rounded-sm text-muted-foreground">ID {deal.id}</Badge>
                  <Badge variant="secondary" className="text-xs font-medium px-2 py-0.5 rounded-sm">{deal.pipeline}</Badge>
                  {deal.owner && (
                    <span className="text-xs text-muted-foreground">
                      AE: <span className="font-medium text-foreground/80">{deal.owner}</span>
                    </span>
                  )}
                  <DealSlackDraft deal={deal} />
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-8 text-xs font-medium"
                  onClick={() => handleBulkAcceptDeal(deal.id)}
                  disabled={deal.discrepancies.every(d => d.decision === "accept")}
                >
                  <Check className="w-3.5 h-3.5 mr-1.5" />
                  Accept All for Deal
                </Button>
              </div>
              <PricingPanel deal={deal} tolerancePct={tolerancePct} />
              <div className="divide-y divide-border/40">
                {groupByCheck(deal.discrepancies).map(group => (
                  <CheckGroup
                    key={group.checkType}
                    group={group}
                    onDecision={handleDecision}
                  />
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function fmtInt(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return Math.round(n).toLocaleString("en-US");
}

function fmtUnit(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function PricingPanel({ deal, tolerancePct }: { deal: ReconDeal; tolerancePct: number }) {
  const tol = tolerancePct / 100;
  const rows = deal.lineItems.map((li) => {
    const ac = li.addressableCustomers;
    const implied =
      li.price !== null && li.price > 0 && li.amount !== null
        ? li.amount / li.price
        : null;
    let delta: number | null = null;
    let flagged = false;
    if (implied !== null && ac !== null && ac !== 0) {
      delta = Math.round(((implied - ac) / ac) * 1000) / 10;
      flagged = Math.abs(implied - ac) / ac > tol;
    }
    return { li, ac, implied, delta, flagged };
  });

  return (
    <div className="px-5 py-3 bg-muted/15 border-b">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Addressable Customers &amp; Pricing
        </span>
        <span className="text-xs text-muted-foreground">
          Addressable customers are tracked per product (line item)
        </span>
      </div>
      <div className="overflow-x-auto rounded-md border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left font-semibold px-3 py-1.5">Product</th>
              <th className="text-right font-semibold px-3 py-1.5">Addressable</th>
              <th className="text-right font-semibold px-3 py-1.5">Price / Unit</th>
              <th className="text-right font-semibold px-3 py-1.5">Line Amount</th>
              <th className="text-right font-semibold px-3 py-1.5">Implied Customers</th>
              <th className="text-right font-semibold px-3 py-1.5">vs Addressable</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ li, ac, implied, delta, flagged }) => (
              <tr
                key={li.id}
                className={cn("border-b last:border-0", flagged && "bg-amber-50/60")}
              >
                <td className="px-3 py-1.5 font-medium text-foreground/90">{li.name}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{fmtInt(ac)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{fmtUnit(li.price)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{fmtUnit(li.amount)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums font-semibold">{fmtInt(implied)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {delta === null ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <span className={cn(flagged ? "text-amber-700 font-semibold" : "text-muted-foreground")}>
                      {delta > 0 ? "+" : ""}
                      {delta}%
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        Implied customers = line amount ÷ price per unit (tier-1 minimum price). Rows beyond
        the {tolerancePct}% tolerance vs that product's addressable customers are highlighted.
      </p>
    </div>
  );
}

interface CheckGroupData {
  checkType: string;
  checkLabel: string;
  topSeverity: string;
  rows: Discrepancy[];
}

const SEVERITY_ORDER: Record<string, number> = { critical: 4, high: 3, medium: 2, info: 1 };

function groupByCheck(discrepancies: Discrepancy[]): CheckGroupData[] {
  const map = new Map<string, CheckGroupData>();
  for (const d of discrepancies) {
    const existing = map.get(d.checkType);
    if (existing) {
      existing.rows.push(d);
      if ((SEVERITY_ORDER[d.severity] || 0) > (SEVERITY_ORDER[existing.topSeverity] || 0)) {
        existing.topSeverity = d.severity;
      }
    } else {
      map.set(d.checkType, {
        checkType: d.checkType,
        checkLabel: d.checkLabel,
        topSeverity: d.severity,
        rows: [d],
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => (SEVERITY_ORDER[b.topSeverity] || 0) - (SEVERITY_ORDER[a.topSeverity] || 0),
  );
}

function CheckGroup({
  group,
  onDecision,
}: {
  group: CheckGroupData;
  onDecision: (id: string, action: "accept" | "keep" | "override", val?: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const unresolved = group.rows.filter((r) => r.decision === "pending").length;
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="w-full flex items-center justify-between px-5 py-2.5 bg-background hover:bg-muted/30 transition-colors text-left">
        <div className="flex items-center gap-2.5">
          <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />
          <SeverityBadge severity={group.topSeverity} />
          <span className="text-sm font-semibold tracking-tight">{group.checkLabel}</span>
          <Badge variant="outline" className="text-[10px] bg-muted/40">{group.rows.length}</Badge>
        </div>
        {unresolved > 0 && (
          <span className="text-xs font-medium text-amber-600">{unresolved} pending</span>
        )}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="divide-y divide-border/40 border-t border-border/40">
          {group.rows.map((disc) => (
            <DiscrepancyRow key={disc.id} discrepancy={disc} onDecision={onDecision} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function DiscrepancyRow({ discrepancy, onDecision }: { discrepancy: Discrepancy, onDecision: (id: string, action: "accept"|"keep"|"override", val?: string) => void }) {
  const [isOverriding, setIsOverriding] = useState(false);
  const [overrideVal, setOverrideVal] = useState(discrepancy.overrideValue || "");

  const isResolved = discrepancy.decision !== "pending";
  const stateClass = discrepancy.decision === "accept" ? "bg-emerald-500/5" :
                     discrepancy.decision === "keep" ? "bg-muted/50" :
                     discrepancy.decision === "override" ? "bg-blue-500/5" : "";

  return (
    <div className={cn("p-4 transition-colors hover:bg-muted/20", stateClass)}>
      <div className="flex gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {discrepancy.productName ? (
                  <Badge variant="outline" className="text-[10px] bg-background">{discrepancy.productName}</Badge>
                ) : (
                  <span className="text-xs font-medium text-muted-foreground">Deal-level</span>
                )}
              </div>
              <p className="text-sm text-muted-foreground/90 leading-snug">{discrepancy.message}</p>
            </div>
            
            {/* Status Badge */}
            {isResolved && (
              <Badge variant="outline" className={cn(
                "capitalize text-xs font-medium border-transparent shadow-none",
                discrepancy.decision === "accept" ? "bg-emerald-100 text-emerald-800" :
                discrepancy.decision === "keep" ? "bg-slate-200 text-slate-700" :
                "bg-blue-100 text-blue-800"
              )}>
                {discrepancy.decision}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-4 gap-6 items-center bg-background rounded-md border p-3">
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 tracking-wider">Deal Value</div>
              <div className="text-sm font-medium text-destructive line-through decoration-destructive/50">{discrepancy.dealValue || "Empty"}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 tracking-wider">Truth (Line Item)</div>
              <div className="text-sm font-medium text-emerald-600">{discrepancy.lineItemValue || "Empty"}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 tracking-wider">Delta %</div>
              <div className="text-sm font-medium tabular-nums text-foreground/90">
                {discrepancy.deltaPct === null || discrepancy.deltaPct === undefined
                  ? "—"
                  : `${discrepancy.deltaPct > 0 ? "+" : ""}${discrepancy.deltaPct}%`}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 tracking-wider">Suggested Fix</div>
              <div className="text-sm font-medium bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded inline-block">
                {discrepancy.suggestedValue || "None"}
              </div>
            </div>
          </div>
        </div>

        <div className="w-48 flex flex-col gap-2 shrink-0 border-l pl-4 justify-center">
          {isOverriding ? (
            <div className="space-y-2">
              <Input 
                size={1}
                className="h-8 text-sm" 
                placeholder="Type value..." 
                value={overrideVal}
                onChange={e => setOverrideVal(e.target.value)}
                autoFocus
              />
              <div className="flex gap-2">
                <Button size="sm" variant="default" className="flex-1 h-7 text-xs" onClick={() => {
                  onDecision(discrepancy.id, "override", overrideVal);
                  setIsOverriding(false);
                }}>Save</Button>
                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setIsOverriding(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              <Button 
                size="sm" 
                variant={discrepancy.decision === "accept" ? "default" : "outline"} 
                className={cn("w-full justify-start h-8 text-xs font-medium", discrepancy.decision === "accept" && "bg-emerald-600 hover:bg-emerald-700 border-transparent text-white")}
                onClick={() => onDecision(discrepancy.id, "accept")}
              >
                <Check className="w-3.5 h-3.5 mr-2" />
                Accept Suggestion
              </Button>
              <Button 
                size="sm" 
                variant={discrepancy.decision === "keep" ? "secondary" : "outline"} 
                className="w-full justify-start h-8 text-xs font-medium"
                onClick={() => onDecision(discrepancy.id, "keep")}
              >
                <X className="w-3.5 h-3.5 mr-2" />
                Keep Deal Value
              </Button>
              <Button 
                size="sm" 
                variant={discrepancy.decision === "override" ? "secondary" : "ghost"} 
                className="w-full justify-start h-8 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setIsOverriding(true)}
              >
                <Edit2 className="w-3.5 h-3.5 mr-2" />
                {discrepancy.decision === "override" ? discrepancy.finalValue : "Manual Override"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Needed to satisfy the CheckCircle2 usage inside the no-discrepancies block
import { CheckCircle2 } from "lucide-react";
