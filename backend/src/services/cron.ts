// Cron handlers: watchdog, kiosk offline, weekly payouts.

import type { PrismaClient } from "@prisma/client";
import type { Env } from "../types/env";
import { createPrisma } from "../lib/prisma";
import { refundPayment } from "../lib/razorpay";
import { createPayout as rzxCreatePayout } from "../lib/razorpayx";
import { createAlert } from "./alerts";

export async function runWatchdog(env: Env): Promise<void> {
  const prisma = createPrisma(env);
  try {
    const timeoutMs = parseInt(env.PRINTING_TIMEOUT_MINUTES) * 60 * 1000;
    const cutoff = new Date(Date.now() - timeoutMs);

    const stuck = await prisma.job.findMany({
      where: {
        state: "PRINTING",
        updatedAt: { lt: cutoff },
      },
      include: { payment: true },
      take: 50,
    });

    for (const j of stuck) {
      try {
        if (j.payment?.gatewayPaymentId && j.payment.status === "SUCCESS") {
          await refundPayment(env, j.payment.gatewayPaymentId, undefined, {
            jobId: j.id,
            reason: "watchdog_stuck_printing",
          });
        }
        await prisma.$transaction([
          prisma.job.update({
            where: { id: j.id },
            data: { state: "FAILED_REFUNDED" },
          }),
          prisma.payment.update({
            where: { jobId: j.id },
            data: { status: "REFUNDED", refundedAt: new Date(), refundAmount: j.amount },
          }),
        ]);
      } catch (e) {
        console.error("Watchdog refund failed for", j.id, e);
      }
    }

    // Expire old CODE_ISSUED
    await prisma.job.updateMany({
      where: {
        state: "CODE_ISSUED",
        codeExpiresAt: { lt: new Date() },
      },
      data: { state: "EXPIRED" },
    });
  } finally {
    await prisma.$disconnect();
  }
}

export async function detectOfflineKiosks(env: Env): Promise<void> {
  const prisma = createPrisma(env);
  try {
    const thresholdMs = parseInt(env.KIOSK_OFFLINE_THRESHOLD_MINUTES) * 60 * 1000;
    const cutoff = new Date(Date.now() - thresholdMs);

    const wentOffline = await prisma.kiosk.findMany({
      where: {
        isActive: true,
        isOnline: true,
        OR: [
          { lastHeartbeat: { lt: cutoff } },
          { lastHeartbeat: null },
        ],
      },
    });

    for (const k of wentOffline) {
      await prisma.kiosk.update({
        where: { id: k.id },
        data: { isOnline: false },
      });
      await createAlert(prisma as any, env, {
        operatorId: k.operatorId,
        kioskId: k.id,
        type: "KIOSK_OFFLINE",
        severity: "CRITICAL",
        title: `${k.name} went offline`,
        body: `Your kiosk "${k.name}" at ${k.locationName || k.city || ""} hasn't responded in ${env.KIOSK_OFFLINE_THRESHOLD_MINUTES} minutes.`,
        context: { kioskName: k.name },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

export async function runWeeklyPayouts(env: Env): Promise<void> {
  const prisma = createPrisma(env);
  try {
    const minPayout = parseFloat(env.MIN_PAYOUT_AMOUNT);
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setHours(0, 0, 0, 0);
    const periodStart = new Date(periodEnd);
    periodStart.setDate(periodStart.getDate() - 7);

    const operators = await prisma.operator.findMany({
      where: { isActive: true, kycStatus: "APPROVED" },
    });

    for (const op of operators) {
      // Sum eligible jobs (printed OK in period, not yet paid out)
      const existing = await prisma.payout.findFirst({
        where: {
          operatorId: op.id,
          periodStart,
          periodEnd,
        },
      });
      if (existing) continue;

      const agg = await prisma.job.aggregate({
        where: {
          operatorId: op.id,
          state: "PRINTED_OK",
          printedAt: { gte: periodStart, lt: periodEnd },
        },
        _sum: { operatorAmount: true },
        _count: true,
      });
      const gross = agg._sum.operatorAmount || 0;
      if (gross < minPayout) continue;

      const payout = await prisma.payout.create({
        data: {
          operatorId: op.id,
          periodStart,
          periodEnd,
          grossAmount: gross,
          netAmount: gross, // no additional platform fee at this layer
          jobCount: agg._count,
          status: "pending",
        },
      });

      // Attempt actual payout via RazorpayX if operator has wired bank details
      if (op.razorpayxFundAccountId && env.RAZORPAYX_ACCOUNT_NUMBER) {
        try {
          const rzxPayout = await rzxCreatePayout(env, {
            account_number: env.RAZORPAYX_ACCOUNT_NUMBER,
            fund_account_id: op.razorpayxFundAccountId,
            amount: Math.round(gross * 100),
            currency: "INR",
            mode: gross > 200000 ? "RTGS" : gross > 25000 ? "NEFT" : "IMPS",
            purpose: "payout",
            queue_if_low_balance: true,
            reference_id: payout.id,
            narration: `ASK Kiosk weekly payout`,
            notes: { operatorId: op.id, jobCount: String(agg._count) },
          });
          await prisma.payout.update({
            where: { id: payout.id },
            data: {
              status: "processing",
              razorpayPayoutId: rzxPayout.id,
              processedAt: new Date(),
            },
          });
        } catch (e: any) {
          console.error(`Payout failed for ${op.id}:`, e.message);
          await prisma.payout.update({
            where: { id: payout.id },
            data: { status: "failed" },
          });
        }
      }

      await createAlert(prisma as any, env, {
        operatorId: op.id,
        type: "PAYOUT_PROCESSED",
        severity: "INFO",
        title: `Weekly payout queued: Rs ${gross.toFixed(2)}`,
        body: `Your weekly payout for the week ending ${periodEnd.toDateString()} is queued for processing. ${agg._count} jobs, Rs ${gross.toFixed(2)}.`,
        context: { payoutId: payout.id },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}
