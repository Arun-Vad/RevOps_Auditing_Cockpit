import React, { useRef } from "react";
import { useLoadSample, useUploadData, getGetReconQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, Database, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

export function DataSourceControl({ source }: { source: string }) {
  const queryClient = useQueryClient();
  const loadSample = useLoadSample();
  const uploadData = useUploadData();

  const dealsFileRef = useRef<HTMLInputElement>(null);
  const lineItemsFileRef = useRef<HTMLInputElement>(null);

  const handleLoadSample = () => {
    loadSample.mutate(undefined, {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetReconQueryKey(), data);
        toast.success("Sample data loaded");
      },
      onError: () => {
        toast.error("Failed to load sample data");
      }
    });
  };

  const handleUpload = async () => {
    const dealsFile = dealsFileRef.current?.files?.[0];
    const lineItemsFile = lineItemsFileRef.current?.files?.[0];

    if (!dealsFile || !lineItemsFile) {
      toast.error("Please select both deals and line items CSV files");
      return;
    }

    try {
      const dealsCsv = await dealsFile.text();
      const lineItemsCsv = await lineItemsFile.text();

      uploadData.mutate({ data: { dealsCsv, lineItemsCsv } }, {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetReconQueryKey(), data);
          toast.success("Data uploaded and reconciled");
        },
        onError: () => {
          toast.error("Failed to process uploaded files");
        }
      });
    } catch (err) {
      toast.error("Error reading files");
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Database className="w-5 h-5 text-primary" />
          Data Source
        </CardTitle>
        <CardDescription>
          {source === "none" ? "Load data to begin reconciliation." : `Currently using ${source} data.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <Button 
            variant="outline" 
            className="w-full justify-start font-medium" 
            onClick={handleLoadSample}
            disabled={loadSample.isPending || uploadData.isPending}
          >
            <Database className="w-4 h-4 mr-2 text-muted-foreground" />
            Load Realistic Sample Data
          </Button>
          <div className="text-xs text-muted-foreground flex gap-3 px-1">
            <a href="/api/recon/example/deals.csv" download className="hover:underline hover:text-primary">Download Example Deals</a>
            <span>•</span>
            <a href="/api/recon/example/line-items.csv" download className="hover:underline hover:text-primary">Download Example Line Items</a>
          </div>
        </div>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground font-semibold">Or Upload Custom</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Deals CSV</label>
            <input 
              type="file" 
              accept=".csv"
              ref={dealsFileRef}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Line Items CSV</label>
            <input 
              type="file" 
              accept=".csv"
              ref={lineItemsFileRef}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <Button 
            className="w-full" 
            onClick={handleUpload}
            disabled={loadSample.isPending || uploadData.isPending}
          >
            {uploadData.isPending ? "Processing..." : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload & Reconcile
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
