// Platform admin routes: manage operators, see platform stats, approve KYC.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { requirePlatformAdmin } from "../middleware/auth";

const platform = new Hono<HonoEnv>();
platform.use("*", requirePlatformAdmin);

// ---- Operators list ----
platform.get("/operators", async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const kyc = url.searchParams.get("kyc");
  const operators = await prisma.operator.findMany({
    where: kyc ? { kycStatus: kyc as any } : {},
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { kiosks: true, jobs: true } } },
  });
  return c.json({ operators });
});

// ---- Operator detail ----
platform.get("/operators/:id", async (c) => {
  const prisma = c.var.prisma;
  const op = await prisma.operator.findUnique({
    where: { id: c.req.param("id") },
    include: { pricing: true, kiosks: true, _count: { select: { jobs: true } } },
  });
  if (!op) return c.json({ error: "Not found" }, 404);
  return c.json({ operator: op });
});

// ---- Approve/reject KYC ----
platform.patch("/operators/:id/kyc", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const parsed = z.object({
    status: z.enum(["APPROVED", "REJECTED"]),
    notes: z.string().optional(),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const op = await prisma.operator.update({
    where: { id: c.req.param("id") },
    data: {
      kycStatus: parsed.data.status,
      kycNotes: parsed.data.notes,
      kycReviewedAt: new Date(),
    },
  });
  return c.json({ operator: op });
});

// ---- Override commission for an operator ----
platform.patch("/operators/:id/commission", async (c) => {
  const prisma = c.var.prisma;
  const { commissionPct } = await c.req.json();
  const op = await prisma.operator.update({
    where: { id: c.req.param("id") },
    data: { commissionPct },
  });
  return c.json({ operator: op });
});

// ---- Suspend operator ----
platform.post("/operators/:id/suspend", async (c) => {
  const prisma = c.var.prisma;
  const op = await prisma.operator.update({
    where: { id: c.req.param("id") },
    data: { isActive: false },
  });
  return c.json({ operator: op });
});

// ---- Platform stats ----
platform.get("/stats", async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const range = url.searchParams.get("range") || "month";
  let from = new Date();
  if (range === "today") from.setHours(0, 0, 0, 0);
  else if (range === "week") from.setDate(from.getDate() - 7);
  else if (range === "month") from.setDate(from.getDate() - 30);
  else from = new Date(0);

  const [operators, kiosks, jobs, revenue] = await Promise.all([
    prisma.operator.count(),
    prisma.kiosk.count({ where: { isActive: true } }),
    prisma.job.count({ where: { state: "PRINTED_OK", printedAt: { gte: from } } }),
    prisma.job.aggregate({
      where: { state: "PRINTED_OK", printedAt: { gte: from } },
      _sum: { amount: true, platformCommission: true, sheetCount: true },
    }),
  ]);

  return c.json({
    operators,
    kiosks,
    jobsInRange: jobs,
    grossRevenue: revenue._sum.amount || 0,
    platformRevenue: revenue._sum.platformCommission || 0,
    sheetsPrinted: revenue._sum.sheetCount || 0,
    range,
  });
});

// ---- Form templates management ----
platform.get("/templates", async (c) => {
  const prisma = c.var.prisma;
  const templates = await prisma.formTemplate.findMany({ orderBy: { createdAt: "desc" } });
  return c.json({ templates });
});

platform.post("/templates", async (c) => {
  const prisma = c.var.prisma;
  const form = await c.req.formData();
  const pdf = form.get("pdf") as File | null;
  if (!pdf) return c.json({ error: "No PDF uploaded" }, 400);
  if (pdf.size > 10 * 1024 * 1024) return c.json({ error: "PDF too large (max 10MB)" }, 413);

  const name = form.get("name")?.toString() || "";
  const category = form.get("category")?.toString() || "other";
  const description = form.get("description")?.toString() || "";
  const fieldsJson = form.get("fieldsJson")?.toString() || "[]";
  const pageCount = parseInt(form.get("pageCount")?.toString() || "1", 10);
  const language = form.get("language")?.toString() || "en";

  try { JSON.parse(fieldsJson); } catch { return c.json({ error: "fieldsJson must be valid JSON" }, 400); }

  const id = crypto.randomUUID();
  const key = `templates/${id}.pdf`;
  const { uploadFile } = await import("../lib/r2");
  await uploadFile(c.env, key, await pdf.arrayBuffer(), "application/pdf");

  const tpl = await prisma.formTemplate.create({
    data: {
      id,
      name,
      category,
      description,
      fieldsJson,
      pdfTemplateKey: key,
      pageCount,
      language,
    },
  });
  return c.json({ template: tpl });
});

platform.patch("/templates/:id", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const tpl = await prisma.formTemplate.update({
    where: { id: c.req.param("id") },
    data: body,
  });
  return c.json({ template: tpl });
});

platform.delete("/templates/:id", async (c) => {
  const prisma = c.var.prisma;
  await prisma.formTemplate.update({
    where: { id: c.req.param("id") },
    data: { isActive: false },
  });
  return c.json({ ok: true });
});

export default platform;
