// Specialty job creation: templates and photo presets.
// These create "ready to pay" jobs with a pre-built PDF uploaded to R2.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { optionalCustomer } from "../middleware/auth";
import { jobFileKey, uploadFile } from "../lib/r2";
import { fillTemplate } from "../services/templateFill";
import { buildPhotoSheet, sheetsForPhotoPreset, PHOTO_PRESETS } from "../services/photoPreset";
import { priceJob, sheetsFor } from "../services/pricing";
import { getStatus as paperStatus } from "../services/paper";

const specialty = new Hono<HonoEnv>();

// ---- Create a job from a filled template ----
specialty.post("/templates/:id/create-job", optionalCustomer, async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const kioskId = url.searchParams.get("kiosk");
  if (!kioskId) return c.json({ error: "Missing kiosk id" }, 400);

  const body = await c.req.json();
  const parsed = z.object({
    data: z.record(z.string(), z.string()),
    copies: z.number().int().min(1).max(20).default(1),
    mode: z.enum(["BW", "COLOR"]).default("BW"),
    doubleSided: z.boolean().default(false),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const template = await prisma.formTemplate.findUnique({ where: { id: c.req.param("id") } });
  if (!template || !template.isActive) return c.json({ error: "Template not found" }, 404);

  const kiosk = await prisma.kiosk.findUnique({
    where: { id: kioskId },
    include: { operator: true },
  });
  if (!kiosk || !kiosk.isActive) return c.json({ error: "Kiosk unavailable" }, 404);

  // Validate required fields
  const fields = JSON.parse(template.fieldsJson);
  for (const f of fields) {
    if (f.required && !parsed.data.data[f.name]) {
      return c.json({ error: `Missing required field: ${f.label}` }, 400);
    }
  }

  // Build filled PDF
  let filledPdf: Uint8Array;
  try {
    filledPdf = await fillTemplate(c.env, {
      templatePdfKey: template.pdfTemplateKey,
      fields,
      data: parsed.data.data,
    });
  } catch (e: any) {
    return c.json({ error: "Template fill failed", details: e.message }, 500);
  }

  // Create job + upload filled PDF
  const jobId = crypto.randomUUID();
  const fileId = crypto.randomUUID();
  const key = jobFileKey(kiosk.operatorId, jobId, fileId, ".pdf");
  await uploadFile(c.env, key, filledPdf, "application/pdf");

  const pageCount = template.pageCount;
  const platformPct = parseFloat(c.env.PLATFORM_COMMISSION_PCT);
  const breakdown = await priceJob(
    prisma,
    kiosk.operatorId,
    [{ pageCount, copies: parsed.data.copies, mode: parsed.data.mode, doubleSided: parsed.data.doubleSided }],
    "TEMPLATE",
    platformPct
  );

  const job = await prisma.job.create({
    data: {
      id: jobId,
      operatorId: kiosk.operatorId,
      kioskId: kiosk.id,
      customerId: c.var.customerId || null,
      kind: "TEMPLATE",
      multiMode: "single",
      templateId: template.id,
      templateData: JSON.stringify(parsed.data.data),
      originalName: `${template.name}.pdf`,
      fileType: "application/pdf",
      fileKey: key,
      pageCount,
      copies: parsed.data.copies,
      mode: parsed.data.mode,
      doubleSided: parsed.data.doubleSided,
      sheetCount: breakdown.sheets,
      unitRate: breakdown.sheets > 0 ? breakdown.subtotal / breakdown.sheets : 0,
      subtotal: breakdown.subtotal,
      platformCommission: breakdown.platformCommission,
      operatorAmount: breakdown.operatorAmount,
      amount: breakdown.total,
      state: "CREATED",
      files: {
        create: {
          id: fileId,
          position: 1,
          originalName: `${template.name}.pdf`,
          fileType: "application/pdf",
          fileKey: key,
          pageCount,
          copies: parsed.data.copies,
          mode: parsed.data.mode,
          doubleSided: parsed.data.doubleSided,
          sheetCount: breakdown.sheets,
          amount: breakdown.total,
        },
      },
    },
  });

  const paper = await paperStatus(prisma, kiosk.id);
  return c.json({
    jobId: job.id,
    amount: breakdown.total,
    sheets: breakdown.sheets,
    paper: paper ? { enabled: paper.enabled, available: paper.available, ok: !paper.enabled || paper.available >= breakdown.sheets } : null,
  });
});

// ---- Create a job from a photo preset ----
specialty.get("/photo/presets", (c) =>
  c.json({ presets: Object.values(PHOTO_PRESETS) })
);

specialty.post("/photo/create-job", optionalCustomer, async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const kioskId = url.searchParams.get("kiosk");
  if (!kioskId) return c.json({ error: "Missing kiosk id" }, 400);

  const form = await c.req.formData();
  const photo = form.get("photo") as File | null;
  const preset = form.get("preset")?.toString() || "";
  const copies = parseInt(form.get("copies")?.toString() || "8", 10);
  const mode = (form.get("mode")?.toString() || "COLOR") as "BW" | "COLOR";

  if (!photo) return c.json({ error: "No photo uploaded" }, 400);
  if (!PHOTO_PRESETS[preset]) return c.json({ error: "Invalid preset" }, 400);
  if (photo.size > 15 * 1024 * 1024) return c.json({ error: "Photo too large (max 15MB)" }, 413);

  const kiosk = await prisma.kiosk.findUnique({
    where: { id: kioskId },
    include: { operator: true },
  });
  if (!kiosk || !kiosk.isActive) return c.json({ error: "Kiosk unavailable" }, 404);
  if (!kiosk.hasPhoto) return c.json({ error: "This kiosk doesn't support photo prints" }, 400);

  // Upload original photo temporarily
  const jobId = crypto.randomUUID();
  const origId = crypto.randomUUID();
  const origExt = (photo.name.split(".").pop() || "jpg").toLowerCase();
  const origKey = jobFileKey(kiosk.operatorId, jobId, origId + "_src", "." + origExt);
  await uploadFile(c.env, origKey, await photo.arrayBuffer(), photo.type || "image/jpeg");

  // Build arranged PDF
  let sheetPdf: Uint8Array;
  try {
    sheetPdf = await buildPhotoSheet(c.env, origKey, photo.type || "image/jpeg", preset, copies);
  } catch (e: any) {
    return c.json({ error: "Photo sheet build failed", details: e.message }, 500);
  }
  // Delete the original
  try { await c.env.FILES.delete(origKey); } catch { /* ignore */ }

  const fileId = crypto.randomUUID();
  const sheetKey = jobFileKey(kiosk.operatorId, jobId, fileId, ".pdf");
  await uploadFile(c.env, sheetKey, sheetPdf, "application/pdf");

  const sheets = sheetsForPhotoPreset(preset, copies);
  const platformPct = parseFloat(c.env.PLATFORM_COMMISSION_PCT);
  // For photos we price by sheet, not by page × copies
  const breakdown = await priceJob(
    prisma,
    kiosk.operatorId,
    [{ pageCount: sheets, copies: 1, mode, doubleSided: false }],
    "PHOTO",
    platformPct
  );

  const job = await prisma.job.create({
    data: {
      id: jobId,
      operatorId: kiosk.operatorId,
      kioskId: kiosk.id,
      customerId: c.var.customerId || null,
      kind: "PHOTO",
      multiMode: "single",
      photoPreset: preset,
      originalName: `${PHOTO_PRESETS[preset].label} x${copies}.pdf`,
      fileType: "application/pdf",
      fileKey: sheetKey,
      pageCount: sheets,
      copies: 1,
      mode,
      doubleSided: false,
      sheetCount: sheets,
      unitRate: breakdown.sheets > 0 ? breakdown.subtotal / breakdown.sheets : 0,
      subtotal: breakdown.subtotal,
      platformCommission: breakdown.platformCommission,
      operatorAmount: breakdown.operatorAmount,
      amount: breakdown.total,
      state: "CREATED",
      files: {
        create: {
          id: fileId,
          position: 1,
          originalName: `${PHOTO_PRESETS[preset].label} x${copies}.pdf`,
          fileType: "application/pdf",
          fileKey: sheetKey,
          pageCount: sheets,
          copies: 1,
          mode,
          doubleSided: false,
          sheetCount: sheets,
          amount: breakdown.total,
        },
      },
    },
  });

  return c.json({
    jobId: job.id,
    amount: breakdown.total,
    sheets,
    presetLabel: PHOTO_PRESETS[preset].label,
  });
});

export default specialty;
