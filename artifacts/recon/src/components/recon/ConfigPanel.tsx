import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ReconConfig, useUpdateConfig, getGetReconQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Settings2 } from "lucide-react";
import { toast } from "sonner";

const configSchema = z.object({
  deltaTolerancePct: z.coerce.number().min(0).max(100),
  utilizationPct: z.coerce.number().min(0).max(100),
  dateWindowDays: z.coerce.number().min(0),
  contractTermMonths: z.coerce.number().min(1),
});

export function ConfigPanel({ config }: { config: ReconConfig }) {
  const updateConfig = useUpdateConfig();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof configSchema>>({
    resolver: zodResolver(configSchema),
    defaultValues: {
      deltaTolerancePct: config.deltaTolerancePct,
      utilizationPct: config.utilizationPct,
      dateWindowDays: config.dateWindowDays,
      contractTermMonths: config.contractTermMonths,
    },
  });

  const onSubmit = (values: z.infer<typeof configSchema>) => {
    updateConfig.mutate({ data: values }, {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetReconQueryKey(), data);
        toast.success("Configuration updated", { description: "Reconciliation engine re-ran successfully." });
      },
      onError: () => {
        toast.error("Failed to update config");
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Settings2 className="w-5 h-5 text-primary" />
          Engine Tolerances
        </CardTitle>
        <CardDescription>Adjust assumptions and re-run.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="deltaTolerancePct"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Delta Tolerance (%)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} className="h-8 text-sm" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="utilizationPct"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Utilization (%)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} className="h-8 text-sm" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dateWindowDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Date Window (Days)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} className="h-8 text-sm" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contractTermMonths"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Term (Months)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} className="h-8 text-sm" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Button 
              type="submit" 
              className="w-full h-8 text-xs font-medium" 
              disabled={updateConfig.isPending}
            >
              {updateConfig.isPending ? "Running..." : "Apply & Re-run"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
