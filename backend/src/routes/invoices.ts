// Invoice routes: generate + download GST invoice for a completed job.

import { Hono } from "hono";
import type { HonoEnv } from "../types/env";
import { buildInvoicePdf, generateInvoiceNumber } from "../services/invoice";
import { uploadFile } from "../lib/r2";

const invoices = new Hono<HonoEnv>();

// Generate (or fetch) the invoice PDF for a job.
// Public endpoint - anyone with the job ID can view the invoice.
invoices.get("/jobs/:id/invoice", async (c) => {
  const prisma = c.var.prisma;
  const jobId = c.req.param("id");

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { payment: true, operator: true },
  });
  if (!job) return c.json({ error: "Job not found" }, 404);
  if (job.state !== "PRINTED_OK") {
    return c.json({ error: "Invoice available only for completed jobs" }, 400);
  }
  if (!job.payment || job.payment.status !== "SUCCESS") {
    return c.json({ error: "Payment not confirmed" }, 400);
  }

  // Check if invoice already generated
  let invoice = await prisma.invoice.findUnique({ where: { jobId } });

  if (!invoice) {
    // Allocate invoice number via counter (yearMonth window)
    const now = new Date();
    const yearMonth = now.getFullYear().toString().slice(-2) + (now.getMonth() + 1).toString().padStart(2, "0");

    const counter = await prisma.$transaction(async (tx: any) => {
      const existing = await tx.invoiceCounter.findUnique({ where: { operatorId: job.operatorId } });
      if (!existing || existing.yearMonth !== yearMonth) {
        return await tx.invoiceCounter.upsert({
          where: { operatorId: job.operatorId },
          update: { yearMonth, sequence: 1 },
          create: { operatorId: job.operatorId, yearMonth, sequence: 1 },
        });
      }
      return await tx.invoiceCounter.update({
        where: { operatorId: job.operatorId },
        data: { sequence: { increment: 1 } },
      });
    });

    const operatorCode = (job.operator.brandName || job.operator.businessName)
      .replace(/[^A-Z0-9]/gi, "")
      .toUpperCase()
      .slice(0, 4) || "OP";
    const invoiceNumber = generateInvoiceNumber(operatorCode, counter.sequence, now);

    const isGstRegistered = !!job.operator.gstNumber;
    const subtotalBeforeTax = isGstRegistered ? job.subtotal / 1.18 : job.subtotal;
    const cgst = isGstRegistered ? subtotalBeforeTax * 0.09 : 0;
    const sgst = isGstRegistered ? subtotalBeforeTax * 0.09 : 0;

    invoice = await prisma.invoice.create({
      data: {
        jobId,
        invoiceNumber,
        operatorId: job.operatorId,
        customerId: job.customerId,
        amount: job.amount,
        subtotal: subtotalBeforeTax,
        cgst,
        sgst,
      },
    });
  }

  // Build PDF on demand (no R2 storage needed for one-off download)
  const pdfBytes = await buildInvoicePdf(prisma, {
    jobId,
    invoiceNumber: invoice.invoiceNumber,
  });

  return new Response(pdfBytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="invoice-${invoice.invoiceNumber.replace(/\//g, "-")}.pdf"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
});

export default invoices;
