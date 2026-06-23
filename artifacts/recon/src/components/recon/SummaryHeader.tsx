import React from "react";
import { ReconSummary } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { FileWarning, CheckCircle2, DollarSign, Activity } from "lucide-react";

export function SummaryHeader({ summary }: { summary: ReconSummary }) {
  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

  const formatPct = (val: number, total: number) => {
    if (total === 0) return "0%";
    return `${Math.round((val / total) * 100)}%`;
  };

  return (
    <div className="space-y-4">
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Deals Checked</p>
              <p className="text-3xl font-bold">{summary.totalDeals}</p>
            </div>
            <div className="p-3 bg-primary/10 rounded-lg">
              <Activity className="w-5 h-5 text-primary" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <span className="text-destructive font-medium">{summary.flaggedDeals} flagged</span>
            <span>•</span>
            <span className="text-emerald-600 font-medium">{summary.cleanDeals} clean</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Discrepancies</p>
              <p className="text-3xl font-bold">{summary.totalDiscrepancies}</p>
            </div>
            <div className="p-3 bg-amber-500/10 rounded-lg">
              <FileWarning className="w-5 h-5 text-amber-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <span className="text-emerald-600 font-medium">{summary.resolvedDiscrepancies} resolved</span>
            <span>({formatPct(summary.resolvedDiscrepancies, summary.totalDiscrepancies)})</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Accepted Impact</p>
              <p className="text-3xl font-bold text-emerald-600">{formatCurrency(summary.amountImpactTotal)}</p>
            </div>
            <div className="p-3 bg-emerald-500/10 rounded-lg">
              <DollarSign className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
          <div className="mt-4 text-sm text-muted-foreground">
            out of {formatCurrency(summary.amountImpactPotential)} potential
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Top Issue</p>
              <p className="text-xl font-bold truncate">
                {summary.countsByCheckType.length > 0 ? summary.countsByCheckType[0].checkLabel : "None"}
              </p>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <CheckCircle2 className="w-5 h-5 text-muted-foreground" />
            </div>
          </div>
          <div className="mt-4 text-sm text-muted-foreground truncate">
            {summary.countsByCheckType.length > 0 ? `${summary.countsByCheckType[0].count} flags` : "All clear"}
          </div>
        </CardContent>
      </Card>
    </div>

    {summary.countsByCheckType.length > 0 && (
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">
              Counts by check
            </span>
            {summary.countsByCheckType.map((c) => (
              <div
                key={c.checkType}
                className="flex items-center gap-2 rounded-md border bg-muted/30 px-2.5 py-1"
              >
                <span className="text-sm font-medium text-foreground/90">{c.checkLabel}</span>
                <span className="text-sm font-bold tabular-nums text-primary">{c.count}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )}
    </div>
  );
}
