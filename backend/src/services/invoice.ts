// GST invoice PDF generator for printed jobs.
// Compliant with Indian GST invoice format (Rule 46 CGST Rules).

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { PrismaClient } from "@prisma/client";

export interface InvoiceInput {
  jobId: string;
  invoiceNumber: string;
}

export async function buildInvoicePdf(
  prisma: PrismaClient,
  input: InvoiceInput
): Promise<Uint8Array> {
  const job = await prisma.job.findUnique({
    where: { id: input.jobId },
    include: {
      operator: true,
      kiosk: true,
      payment: true,
      customer: true,
      files: true,
    },
  });
  if (!job) throw new Error("Job not found");
  if (!job.payment || job.payment.status !== "SUCCESS") {
    throw new Error("Job not paid");
  }

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const draw = (text: string, x: number, y: number, size = 10, bold = false) =>
    page.drawText(text, { x, y, size, font: bold ? fontBold : font, color: rgb(0, 0, 0) });

  let y = 800;

  // Header
  draw("TAX INVOICE", 220, y, 18, true);
  y -= 30;

  // Supplier (operator) details
  draw(job.operator.brandName || job.operator.businessName, 40, y, 12, true);
  y -= 16;
  draw(job.operator.addressLine1 || "", 40, y, 9);
  y -= 12;
  if (job.operator.addressLine2) { draw(job.operator.addressLine2, 40, y, 9); y -= 12; }
  draw(`${job.operator.city || ""} ${job.operator.state || ""} ${job.operator.pincode || ""}`.trim(), 40, y, 9);
  y -= 12;
  if (job.operator.gstNumber) { draw(`GSTIN: ${job.operator.gstNumber}`, 40, y, 9, true); y -= 12; }
  if (job.operator.panNumber) { draw(`PAN: ${job.operator.panNumber}`, 40, y, 9); y -= 12; }
  draw(`Phone: ${job.operator.phone}`, 40, y, 9);
  y -= 12;
  draw(`Email: ${job.operator.email}`, 40, y, 9);

  // Invoice meta (right side)
  let metaY = 770;
  draw("Invoice No:", 380, metaY, 9); draw(input.invoiceNumber, 450, metaY, 9, true); metaY -= 14;
  draw("Invoice Date:", 380, metaY, 9); draw(new Date(job.printedAt || job.paidAt || job.createdAt).toLocaleDateString("en-IN"), 450, metaY, 9); metaY -= 14;
  draw("Payment Ref:", 380, metaY, 9); draw((job.payment.gatewayPaymentId || "").slice(0, 20), 450, metaY, 9); metaY -= 14;
  draw("Place of Supply:", 380, metaY, 9); draw(job.operator.state || "N/A", 475, metaY, 9); metaY -= 14;

  y -= 30;

  // Divider
  page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
  y -= 20;

  // Customer
  draw("Billed To:", 40, y, 10, true);
  y -= 14;
  draw(job.customer?.name || "Walk-in Customer", 40, y, 10);
  y -= 12;
  if (job.customer?.phone) { draw(job.customer.phone, 40, y, 9); y -= 12; }
  draw(`Kiosk: ${job.kiosk.name}${job.kiosk.locationName ? " · " + job.kiosk.locationName : ""}`, 40, y, 9);
  y -= 24;

  // Line items table header
  draw("Description", 40, y, 9, true);
  draw("HSN/SAC", 280, y, 9, true);
  draw("Qty", 350, y, 9, true);
  draw("Rate", 400, y, 9, true);
  draw("Amount", 500, y, 9, true);
  y -= 6;
  page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
  y -= 14;

  // Item line (print service)
  const kindLabel = job.kind === "PHOTO" ? "Photo print"
                  : job.kind === "TEMPLATE" ? "Template print"
                  : job.kind === "REPRINT" ? "Reprint"
                  : "Document print";
  const modeLabel = job.mode === "COLOR" ? "Color" : "B&W";
  const sidesLabel = job.doubleSided ? "Duplex" : "Simplex";
  const desc = `${kindLabel} (${modeLabel}, ${sidesLabel})`;
  draw(desc, 40, y, 9);
  draw("998912", 280, y, 9); // SAC code for printing services
  draw(`${job.sheetCount}`, 350, y, 9);
  draw(`${(job.sheetCount > 0 ? job.subtotal / job.sheetCount : 0).toFixed(2)}`, 400, y, 9);
  draw(`${job.subtotal.toFixed(2)}`, 500, y, 9);
  y -= 24;

  // GST breakdown (operator may not have GSTIN - then no tax split)
  page.drawLine({ start: { x: 320, y: y + 10 }, end: { x: 555, y: y + 10 }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });

  const isGstRegistered = !!job.operator.gstNumber;
  const subtotalBeforeTax = isGstRegistered ? job.subtotal / 1.18 : job.subtotal;
  const cgst = isGstRegistered ? subtotalBeforeTax * 0.09 : 0;
  const sgst = isGstRegistered ? subtotalBeforeTax * 0.09 : 0;

  draw("Subtotal:", 400, y, 9); draw(`Rs ${subtotalBeforeTax.toFixed(2)}`, 500, y, 9); y -= 12;
  if (isGstRegistered) {
    draw("CGST @ 9%:", 400, y, 9); draw(`Rs ${cgst.toFixed(2)}`, 500, y, 9); y -= 12;
    draw("SGST @ 9%:", 400, y, 9); draw(`Rs ${sgst.toFixed(2)}`, 500, y, 9); y -= 12;
  }
  draw("Total:", 400, y, 11, true); draw(`Rs ${job.amount.toFixed(2)}`, 500, y, 11, true); y -= 24;

  if (!isGstRegistered) {
    draw("Operator is not GST registered - tax not applicable", 40, y, 8);
    y -= 14;
  }

  y -= 20;
  draw("Terms:", 40, y, 9, true); y -= 12;
  draw("- All prints are delivered at the kiosk slot. Collect immediately after code entry.", 40, y, 8); y -= 10;
  draw("- No refunds after successful print. Failed prints are auto-refunded within 24 hours.", 40, y, 8); y -= 10;
  draw("- This is a computer-generated invoice.", 40, y, 8); y -= 24;

  draw("Thank you for using ASK Kiosk.", 40, y, 9, true);
  y -= 16;
  draw("For queries, contact the operator above or reach us at support@askkiosk.com", 40, y, 8);

  return await pdf.save();
}

export function generateInvoiceNumber(operatorCode: string, seq: number, date: Date = new Date()): string {
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  return `AK/${operatorCode}/${year}${month}/${seq.toString().padStart(5, "0")}`;
}
