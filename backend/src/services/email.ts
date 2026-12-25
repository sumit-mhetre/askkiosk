// Email delivery via Resend (works on Workers - simple fetch).

import type { Env } from "../types/env";

export interface EmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

export async function sendEmail(env: Env, input: EmailInput): Promise<void> {
  if (!env.RESEND_API_KEY) {
    throw new Error("Email provider not configured (RESEND_API_KEY missing)");
  }
  const from = input.from || env.EMAIL_FROM || "ASK Kiosk <noreply@askkiosk.com>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Email send failed: ${res.status} ${txt}`);
  }
}

export function alertEmailHtml(title: string, body: string, actionUrl?: string): string {
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${title}</title></head>
<body style="font-family: Inter, system-ui, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
  <div style="max-width:560px; margin:0 auto; background:white; border-radius:16px; padding:32px; box-shadow:0 2px 8px rgba(0,0,0,0.05);">
    <div style="font-weight:800; font-size:22px; margin-bottom:24px;">ASK <span style="color:#4d90fe;">Kiosk</span></div>
    <h2 style="margin:0 0 12px 0; font-size:20px;">${title}</h2>
    <p style="margin:0 0 20px 0; line-height:1.6; color:#475569;">${body}</p>
    ${actionUrl ? `<a href="${actionUrl}" style="display:inline-block; background:#0f172a; color:white; padding:12px 24px; border-radius:10px; text-decoration:none; font-weight:600;">Open dashboard →</a>` : ""}
    <p style="margin:24px 0 0 0; font-size:13px; color:#94a3b8;">This is an automated alert from ASK Kiosk. Manage notifications in your operator dashboard.</p>
  </div>
</body>
</html>`;
}
