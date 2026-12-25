// Customer-facing job flow: upload, configure, pay, get code.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { optionalCustomer } from "../middleware/auth";
import { jobFileKey, uploadFile, makeDownloadToken } from "../lib/r2";
import { priceJob, sheetsFor } from "../services/pricing";
import { getStatus as paperStatus } from "../services/paper";
import { generateNumericCode, hashCode } from "../lib/password";
import { createOrder, verifyCheckoutSignature } from "../lib/razorpay";

const jobs = new Hono<HonoEnv>();

// ---- Get public kiosk info (for phone upload page) ----
jobs.get("/kiosk/:id/info", async (c) => {
  const kioskId = c.req.param("id");
  const prisma = c.var.prisma;
  const kiosk = await prisma.kiosk.findUnique({
    where: { id: kioskId },
    include: { operator: { include: { pricing: true } } },
  });
  if (!kiosk || !kiosk.isActive) return c.json({ error: "Kiosk not found" }, 404);
  if (!kiosk.operator.isActive || kiosk.operator.kycStatus !== "APPROVED") {
    return c.json({ error: "Operator inactive" }, 403);
  }

  const paper = await paperStatus(prisma, kioskId);
  return c.json({
    kiosk: {
      id: kiosk.id,
      name: kiosk.name,
      locationName: kiosk.locationName,
      hasColor: kiosk.hasColor,
      hasDuplex: kiosk.hasDuplex,
      hasPhoto: kiosk.hasPhoto,
      maxFileSizeMb: kiosk.maxFileSizeMb,
      maxFilesPerJob: kiosk.maxFilesPerJob,
      isOnline: kiosk.isOnline,
    },
    operator: {
      id: kiosk.operator.id,
      brandName: kiosk.operator.brandName,
      brandPrimaryColor: kiosk.operator.brandPrimaryColor,
      brandLogoUrl: kiosk.operator.brandLogoUrl,
      pricing: {
        bwRate: kiosk.operator.pricing?.bwRate,
        colorRate: kiosk.operator.pricing?.colorRate,
        photoRate: kiosk.operator.pricing?.photoRate,
      },
    },
    paper: paper ? {
      enabled: paper.enabled,
      available: paper.available,
      isLow: paper.isLow,
      isEmpty: paper.isEmpty,
    } : null,
  });
});

// ---- Upload files (multipart) ----
// Public endpoint, kiosk ID in URL. Optional customer token.
jobs.post("/upload", optionalCustomer, async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const kioskId = url.searchParams.get("kiosk");
  if (!kioskId) return c.json({ error: "Missing kiosk id" }, 400);

  const kiosk = await prisma.kiosk.findUnique({
    where: { id: kioskId },
    include: { operator: true },
  });
  if (!kiosk || !kiosk.isActive) return c.json({ error: "Kiosk not found" }, 404);

  const form = await c.req.formData();
  const files = form.getAll("files") as File[];
  if (files.length === 0) return c.json({ error: "No files uploaded" }, 400);
  if (files.length > kiosk.maxFilesPerJob) {
    return c.json({ error: `Max ${kiosk.maxFilesPerJob} files allowed` }, 400);
  }

  const maxBytes = kiosk.maxFileSizeMb * 1024 * 1024;
  for (const f of files) {
    if (f.size > maxBytes) {
      return c.json({ error: `File "${f.name}" exceeds ${kiosk.maxFileSizeMb}MB limit` }, 413);
    }
  }

  // Create Job row with placeholder config (customer sets config in next step)
  const job = await prisma.job.create({
    data: {
      operatorId: kiosk.operatorId,
      kioskId,
      customerId: c.var.customerId || null,
      multiMode: files.length > 1 ? "shared" : "single",
      state: "CREATED",
      files: {
        create: await Promise.all(
          files.map(async (f, idx) => {
            const fileId = crypto.randomUUID();
            const ext = (f.name.split(".").pop() || "bin").toLowerCase();
            const key = jobFileKey(kiosk.operatorId, "pending", fileId, "." + ext);
            // Fallthrough: we'll upload after job is created so we have jobId.
            return {
              id: fileId,
              position: idx + 1,
              originalName: f.name,
              fileType: f.type || "application/octet-stream",
              fileKey: key, // placeholder, rewritten below
              pageCount: 0, // frontend may provide, else counted server-side
            };
          })
        ),
      },
    },
    include: { files: true },
  });

  // Upload each file to R2 under jobs/<op>/<jobId>/<fileId>.<ext>
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const jf = job.files[i];
    const ext = (f.name.split(".").pop() || "bin").toLowerCase();
    const key = jobFileKey(kiosk.operatorId, job.id, jf.id, "." + ext);
    const buf = await f.arrayBuffer();
    await uploadFile(c.env, key, buf, f.type || "application/octet-stream");
    await prisma.jobFile.update({
      where: { id: jf.id },
      data: { fileKey: key },
    });
    // Mirror single-file onto Job columns
    if (i === 0) {
      await prisma.job.update({
        where: { id: job.id },
        data: {
          originalName: f.name,
          fileType: f.type || "application/octet-stream",
          fileKey: key,
        },
      });
    }
  }

  return c.json({
    jobId: job.id,
    files: job.files.map((f: any) => ({
      id: f.id,
      position: f.position,
      originalName: f.originalName,
      fileType: f.fileType,
    })),
  });
});

// ---- Configure job (set copies/mode/duplex per file) ----
jobs.post("/jobs/:id/configure", async (c) => {
  const prisma = c.var.prisma;
  const jobId = c.req.param("id");
  const body = await c.req.json();

  const schema = z.object({
    multiMode: z.enum(["single", "shared", "per_file"]).default("single"),
    sharedConfig: z.object({
      copies: z.number().int().min(1).max(50),
      mode: z.enum(["BW", "COLOR"]),
      doubleSided: z.boolean(),
    }).optional(),
    perFileConfig: z.array(z.object({
      fileId: z.string(),
      pageCount: z.number().int().min(1),
      copies: z.number().int().min(1).max(50),
      mode: z.enum(["BW", "COLOR"]),
      doubleSided: z.boolean(),
    })).optional(),
    pageCounts: z.record(z.string(), z.number().int().min(1)).optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input", details: parsed.error.flatten() }, 400);

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { files: true, operator: true, kiosk: true },
  });
  if (!job) return c.json({ error: "Job not found" }, 404);
  if (job.state !== "CREATED") return c.json({ error: "Job already processed" }, 409);

  const platformPct = parseFloat(c.env.PLATFORM_COMMISSION_PCT);

  // Update files with per-file or shared config
  if (parsed.data.multiMode === "per_file" && parsed.data.perFileConfig) {
    for (const cfg of parsed.data.perFileConfig) {
      await prisma.jobFile.update({
        where: { id: cfg.fileId },
        data: {
          pageCount: cfg.pageCount,
          copies: cfg.copies,
          mode: cfg.mode,
          doubleSided: cfg.doubleSided,
          sheetCount: sheetsFor(cfg),
        },
      });
    }
  } else if (parsed.data.sharedConfig) {
    const cfg = parsed.data.sharedConfig;
    for (const f of job.files) {
      const pageCount = parsed.data.pageCounts?.[f.id] ?? f.pageCount ?? 1;
      await prisma.jobFile.update({
        where: { id: f.id },
        data: {
          pageCount,
          copies: cfg.copies,
          mode: cfg.mode,
          doubleSided: cfg.doubleSided,
          sheetCount: sheetsFor({ pageCount, copies: cfg.copies, mode: cfg.mode, doubleSided: cfg.doubleSided }),
        },
      });
    }
  }

  // Reload files with the fresh config
  const refreshedFiles = await prisma.jobFile.findMany({
    where: { jobId },
    orderBy: { position: "asc" },
  });

  const breakdown = await priceJob(
    prisma,
    job.operatorId,
    refreshedFiles.map((f: any) => ({
      pageCount: f.pageCount,
      copies: f.copies,
      mode: f.mode,
      doubleSided: f.doubleSided,
    })),
    job.kind as any,
    platformPct
  );

  // Update individual file amount
  for (const f of refreshedFiles) {
    const files = [{ pageCount: f.pageCount, copies: f.copies, mode: f.mode, doubleSided: f.doubleSided }];
    const b = await priceJob(prisma, job.operatorId, files, job.kind as any, platformPct);
    await prisma.jobFile.update({ where: { id: f.id }, data: { amount: b.subtotal } });
  }

  // Mirror totals to Job
  const first = refreshedFiles[0];
  await prisma.job.update({
    where: { id: jobId },
    data: {
      multiMode: parsed.data.multiMode,
      pageCount: first?.pageCount || 0,
      copies: first?.copies || 1,
      mode: first?.mode || "BW",
      doubleSided: first?.doubleSided || false,
      sheetCount: breakdown.sheets,
      unitRate: breakdown.sheets > 0 ? breakdown.subtotal / breakdown.sheets : 0,
      subtotal: breakdown.subtotal,
      platformCommission: breakdown.platformCommission,
      operatorAmount: breakdown.operatorAmount,
      amount: breakdown.total,
    },
  });

  // Paper precheck (claimed-at defaults to originating kiosk; customer can also
  // pick up at any of operator's kiosks later)
  const paper = await paperStatus(prisma, job.kioskId);
  const paperOk = !paper?.enabled || paper.available >= breakdown.sheets;

  return c.json({
    jobId,
    sheets: breakdown.sheets,
    subtotal: breakdown.subtotal,
    total: breakdown.total,
    paper: paper ? {
      enabled: paper.enabled,
      available: paper.available,
      sheetsNeeded: breakdown.sheets,
      ok: paperOk,
    } : null,
  });
});

// ---- Create Razorpay order for a job (uses Route transfers to operator) ----
jobs.post("/jobs/:id/create-order", async (c) => {
  const prisma = c.var.prisma;
  const jobId = c.req.param("id");
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { operator: true },
  });
  if (!job) return c.json({ error: "Job not found" }, 404);
  if (job.state !== "CREATED") return c.json({ error: "Job already processed" }, 409);
  if (job.amount <= 0) return c.json({ error: "Invalid amount" }, 400);

  const amountPaise = Math.round(job.amount * 100);
  const platformPaise = Math.round(job.platformCommission * 100);
  const operatorPaise = amountPaise - platformPaise;

  const transfers = job.operator.razorpayAccountId && operatorPaise > 0
    ? [{
        account: job.operator.razorpayAccountId,
        amount: operatorPaise,
        currency: "INR",
        notes: { jobId, operatorId: job.operatorId },
        on_hold: 1 as 0 | 1, // hold until print confirmed
      }]
    : undefined;

  const order = await createOrder(c.env, {
    amount: amountPaise,
    currency: "INR",
    receipt: `job_${jobId.slice(0, 20)}`,
    notes: { jobId, operatorId: job.operatorId, kioskId: job.kioskId },
    transfers,
  });

  await prisma.payment.upsert({
    where: { jobId },
    update: {
      gatewayOrderId: order.id,
      amount: job.amount,
      platformAmount: job.platformCommission,
      operatorAmount: job.operatorAmount,
      status: "INITIATED",
    },
    create: {
      jobId,
      gateway: "razorpay",
      gatewayOrderId: order.id,
      amount: job.amount,
      platformAmount: job.platformCommission,
      operatorAmount: job.operatorAmount,
      status: "INITIATED",
    },
  });

  return c.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    razorpayKey: c.env.RAZORPAY_KEY_ID,
    brand: job.operator.brandName,
  });
});

// ---- Verify payment signature, issue code ----
jobs.post("/jobs/:id/verify", async (c) => {
  const prisma = c.var.prisma;
  const jobId = c.req.param("id");
  const body = await c.req.json();
  const parsed = z.object({
    razorpay_order_id: z.string(),
    razorpay_payment_id: z.string(),
    razorpay_signature: z.string(),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const ok = await verifyCheckoutSignature(
    parsed.data.razorpay_order_id,
    parsed.data.razorpay_payment_id,
    parsed.data.razorpay_signature,
    c.env.RAZORPAY_KEY_SECRET
  );
  if (!ok) return c.json({ error: "Signature verification failed" }, 400);

  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return c.json({ error: "Job not found" }, 404);

  // Issue 6-digit code
  const code = generateNumericCode(6);
  const codeHash = await hashCode(code);
  const ttl = parseInt(c.env.CODE_TTL_MINUTES) * 60 * 1000;
  const expires = new Date(Date.now() + ttl);

  await prisma.$transaction([
    prisma.payment.update({
      where: { jobId },
      data: {
        gatewayPaymentId: parsed.data.razorpay_payment_id,
        status: "SUCCESS",
      },
    }),
    prisma.job.update({
      where: { id: jobId },
      data: {
        state: "CODE_ISSUED",
        paidAt: new Date(),
        codeHash,
        codeExpiresAt: expires,
      },
    }),
  ]);

  return c.json({ code, expiresAt: expires.toISOString() });
});

// ---- Poll job status (phone side) ----
jobs.get("/jobs/:id/status", async (c) => {
  const prisma = c.var.prisma;
  const job = await prisma.job.findUnique({
    where: { id: c.req.param("id") },
    include: { claimedAtKiosk: { select: { id: true, name: true } } } as any,
  });
  if (!job) return c.json({ error: "Not found" }, 404);
  return c.json({
    state: job.state,
    claimedAtKioskId: job.claimedAtKioskId,
    estimatedFinishAt: job.estimatedFinishAt,
  });
});

export default jobs;
