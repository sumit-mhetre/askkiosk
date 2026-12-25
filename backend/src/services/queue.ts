// Smart queue service: position, estimated finish time.

import type { PrismaClient } from "@prisma/client";

const AVG_PRINT_SECONDS_PER_SHEET = 6;

export async function queuePosition(
  prisma: PrismaClient,
  kioskId: string,
  jobId: string
): Promise<number> {
  const ahead = await prisma.job.count({
    where: {
      OR: [
        { claimedAtKioskId: kioskId, state: "QUEUED" },
        { claimedAtKioskId: kioskId, state: "PRINTING" },
      ],
      createdAt: {
        lt: (await prisma.job.findUnique({ where: { id: jobId } }))?.queuedAt || new Date(),
      },
    },
  });
  return ahead + 1;
}

export async function estimateFinishAt(
  prisma: PrismaClient,
  kioskId: string
): Promise<Date> {
  const inFlight = await prisma.job.findMany({
    where: {
      OR: [
        { claimedAtKioskId: kioskId, state: "QUEUED" },
        { claimedAtKioskId: kioskId, state: "PRINTING" },
      ],
    },
    select: { sheetCount: true },
  });
  const totalSheets = inFlight.reduce((a: number, j: any) => a + j.sheetCount, 0);
  const seconds = totalSheets * AVG_PRINT_SECONDS_PER_SHEET;
  return new Date(Date.now() + seconds * 1000);
}

// Promote oldest QUEUED to PRINTING for the given kiosk if nothing printing.
export async function promoteNextIfFree(
  prisma: PrismaClient,
  kioskId: string
): Promise<string | null> {
  const printing = await prisma.job.findFirst({
    where: { claimedAtKioskId: kioskId, state: "PRINTING" },
  });
  if (printing) return null;

  const next = await prisma.job.findFirst({
    where: { claimedAtKioskId: kioskId, state: "QUEUED" },
    orderBy: { queuedAt: "asc" },
  });
  if (!next) return null;

  await prisma.job.update({
    where: { id: next.id },
    data: { state: "PRINTING", printingAt: new Date() },
  });
  return next.id;
}
