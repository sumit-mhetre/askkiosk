// Form template filling using pdf-lib. Takes a template PDF with form fields
// or text placeholders, fills them, returns a filled PDF buffer.

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Env } from "../types/env";
import { getFile } from "../lib/r2";

export interface TemplateField {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "date";
  required?: boolean;
  x?: number;   // for overlay templates (pt from left)
  y?: number;   // pt from bottom
  page?: number; // 1-based
  fontSize?: number;
  maxWidth?: number;
}

export interface FillInput {
  templatePdfKey: string;     // R2 key of the empty template PDF
  fields: TemplateField[];
  data: Record<string, string>;
}

// Fill a template PDF with the provided data.
// Supports two modes:
//  1. AcroForm fields (if the PDF has form fields with matching names)
//  2. Overlay text (if fields have x/y coords)
export async function fillTemplate(env: Env, input: FillInput): Promise<Uint8Array> {
  const obj = await getFile(env, input.templatePdfKey);
  if (!obj) throw new Error("Template PDF not found in R2");
  const templateBytes = await obj.arrayBuffer();
  const pdf = await PDFDocument.load(templateBytes);

  const form = pdf.getForm();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();

  // Try AcroForm fill first
  let filledAnyFormField = false;
  for (const field of input.fields) {
    const value = input.data[field.name];
    if (value === undefined || value === null || value === "") continue;
    try {
      const formField = form.getField(field.name);
      if (formField) {
        // @ts-ignore pdf-lib has multiple field types; setText works for TextField
        formField.setText(String(value));
        filledAnyFormField = true;
      }
    } catch { /* no such form field */ }
  }

  // Fallback: overlay text at (x, y) coordinates
  for (const field of input.fields) {
    const value = input.data[field.name];
    if (value === undefined || value === null || value === "") continue;
    if (field.x === undefined || field.y === undefined) continue;

    const pageIdx = Math.max(0, (field.page || 1) - 1);
    if (pageIdx >= pages.length) continue;
    const page = pages[pageIdx];
    const fontSize = field.fontSize || 11;
    const text = String(value);

    if (field.type === "textarea") {
      // Wrap text at maxWidth
      const maxW = field.maxWidth || 400;
      const words = text.split(/\s+/);
      const lines: string[] = [];
      let line = "";
      for (const w of words) {
        const test = line ? line + " " + w : w;
        const width = font.widthOfTextAtSize(test, fontSize);
        if (width > maxW && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
      let y = field.y;
      for (const ln of lines) {
        page.drawText(ln, { x: field.x, y, size: fontSize, font, color: rgb(0, 0, 0) });
        y -= fontSize * 1.3;
      }
    } else {
      page.drawText(text, {
        x: field.x,
        y: field.y,
        size: fontSize,
        font,
        color: rgb(0, 0, 0),
        maxWidth: field.maxWidth,
      });
    }
  }

  // Flatten form if we filled any form fields
  if (filledAnyFormField) {
    try { form.flatten(); } catch { /* ignore */ }
  }

  return await pdf.save();
}
