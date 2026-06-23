import { Router, type IRouter } from "express";
import { UploadDataBody, UpdateConfigBody, SetDecisionsBody } from "@workspace/api-zod";
import {
  buildResult,
  loadSample,
  uploadData,
  updateConfig,
  setDecisions,
} from "../recon/state";
import { buildWorkbook, buildImportCsv, buildSlackDrafts } from "../recon/exports";
import {
  exampleDealsCsv,
  exampleLineItemsCsv,
} from "../recon/csv";
import type { DecisionAction } from "../recon/types";

const router: IRouter = Router();

router.get("/recon", (_req, res) => {
  res.json(buildResult());
});

router.post("/recon/load-sample", (_req, res) => {
  res.json(loadSample());
});

router.post("/recon/upload", (req, res) => {
  const parsed = UploadDataBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid upload payload." });
  }
  try {
    const result = uploadData(parsed.data.dealsCsv, parsed.data.lineItemsCsv);
    return res.json(result);
  } catch (err) {
    return res
      .status(400)
      .json({ error: err instanceof Error ? err.message : "Failed to parse CSV." });
  }
});

router.patch("/recon/config", (req, res) => {
  const parsed = UpdateConfigBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid config payload." });
  }
  return res.json(updateConfig(parsed.data));
});

router.put("/recon/decisions", (req, res) => {
  const parsed = SetDecisionsBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid decisions payload." });
  }
  const items = parsed.data.decisions.map((d) => ({
    discrepancyId: d.discrepancyId,
    action: d.action as DecisionAction,
    overrideValue: d.overrideValue ?? null,
  }));
  return res.json(setDecisions(items));
});

router.get("/recon/export/workbook", async (_req, res) => {
  const buffer = await buildWorkbook();
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="recon-workbook.xlsx"',
  );
  res.send(buffer);
});

router.get("/recon/export/import-csv", (_req, res) => {
  const csv = buildImportCsv();
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="hubspot-deal-update-import.csv"',
  );
  res.send(csv);
});

router.get("/recon/slack-drafts", (_req, res) => {
  res.json({ drafts: buildSlackDrafts() });
});

router.get("/recon/example/deals.csv", (_req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="deals.csv"');
  res.send(exampleDealsCsv());
});

router.get("/recon/example/line-items.csv", (_req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="line_items.csv"',
  );
  res.send(exampleLineItemsCsv());
});

export default router;
