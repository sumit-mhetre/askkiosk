// Pricing calculator. Applies to a job based on operator's pricing + mode/sheets.

import type { PrismaClient } from "@prisma/client";

export interface JobFileInput {
  pageCount: number;
  copies: number;
  mode: "BW" | "COLOR";
  doubleSided: boolean;
}

export interface PricingBreakdown {
  subtotal: number;
  platformCommission: number;
  operatorAmount: number;
  total: number;
  sheets: number;
  commissionPct: number;
}

export function sheetsFor(file: JobFileInput): number {
  const perCopy = file.doubleSided ? Math.ceil(file.pageCount / 2) : file.pageCount;
  return perCopy * file.copies;
}

export async function priceJob(
  prisma: PrismaClient,
  operatorId: string,
  files: JobFileInput[],
  kind: "DOCUMENT" | "PHOTO" | "TEMPLATE" | "REPRINT",
  platformCommissionPct: number
): Promise<PricingBreakdown> {
  const pricing = await prisma.operatorPricing.findUnique({ where: { operatorId } });
  if (!pricing) throw new Error("Operator pricing not configured");

  let subtotal = 0;
  let sheets = 0;
  for (const f of files) {
    const fileSheets = sheetsFor(f);
    sheets += fileSheets;
    const rate = kind === "PHOTO" ? pricing.photoRate
               : kind === "TEMPLATE" ? pricing.templateRate
               : (f.mode === "COLOR" ? pricing.colorRate : pricing.bwRate);
    let fileAmount = rate * f.pageCount * f.copies;
    if (f.doubleSided) {
      fileAmount -= pricing.duplexDiscount * fileSheets;
    }
    subtotal += Math.max(0, fileAmount);
  }

  if (subtotal < pricing.minOrder) subtotal = pricing.minOrder;

  const operator = await prisma.operator.findUnique({ where: { id: operatorId } });
  const effectivePct = operator?.commissionPct ?? platformCommissionPct;
  const platformCommission = Math.round(subtotal * (effectivePct / 100) * 100) / 100;
  const operatorAmount = Math.round((subtotal - platformCommission) * 100) / 100;

  return {
    subtotal,
    platformCommission,
    operatorAmount,
    total: subtotal,
    sheets,
    commissionPct: effectivePct,
  };
}
