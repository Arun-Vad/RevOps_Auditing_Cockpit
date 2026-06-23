import React, { useState } from "react";
import { useGetRecon, getGetReconQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { DataSourceControl } from "@/components/recon/DataSourceControl";
import { SummaryHeader } from "@/components/recon/SummaryHeader";
import { ConfigPanel } from "@/components/recon/ConfigPanel";
import { ReconTable } from "@/components/recon/ReconTable";
import { SlackDrafts } from "@/components/recon/SlackDrafts";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { data: recon, isLoading, isError, error } = useGetRecon({
    query: { queryKey: getGetReconQueryKey() }
  });

  const queryClient = useQueryClient();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-8 flex flex-col gap-6 max-w-[1400px] mx-auto">
        <div className="flex justify-between items-center">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-64" />
        </div>
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center p-4">
        <h2 className="text-xl font-semibold text-destructive mb-2">Failed to load reconciliation data</h2>
        <p className="text-muted-foreground">{String(error)}</p>
      </div>
    );
  }

  if (!recon || recon.source === "none") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full space-y-8 text-center">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">Recon-sider</h1>
            <p className="text-muted-foreground">Deal & Line-Item Reconciliation Cockpit</p>
          </div>
          <DataSourceControl source={recon?.source || "none"} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold tracking-tight text-primary">Recon-sider</h1>
            <div className="w-px h-6 bg-border mx-2" />
            <p className="text-sm text-muted-foreground font-medium">RevOps Auditing Cockpit</p>
          </div>
          <div className="flex items-center gap-3">
            <SlackDrafts />
            <a href="/api/recon/export/workbook" download className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-md hover:bg-muted">Export Workbook</a>
            <a href="/api/recon/export/import-csv" download className="text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors px-3 py-1.5 rounded-md shadow-sm">Export Import CSV</a>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-6 py-8 flex flex-col gap-8">
        <SummaryHeader summary={recon.summary} />
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
          <div className="lg:col-span-1 space-y-6">
            <ConfigPanel config={recon.config} />
            <DataSourceControl source={recon.source} />
          </div>
          <div className="lg:col-span-3">
            <ReconTable deals={recon.deals} tolerancePct={recon.config.deltaTolerancePct} />
          </div>
        </div>
      </main>
    </div>
  );
}
