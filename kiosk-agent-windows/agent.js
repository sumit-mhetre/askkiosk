// ASK Kiosk v2 - Windows print agent.
// Polls the backend for jobs, downloads files, prints via SumatraPDF.

"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const https = require("https");
const http = require("http");
const { spawn } = require("child_process");

const BACKEND_URL = process.env.BACKEND_URL || "https://api.askkiosk.com";
const KIOSK_ID = process.env.KIOSK_ID;
const KIOSK_KEY = process.env.KIOSK_KEY;
const PRINTER_NAME = process.env.PRINTER_NAME || "";
const POLL_MS = parseInt(process.env.POLL_MS || "3000");
const SUMATRA_PATH = process.env.SUMATRA_PATH || findSumatra();
const AGENT_VERSION = "2.0.0";
const TMP_DIR = path.join(os.tmpdir(), "askkiosk-v2");

if (!KIOSK_ID || !KIOSK_KEY) {
  console.error("[agent] Missing KIOSK_ID or KIOSK_KEY. Set them in start-agent.bat.");
  process.exit(1);
}
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });
console.log(`[agent] ASK Kiosk Agent v${AGENT_VERSION}`);
console.log(`[agent] Backend: ${BACKEND_URL}`);
console.log(`[agent] Kiosk: ${KIOSK_ID}`);
console.log(`[agent] Printer: ${PRINTER_NAME || "(default)"}`);
console.log(`[agent] SumatraPDF: ${SUMATRA_PATH || "(NOT FOUND — install from sumatrapdfreader.org)"}`);

function findSumatra() {
  const candidates = [
    "C:\\Program Files\\SumatraPDF\\SumatraPDF.exe",
    "C:\\Program Files (x86)\\SumatraPDF\\SumatraPDF.exe",
    path.join(os.homedir(), "AppData\\Local\\SumatraPDF\\SumatraPDF.exe"),
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return "";
}

function apiCall(method, pathname, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(BACKEND_URL + pathname);
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request({
      hostname: url.hostname,
      port: url.port || (url.protocol === "https:" ? 443 : 80),
      path: url.pathname + url.search,
      method,
      headers: {
        "x-kiosk-id": KIOSK_ID,
        "x-kiosk-key": KIOSK_KEY,
        "Content-Type": "application/json",
      },
    }, (res) => {
      let chunks = [];
      res.on("data", c => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString();
        try {
          resolve({ status: res.statusCode, body: text ? JSON.parse(text) : {} });
        } catch {
          resolve({ status: res.statusCode, body: text });
        }
      });
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function downloadBinary(pathname, dest) {
  return new Promise((resolve, reject) => {
    const url = new URL(BACKEND_URL + pathname);
    const lib = url.protocol === "https:" ? https : http;
    const out = fs.createWriteStream(dest);
    lib.get(url, {
      headers: { "x-kiosk-id": KIOSK_ID, "x-kiosk-key": KIOSK_KEY },
    }, (res) => {
      if (res.statusCode !== 200) {
        out.close();
        return reject(new Error("Download HTTP " + res.statusCode));
      }
      res.pipe(out);
      out.on("finish", () => { out.close(); resolve(dest); });
      out.on("error", reject);
    }).on("error", reject);
  });
}

async function imageToPdf(imagePath) {
  const { PDFDocument } = require("pdf-lib");
  const bytes = fs.readFileSync(imagePath);
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const pdfDoc = await PDFDocument.create();
  let img;
  if (isPng) img = await pdfDoc.embedPng(bytes);
  else if (isJpeg) img = await pdfDoc.embedJpg(bytes);
  else {
    try { img = await pdfDoc.embedJpg(bytes); }
    catch { img = await pdfDoc.embedPng(bytes); }
  }
  const pageW = 595.28, pageH = 841.89, margin = 24;
  const scale = Math.min((pageW - margin * 2) / img.width, (pageH - margin * 2) / img.height);
  const w = img.width * scale, h = img.height * scale;
  const page = pdfDoc.addPage([pageW, pageH]);
  page.drawImage(img, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h });
  const out = imagePath.replace(/\.[^.]+$/, "") + "_converted.pdf";
  fs.writeFileSync(out, await pdfDoc.save());
  return out;
}

function sumatraPrint(filePath, opts) {
  return new Promise((resolve, reject) => {
    if (!SUMATRA_PATH) return reject(new Error("SumatraPDF not installed"));
    const settings = [
      opts.mode === "COLOR" ? "color" : "monochrome",
      opts.doubleSided ? "duplexlong" : "simplex",
      `${opts.copies}x`,
    ].join(",");
    const args = [
      "-print-to", PRINTER_NAME || "default",
      "-print-settings", settings,
      "-silent",
      filePath,
    ];
    const p = spawn(SUMATRA_PATH, args);
    let err = "";
    p.stderr.on("data", d => err += d.toString());
    p.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`SumatraPDF exit ${code}: ${err}`));
    });
    p.on("error", reject);
  });
}

async function printFile(filePath, opts) {
  const isImage = /\.(png|jpe?g|gif|webp|bmp)$/i.test(filePath);
  const target = isImage ? await imageToPdf(filePath) : filePath;
  await sumatraPrint(target, opts);
}

async function heartbeat() {
  try {
    await apiCall("POST", "/api/agent/heartbeat", {
      status: "idle",
      agentVersion: AGENT_VERSION,
    });
  } catch (e) {
    // silent
  }
}

async function tick() {
  try {
    const res = await apiCall("GET", "/api/agent/next");
    if (res.status !== 200) {
      console.error("[agent] next failed:", res.status, res.body);
      return;
    }
    const job = res.body.job;
    if (!job) return; // nothing to do
    console.log(`[agent] Job ready: ${job.id} - ${job.files.length} file(s), ${job.totalSheets} sheets`);

    const downloaded = [];
    let dlError = null;
    for (const f of job.files) {
      const ext = (f.fileType || "").includes("pdf") ? ".pdf"
                : (f.fileType || "").includes("png") ? ".png" : ".jpg";
      const dest = path.join(TMP_DIR, `${job.id}_${f.position}${ext}`);
      try {
        await downloadBinary(f.downloadUrl, dest);
        downloaded.push({ ...f, dest });
      } catch (e) {
        dlError = e;
        break;
      }
    }

    if (dlError) {
      console.error("[agent] Download failed:", dlError.message);
      await apiCall("POST", `/api/agent/jobs/${job.id}/result`, {
        success: false,
        error: dlError.message,
      });
      return;
    }

    try {
      for (const d of downloaded) {
        console.log(`[agent] Printing file ${d.position}: ${d.originalName} (copies=${d.copies}, mode=${d.mode}, duplex=${d.doubleSided})`);
        await printFile(d.dest, { copies: d.copies, mode: d.mode, doubleSided: d.doubleSided });
      }
      console.log(`[agent] Printed OK: ${job.id}`);
      await apiCall("POST", `/api/agent/jobs/${job.id}/result`, { success: true });
    } catch (e) {
      console.error("[agent] Print failed:", e.message);
      await apiCall("POST", `/api/agent/jobs/${job.id}/result`, {
        success: false,
        error: e.message,
      });
    } finally {
      // Clean temp files
      for (const d of downloaded) {
        try { fs.unlinkSync(d.dest); } catch { /* ignore */ }
        const cv = d.dest.replace(/\.[^.]+$/, "") + "_converted.pdf";
        try { fs.unlinkSync(cv); } catch { /* ignore */ }
      }
    }
  } catch (e) {
    console.error("[agent] Tick error:", e.message);
  }
}

// Main loop
setInterval(heartbeat, 60000);
setInterval(tick, POLL_MS);
console.log(`[agent] Polling every ${POLL_MS}ms. Leave this window open.`);
heartbeat();
tick();
