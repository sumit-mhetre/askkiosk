// Kiosk tablet UI endpoints: claim a code at a kiosk.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { hashCode } from "../lib/password";
import { getStatus as paperStatus } from "../services/paper";
import { queuePosition, estimateFinishAt } from "../services/queue";

const kioskUi = new Hono<HonoEnv>();

// Public kiosk paper status (shown as chip)
kioskUi.get("/kiosk/:id/paper-status", async (c) => {
  const prisma = c.var.prisma;
  const paper = await paperStatus(prisma, c.req.param("id"));
  if (!paper) return c.json({ error: "Not found" }, 404);
  return c.json(paper);
});

// Claim code at a kiosk: enters 6-digit code.
// Code is valid across all kiosks of the SAME operator (print-here-collect-anywhere).
kioskUi.post("/kiosk/:kioskId/claim", async (c) => {
  const prisma = c.var.prisma;
  const kioskId = c.req.param("kioskId");
  const body = await c.req.json();
  const parsed = z.object({ code: z.string().length(6) }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid code" }, 400);

  const kiosk = await prisma.kiosk.findUnique({ where: { id: kioskId } });
  if (!kiosk || !kiosk.isActive) return c.json({ error: "Kiosk unavailable" }, 404);

  const codeHash = await hashCode(parsed.data.code);
  const job = await prisma.job.findFirst({
    where: {
      codeHash,
      operatorId: kiosk.operatorId,
      state: { in: ["CODE_ISSUED", "QUEUED"] },
      codeExpiresAt: { gt: new Date() },
    },
    include: { files: true },
  });
  if (!job) {
    return c.json({ ok: false, reason: "invalid_or_expired", message: "Invalid or expired code" }, 404);
  }

  // Paper precheck at THIS kiosk (not necessarily the originating kiosk)
  const paper = await paperStatus(prisma, kioskId);
  if (paper?.enabled && paper.available < job.sheetCount) {
    return c.json({
      ok: false,
      reason: "insufficient_paper",
      message: `This kiosk has only ${paper.available} sheets available. Your job needs ${job.sheetCount}.`,
      available: paper.available,
      needed: job.sheetCount,
    }, 409);
  }

  // Already claimed somewhere? Honor the existing claim.
  if (job.state === "QUEUED" && job.claimedAtKioskId && job.claimedAtKioskId !== kioskId) {
    return c.json({
      ok: false,
      reason: "claimed_elsewhere",
      message: "This code was already entered at another kiosk.",
    }, 409);
  }

  // Determine if we queue or go straight to printing
  const printing = await prisma.job.findFirst({
    where: { claimedAtKioskId: kioskId, state: "PRINTING" },
  });

  if (printing) {
    const efa = await estimateFinishAt(prisma, kioskId);
    const updated = await prisma.job.update({
      where: { id: job.id },
      data: {
        state: "QUEUED",
        claimedAtKioskId: kioskId,
        queuedAt: new Date(),
        estimatedFinishAt: efa,
      },
    });
    const pos = await queuePosition(prisma, kioskId, job.id);
    return c.json({
      ok: true,
      queued: true,
      jobId: updated.id,
      position: pos,
      estimatedFinishAt: efa.toISOString(),
    });
  }

  await prisma.job.update({
    where: { id: job.id },
    data: {
      state: "QUEUED", // agent picks it up
      claimedAtKioskId: kioskId,
      queuedAt: new Date(),
    },
  });
  return c.json({ ok: true, queued: false, jobId: job.id, position: 1 });
});

export default kioskUi;
