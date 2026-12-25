// Customer routes: saved documents, reprint, order history.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { requireCustomer } from "../middleware/auth";
import { savedDocKey, uploadFile, getFile } from "../lib/r2";
import { priceJob } from "../services/pricing";
import { sheetsFor } from "../services/pricing";

const customer = new Hono<HonoEnv>();
customer.use("*", requireCustomer);

// ---- Profile ----
customer.get("/me", async (c) => {
  const prisma = c.var.prisma;
  const me = await prisma.customer.findUnique({
    where: { id: c.var.customerId },
    include: { savedDocuments: { orderBy: { createdAt: "desc" } } },
  });
  return c.json({ customer: me });
});

customer.patch("/me", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const parsed = z.object({
    name: z.string().optional(),
    email: z.string().email().optional(),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);
  const me = await prisma.customer.update({
    where: { id: c.var.customerId },
    data: parsed.data,
  });
  return c.json({ customer: me });
});

// ---- Saved documents (1-click reprint library) ----
customer.get("/documents", async (c) => {
  const prisma = c.var.prisma;
  const docs = await prisma.savedDocument.findMany({
    where: { customerId: c.var.customerId },
    orderBy: { lastUsedAt: "desc" },
  });
  return c.json({ documents: docs });
});

customer.post("/documents", async (c) => {
  const prisma = c.var.prisma;
  const form = await c.req.formData();
  const file = form.get("file") as File | null;
  const name = form.get("name")?.toString() || file?.name || "Untitled";
  const category = form.get("category")?.toString() || "other";
  if (!file) return c.json({ error: "No file" }, 400);
  if (file.size > 25 * 1024 * 1024) return c.json({ error: "File too large (max 25MB)" }, 413);

  const docId = crypto.randomUUID();
  const ext = (file.name.split(".").pop() || "bin").toLowerCase();
  const key = savedDocKey(c.var.customerId!, docId, "." + ext);
  const buf = await file.arrayBuffer();
  await uploadFile(c.env, key, buf, file.type || "application/octet-stream");

  const doc = await prisma.savedDocument.create({
    data: {
      id: docId,
      customerId: c.var.customerId!,
      name,
      category,
      fileKey: key,
      fileType: file.type,
      sizeBytes: file.size,
    },
  });
  return c.json({ document: doc });
});

customer.delete("/documents/:id", async (c) => {
  const prisma = c.var.prisma;
  const doc = await prisma.savedDocument.findUnique({ where: { id: c.req.param("id") } });
  if (!doc || doc.customerId !== c.var.customerId) {
    return c.json({ error: "Not found" }, 404);
  }
  try { await c.env.FILES.delete(doc.fileKey); } catch { /* best effort */ }
  await prisma.savedDocument.delete({ where: { id: doc.id } });
  return c.json({ ok: true });
});

// ---- 1-click reprint from saved document ----
customer.post("/documents/:id/reprint", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const parsed = z.object({
    kioskId: z.string(),
    copies: z.number().int().min(1).max(50).default(1),
    mode: z.enum(["BW", "COLOR"]).default("BW"),
    doubleSided: z.boolean().default(false),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const doc = await prisma.savedDocument.findUnique({ where: { id: c.req.param("id") } });
  if (!doc || doc.customerId !== c.var.customerId) {
    return c.json({ error: "Not found" }, 404);
  }

  const kiosk = await prisma.kiosk.findUnique({
    where: { id: parsed.data.kioskId },
    include: { operator: { include: { pricing: true } } },
  });
  if (!kiosk || !kiosk.isActive) return c.json({ error: "Kiosk unavailable" }, 404);

  const pageCount = doc.pageCount || 1;
  const platformPct = parseFloat(c.env.PLATFORM_COMMISSION_PCT);
  const breakdown = await priceJob(
    prisma,
    kiosk.operatorId,
    [{ pageCount, copies: parsed.data.copies, mode: parsed.data.mode, doubleSided: parsed.data.doubleSided }],
    "REPRINT",
    platformPct
  );

  // Create a job that references the saved doc (we'll copy the R2 key into the job)
  const jobFileId = crypto.randomUUID();
  const job = await prisma.job.create({
    data: {
      operatorId: kiosk.operatorId,
      kioskId: kiosk.id,
      customerId: c.var.customerId!,
      kind: "REPRINT",
      multiMode: "single",
      originalName: doc.name,
      fileType: doc.fileType,
      fileKey: doc.fileKey, // reuse saved doc R2 object (we'll NOT delete this one)
      pageCount,
      copies: parsed.data.copies,
      mode: parsed.data.mode,
      doubleSided: parsed.data.doubleSided,
      sheetCount: breakdown.sheets,
      subtotal: breakdown.subtotal,
      platformCommission: breakdown.platformCommission,
      operatorAmount: breakdown.operatorAmount,
      amount: breakdown.total,
      state: "CREATED",
      files: {
        create: {
          id: jobFileId,
          position: 1,
          originalName: doc.name,
          fileType: doc.fileType,
          fileKey: doc.fileKey, // reused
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

  // Update last used
  await prisma.savedDocument.update({
    where: { id: doc.id },
    data: { lastUsedAt: new Date() },
  });

  return c.json({ jobId: job.id, amount: breakdown.total });
});

// ---- Order history ----
customer.get("/orders", async (c) => {
  const prisma = c.var.prisma;
  const jobs = await prisma.job.findMany({
    where: { customerId: c.var.customerId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      kiosk: { select: { name: true, locationName: true } },
      operator: { select: { brandName: true } },
    },
  });
  return c.json({ orders: jobs });
});

export default customer;
