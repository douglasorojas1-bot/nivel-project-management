import type { Express } from "express";
import { enqueuePDF, getJobStatus, getJobResult } from "../lib/pdf-queue";
import { renderPdfFromHtml, renderPdfFromUrl } from "../lib/pdf-renderer";
import { getCurrentUser, requireRole } from "../lib/permission-middleware";

const EXPORT_BASE_URL =
  process.env.EXPORT_BASE_URL ||
  process.env.PUBLIC_BASE_URL ||
  `http://127.0.0.1:${process.env.PORT ?? 5000}`;

export function setupPdfExportRoutes(app: Express): void {
  app.post("/api/exports/pdf", requireRole("Admin"), async (req, res) => {
    try {
      const { html } = req.body || {};
      if (!html) {
        console.error("Missing HTML in request");
        return res.status(400).json({ error: "Missing html" });
      }
      const { buffer, engine } = await renderPdfFromHtml(html);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader("X-Pdf-Engine", engine);
      res.send(buffer);
    } catch (e: any) {
      console.error("PDF generation error:", e);
      res
        .status(500)
        .json({ error: "PDF export failed", message: e?.message || "unknown" });
    }
  });

  app.post("/api/exports/pdf/from-url", requireRole("Admin"), async (req, res) => {
    try {
      const { projectId, reportType, charts, filename } = req.body || {};
      if (!projectId) {
        return res.status(400).json({ error: "Missing projectId" });
      }

      const params = new URLSearchParams();
      params.set("project", String(projectId));
      if (Array.isArray(charts) && charts.length > 0) {
        params.set("charts", charts.join(","));
      }
      if (typeof reportType === "string" && reportType.length > 0) {
        params.set("reportType", reportType);
      }

      const base = EXPORT_BASE_URL.replace(/\/$/, "");
      const exportUrl = `${base}/reports/export?${params.toString()}`;

      const { buffer, engine } = await renderPdfFromUrl(exportUrl, {
        waitUntilReady: "window.__EXPORT_READY === true",
        timeoutMs: 45000,
        format: "A4",
        printBackground: true,
        viewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
      });

      if (!buffer || buffer.length < 1024) {
        console.error("Export route produced unexpectedly small PDF buffer", {
          length: buffer?.length ?? 0,
          engine,
          exportUrl,
        });
        return res.status(502).json({
          error: "Export rendering failed",
          message: "PDF buffer was empty",
        });
      }

      const outputName = filename || `report_${Date.now()}.pdf`;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${outputName}"`,
      );
      res.setHeader("X-Pdf-Engine", engine);
      res.send(buffer);
    } catch (error) {
      console.error("URL-based PDF export failed:", error);
      res.status(500).json({
        error: "URL PDF export failed",
        message: (error as Error)?.message || "unknown",
      });
    }
  });

  app.post("/api/exports/pdf/jobs", requireRole("Admin"), async (req, res) => {
    try {
      const user = getCurrentUser(req);
      const { html, filename } = req.body || {};
      if (!html) {
        console.warn("PDF job rejected: missing html payload");
        return res.status(400).json({ error: "Missing html" });
      }

      if (typeof html !== "string") {
        console.warn("PDF job rejected: html payload must be string");
        return res.status(400).json({ error: "Invalid html payload" });
      }

      const id = enqueuePDF(html, filename || `report_${Date.now()}.pdf`, user.id);
      res.json({ jobId: id });
    } catch (e: any) {
      console.error("Failed to enqueue PDF job:", e);
      res
        .status(500)
        .json({ error: e?.message || "Failed to enqueue PDF job" });
    }
  });

  app.get("/api/exports/pdf/jobs/:id", (req, res) => {
    try {
      const user = getCurrentUser(req);
      const st = getJobStatus(req.params.id, user.id);
      if (!st) {
        return res.status(404).json({ error: "Job not found or access denied" });
      }
      res.json(st);
    } catch (error) {
      console.error("PDF job status error:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  app.get("/api/exports/pdf/jobs/:id/download", (req, res) => {
    try {
      const user = getCurrentUser(req);
      const result = getJobResult(req.params.id, user.id);
      if (!result) {
        return res.status(404).json({ error: "Not ready or access denied" });
      }
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${result.filename}"`,
      );
      res.send(result.pdf);
    } catch (error) {
      console.error("PDF job download error:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });
}
