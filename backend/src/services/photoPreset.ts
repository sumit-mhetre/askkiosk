// Photo preset service. Takes an uploaded photo, auto-arranges copies per sheet
// at the right dimensions (passport, stamp, PAN, ID card).

import { PDFDocument } from "pdf-lib";
import type { Env } from "../types/env";
import { getFile } from "../lib/r2";

export interface PhotoPreset {
  key: string;
  label: string;
  widthMm: number;
  heightMm: number;
  copiesPerSheet: number;  // typical arrangement
}

export const PHOTO_PRESETS: Record<string, PhotoPreset> = {
  passport: { key: "passport", label: "Passport (35x45mm)", widthMm: 35, heightMm: 45, copiesPerSheet: 8 },
  stamp:    { key: "stamp",    label: "Stamp (20x25mm)",    widthMm: 20, heightMm: 25, copiesPerSheet: 24 },
  pan:      { key: "pan",      label: "PAN Card (25x35mm)", widthMm: 25, heightMm: 35, copiesPerSheet: 16 },
  id_card:  { key: "id_card",  label: "ID Card (50x70mm)",  widthMm: 50, heightMm: 70, copiesPerSheet: 4 },
};

const MM_TO_PT = 2.83465; // 1mm = 2.83465 pt

// Arrange N copies of the photo in a grid on A4
export async function buildPhotoSheet(
  env: Env,
  photoKey: string,
  photoMime: string,
  presetKey: string,
  copies: number
): Promise<Uint8Array> {
  const preset = PHOTO_PRESETS[presetKey];
  if (!preset) throw new Error(`Unknown preset: ${presetKey}`);

  const obj = await getFile(env, photoKey);
  if (!obj) throw new Error("Photo not found in R2");
  const bytes = new Uint8Array(await obj.arrayBuffer());

  const pdf = await PDFDocument.create();
  const pageW = 595.28;  // A4 in pt
  const pageH = 841.89;

  // Detect image type from magic bytes
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  const embedImage = async (doc: PDFDocument) => {
    if (isPng) return await doc.embedPng(bytes);
    if (isJpeg) return await doc.embedJpg(bytes);
    try { return await doc.embedJpg(bytes); } catch { return await doc.embedPng(bytes); }
  };

  const w = preset.widthMm * MM_TO_PT;
  const h = preset.heightMm * MM_TO_PT;
  const gap = 4;
  const marginX = 20;
  const marginY = 20;

  const cols = Math.floor((pageW - marginX * 2 + gap) / (w + gap));
  const rows = Math.floor((pageH - marginY * 2 + gap) / (h + gap));
  const perSheet = cols * rows;

  const totalSheets = Math.ceil(copies / perSheet);

  for (let s = 0; s < totalSheets; s++) {
    const page = pdf.addPage([pageW, pageH]);
    const img = await embedImage(pdf);

    let placed = 0;
    const onThisSheet = Math.min(perSheet, copies - s * perSheet);

    for (let r = 0; r < rows && placed < onThisSheet; r++) {
      for (let c = 0; c < cols && placed < onThisSheet; c++) {
        const x = marginX + c * (w + gap);
        const y = pageH - marginY - (r + 1) * h - r * gap;
        page.drawImage(img, { x, y, width: w, height: h });
        placed++;
      }
    }
  }

  return await pdf.save();
}

export function sheetsForPhotoPreset(presetKey: string, copies: number): number {
  const preset = PHOTO_PRESETS[presetKey];
  if (!preset) return 1;
  const pageW = 595.28, pageH = 841.89;
  const w = preset.widthMm * MM_TO_PT, h = preset.heightMm * MM_TO_PT;
  const gap = 4, marginX = 20, marginY = 20;
  const cols = Math.floor((pageW - marginX * 2 + gap) / (w + gap));
  const rows = Math.floor((pageH - marginY * 2 + gap) / (h + gap));
  const perSheet = Math.max(1, cols * rows);
  return Math.ceil(copies / perSheet);
}
