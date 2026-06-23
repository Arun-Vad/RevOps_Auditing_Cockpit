import React, { useMemo, useState } from "react";
import type { ReconDeal } from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slack, Send, Check } from "lucide-react";
import { toast } from "sonner";

function buildDealMessage(deal: ReconDeal): { message: string; changeCount: number } {
  const owner = deal.owner?.trim() || "there";
  const firstName = owner.split(" ")[0];

  // For each discrepancy, prefer the resolved value (accepted / overridden);
  // fall back to the suggested fix so the demo always shows something useful.
  const lines: string[] = [];
  let changeCount = 0;
  for (const d of deal.discrepancies) {
    const to = d.finalValue ?? d.suggestedValue;
    if (!to) continue;
    changeCount += 1;
    const scope = d.productName ? ` (${d.productName})` : "";
    lines.push(`  • ${d.checkLabel}${scope}: ${d.dealValue} → ${to}`);
  }

  const body = [
    `Hi ${firstName}, quick heads-up from RevOps on *${deal.dealname}* — reconciling against the Finance line items, I'm planning to update the following in HubSpot:`,
    "",
    ...lines,
    "",
    "Shout if any of these look off before I apply them — otherwise I'll push the updates EOD. Thanks!",
  ].join("\n");

  return { message: body.trim(), changeCount };
}

export function DealSlackDraft({ deal }: { deal: ReconDeal }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const { message, changeCount } = useMemo(() => buildDealMessage(deal), [deal]);
  const owner = deal.owner?.trim() || "Unassigned";

  const handleSend = () => {
    // Demo only — no real Slack call is made.
    setSent(true);
    toast.success(`Sent to ${owner} on Slack`, {
      description: "Demo — no message actually left the building.",
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setSent(false);
      }}
    >
      <DialogTrigger asChild>
        <button
          title={`Draft a Slack message to ${owner}`}
          className="inline-flex items-center justify-center h-7 w-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <Slack className="w-4 h-4" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Slack className="w-4 h-4 text-[#4A154B]" />
            Notify {owner}
          </DialogTitle>
          <DialogDescription>
            Draft message about <span className="font-medium text-foreground">{deal.dealname}</span>{" "}
            for its deal owner. {changeCount} change{changeCount === 1 ? "" : "s"} included.
            (Demo — sending is simulated.)
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-card">
          <div className="flex items-center gap-2 px-4 py-2.5 border-b bg-muted/30">
            <div className="h-7 w-7 rounded-md bg-[#4A154B] text-white flex items-center justify-center text-xs font-semibold">
              {owner
                .split(" ")
                .map((p) => p[0])
                .slice(0, 2)
                .join("")}
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold leading-none">{owner}</span>
              <span className="text-[11px] text-muted-foreground">Direct message · RevOps</span>
            </div>
            <Badge variant="secondary" className="ml-auto text-[10px]">
              {changeCount} change{changeCount === 1 ? "" : "s"}
            </Badge>
          </div>
          <pre className="px-4 py-3 text-xs whitespace-pre-wrap font-sans text-foreground/90 leading-relaxed max-h-[40vh] overflow-y-auto">
            {message}
          </pre>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          {sent ? (
            <Button disabled className="bg-emerald-600 hover:bg-emerald-600">
              <Check className="w-4 h-4 mr-1.5" />
              Sent to {owner.split(" ")[0]}
            </Button>
          ) : (
            <Button onClick={handleSend} className="bg-[#4A154B] hover:bg-[#4A154B]/90">
              <Send className="w-4 h-4 mr-1.5" />
              Send to AE
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
