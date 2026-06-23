import React, { useState } from "react";
import { useGetSlackDrafts, getGetSlackDraftsQueryKey } from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";

export function SlackDrafts() {
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useGetSlackDrafts({
    query: { queryKey: getGetSlackDraftsQueryKey(), enabled: open },
  });

  const drafts = data?.drafts ?? [];

  const copy = (text: string, owner: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(`Copied draft for ${owner}`))
      .catch(() => toast.error("Could not copy to clipboard"));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-md hover:bg-muted">
          Slack Drafts
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Draft AE notifications</DialogTitle>
          <DialogDescription>
            One draft message per deal owner, summarising the changes you've accepted or
            overridden on their deals. Review, then copy into Slack. (These are drafts —
            nothing is sent automatically.)
          </DialogDescription>
        </DialogHeader>

        {isLoading && (
          <p className="text-sm text-muted-foreground py-8 text-center">Building drafts…</p>
        )}
        {isError && (
          <p className="text-sm text-destructive py-8 text-center">Failed to load drafts.</p>
        )}
        {!isLoading && !isError && drafts.length === 0 && (
          <p className="text-sm text-muted-foreground py-8 text-center">
            No changes have been decided yet. Accept or override some flagged checks first,
            then come back here to draft the notifications.
          </p>
        )}

        {drafts.length > 0 && (
          <ScrollArea className="max-h-[60vh] pr-3">
            <div className="space-y-4">
              {drafts.map((d) => (
                <div key={d.owner} className="rounded-lg border bg-card">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/30">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{d.owner}</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {d.changeCount} change{d.changeCount === 1 ? "" : "s"} ·{" "}
                        {d.dealCount} deal{d.dealCount === 1 ? "" : "s"}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => copy(d.message, d.owner)}
                    >
                      Copy
                    </Button>
                  </div>
                  <pre className="px-4 py-3 text-xs whitespace-pre-wrap font-sans text-foreground/90 leading-relaxed">
                    {d.message}
                  </pre>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
