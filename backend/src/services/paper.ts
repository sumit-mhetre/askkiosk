// Paper tracking service. In-flight aware (subtracts queued/printing jobs).

import type { PrismaClient } from "@prisma/client";

export async function reservedSheets(prisma: PrismaClient, kioskId: string): Promise<number> {
  const inFlight = await prisma.job.findMany({
    where: {
      OR: [
        { kioskId, state: { in: ["CODE_ISSUED", "QUEUED", "PRINTING"] } },
        { claimedAtKioskId: kioskId, state: { in: ["QUEUED", "PRINTING"] } },
      ],
    },
    select: { sheetCount: true, multiMode: true, files: { select: { sheetCount: true } } },
  });
  let total = 0;
  for (const j of inFlight) {
    if (j.multiMode === "single" || j.files.length === 0) {
      total += j.sheetCount;
    } else {
      total += j.files.reduce((a: number, f: any) => a + f.sheetCount, 0);
    }
  }
  return total;
}

export async function getStatus(prisma: PrismaClient, kioskId: string) {
  const kiosk = await prisma.kiosk.findUnique({ where: { id: kioskId } });
  if (!kiosk) return null;
  if (!kiosk.paperTrackingEnabled) {
    return {
      enabled: false,
      count: kiosk.paperCount,
      reserved: 0,
      available: kiosk.paperCount,
      max: kiosk.paperMax,
      lowThreshold: kiosk.paperLowThreshold,
      isLow: false,
      isEmpty: false,
    };
  }
  const reserved = await reservedSheets(prisma, kiosk.id);
  const available = Math.max(0, kiosk.paperCount - reserved);
  return {
    enabled: true,
    count: kiosk.paperCount,
    reserved,
    available,
    max: kiosk.paperMax,
    lowThreshold: kiosk.paperLowThreshold,
    isLow: available <= kiosk.paperLowThreshold,
    isEmpty: available <= 0,
  };
}

export async function consume(
  prisma: PrismaClient,
  kioskId: string,
  sheets: number,
  jobId: string,
  actorEmail?: string
) {
  if (sheets <= 0) return;
  const kiosk = await prisma.kiosk.findUnique({ where: { id: kioskId } });
  if (!kiosk || !kiosk.paperTrackingEnabled) return;
  const newCount = Math.max(0, kiosk.paperCount - sheets);
  await prisma.$transaction([
    prisma.kiosk.update({ where: { id: kioskId }, data: { paperCount: newCount } }),
    prisma.paperLog.create({
      data: {
        kioskId,
        delta: -sheets,
        reason: "job_printed",
        afterCount: newCount,
        jobId,
        actorEmail,
      },
    }),
  ]);
  return newCount;
}

export async function refill(
  prisma: PrismaClient,
  kioskId: string,
  addedSheets: number,
  actorEmail: string
) {
  const kiosk = await prisma.kiosk.findUnique({ where: { id: kioskId } });
  if (!kiosk) return null;
  const newCount = Math.min(kiosk.paperMax, kiosk.paperCount + addedSheets);
  await prisma.$transaction([
    prisma.kiosk.update({ where: { id: kioskId }, data: { paperCount: newCount } }),
    prisma.paperLog.create({
      data: {
        kioskId,
        delta: addedSheets,
        reason: "refill",
        afterCount: newCount,
        actorEmail,
      },
    }),
  ]);
  return newCount;
}

export async function setExact(
  prisma: PrismaClient,
  kioskId: string,
  count: number,
  actorEmail: string
) {
  const kiosk = await prisma.kiosk.findUnique({ where: { id: kioskId } });
  if (!kiosk) return null;
  const newCount = Math.max(0, Math.min(kiosk.paperMax, count));
  const delta = newCount - kiosk.paperCount;
  await prisma.$transaction([
    prisma.kiosk.update({ where: { id: kioskId }, data: { paperCount: newCount } }),
    prisma.paperLog.create({
      data: {
        kioskId,
        delta,
        reason: "manual_adjust",
        afterCount: newCount,
        actorEmail,
      },
    }),
  ]);
  return newCount;
}
