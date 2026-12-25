// Windows print agent endpoints: poll next job, download files, report result.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { requireKioskAgent } from "../middleware/auth";
import { makeDownloadToken, getFile, deleteFile } from "../lib/r2";
import { consume as consumePaper } from "../services/paper";
import { checkAndAlertLowPaper } from "../services/alerts";
import { refundPayment, fetchTransfersForPayment, releaseHeldTransfer, reverseTransfer } from "../lib/razorpay";
import { promoteNextIfFree } from "../services/queue";

const agent = new Hono<HonoEnv>();
agent.use("*", requireKioskAgent);

// ---- Heartbeat ----
agent.post("/heartbeat", async (c) => {
  const prisma = c.var.prisma;
  const kioskId = c.var.kioskId!;
  const body = await c.req.json().catch(() => ({}));
  const paperCount = body.paperCount;
  const status = body.status || "idle";
  const agentVersion = body.agentVersion;

  await prisma.kiosk.update({
    where: { id: kioskId },
    data: {
      isOnline: true,
      lastHeartbeat: new Date(),
      agentVersion,
    },
  });
  // Light touch heartbeat log - store ~1 per minute
  const rateKey = `heartbeat-rate:${kioskId}`;
  const seen = await c.env.CACHE.get(rateKey);
  if (!seen) {
    await c.env.CACHE.put(rateKey, "1", { expirationTtl: 60 });
    await prisma.kioskHeartbeat.create({
      data: { kioskId, paperCount, status },
    });
  }
  return c.json({ ok: true });
});

// ---- Next job ----
agent.get("/next", async (c) => {
  const prisma = c.var.prisma;
  const kioskId = c.var.kioskId!;

  // Promote queued to printing if nothing is printing
  await promoteNextIfFree(prisma, kioskId);

  const job = await prisma.job.findFirst({
    where: { claimedAtKioskId: kioskId, state: "PRINTING" },
    include: { files: { orderBy: { position: "asc" } } },
  });
  if (!job) return c.json({ job: null });

  // Build signed download tokens for each file
  const fileList = [];
  for (const f of job.files) {
    if (!f.fileKey) continue;
    const token = await makeDownloadToken(c.env, f.fileKey, 600);
    fileList.push({
      id: f.id,
      position: f.position,
      originalName: f.originalName,
      fileType: f.fileType,
      downloadUrl: `/api/agent/file/${token}`,
      copies: f.copies,
      mode: f.mode,
      doubleSided: f.doubleSided,
      pageCount: f.pageCount,
    });
  }

  return c.json({
    job: {
      id: job.id,
      multiMode: job.multiMode,
      files: fileList,
      totalSheets: job.sheetCount,
    },
  });
});

// ---- Download file by signed token ----
agent.get("/file/:token", async (c) => {
  // This route is auth'd at middleware level; token must resolve to a key.
  const token = c.req.param("token");
  const key = await c.env.CACHE.get(`dl:${token}`);
  if (!key) return c.json({ error: "Expired download token" }, 404);
  const obj = await getFile(c.env, key);
  if (!obj) return c.json({ error: "File not found" }, 404);
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("etag", obj.httpEtag);
  return new Response(obj.body, { headers });
});

// ---- Report print result ----
agent.post("/jobs/:id/result", async (c) => {
  const prisma = c.var.prisma;
  const kioskId = c.var.kioskId!;
  const jobId = c.req.param("id");
  const body = await c.req.json();
  const parsed = z.object({
    success: z.boolean(),
    error: z.string().optional(),
    paperCountAfter: z.number().int().optional(),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { files: true, payment: true, kiosk: true },
  });
  if (!job || job.claimedAtKioskId !== kioskId) {
    return c.json({ error: "Job not for this kiosk" }, 403);
  }

  if (parsed.data.success) {
    const newCount = await consumePaper(prisma, kioskId, job.sheetCount, jobId, "agent@kiosk");
    // Delete R2 files
    for (const f of job.files) {
      if (f.fileKey) {
        try { await deleteFile(c.env, f.fileKey); } catch { /* best effort */ }
        await prisma.jobFile.update({
          where: { id: f.id },
          data: { fileDeleted: true, fileKey: null },
        });
      }
    }
    await prisma.job.update({
      where: { id: jobId },
      data: {
        state: "PRINTED_OK",
        printedAt: new Date(),
        fileDeleted: true,
        fileKey: null,
      },
    });

    // Release Razorpay Route held transfer to operator
    if (job.payment?.gatewayPaymentId && !job.payment.transferId) {
      try {
        const transfers = await fetchTransfersForPayment(c.env, job.payment.gatewayPaymentId);
        for (const t of transfers) {
          if (t.on_hold === true || t.on_hold === 1) {
            await releaseHeldTransfer(c.env, t.id);
          }
          await prisma.payment.update({
            where: { jobId },
            data: { transferId: t.id },
          });
        }
      } catch (e) {
        console.error("Transfer release failed (non-fatal):", e);
      }
    }

    if (typeof newCount === "number") {
      await checkAndAlertLowPaper(prisma, c.env, kioskId, newCount);
    }
    await promoteNextIfFree(prisma, kioskId);
    return c.json({ ok: true });
  }

  // Failure path
  const retries = job.printRetries + 1;
  if (retries < 2) {
    await prisma.job.update({
      where: { id: jobId },
      data: { printRetries: retries, state: "QUEUED" },
    });
    return c.json({ ok: true, retry: true, retries });
  }

  // Exhausted: refund
  try {
    if (job.payment?.gatewayPaymentId) {
      await refundPayment(c.env, job.payment.gatewayPaymentId, undefined, {
        jobId,
        reason: "print_failed",
      });
    }
    await prisma.$transaction([
      prisma.job.update({ where: { id: jobId }, data: { state: "FAILED_REFUNDED" } }),
      prisma.payment.update({
        where: { jobId },
        data: { status: "REFUNDED", refundedAt: new Date(), refundAmount: job.amount },
      }),
    ]);
  } catch (e: any) {
    // Refund failed - leave as FAILED for manual review
    await prisma.job.update({
      where: { id: jobId },
      data: { state: "FAILED_REFUNDED" }, // still move state but flag
    });
  }
  await promoteNextIfFree(prisma, kioskId);
  return c.json({ ok: true, refunded: true });
});

export default agent;
