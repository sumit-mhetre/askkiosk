// WhatsApp Cloud API template sender.
// For business-initiated messages outside the 24-hour window, Meta requires
// pre-approved templates. This module sends via template message.
//
// Template names must match ones created & approved in Meta Business Manager.
// For ASK Kiosk we use:
//   - low_paper_alert (hindi/english approved)
//   - kiosk_offline_alert
//   - print_failure_alert
//   - payout_processed_alert
//   - kyc_update_alert

import type { Env } from "../types/env";

export type AlertTemplateName =
  | "low_paper_alert"
  | "kiosk_offline_alert"
  | "print_failure_alert"
  | "payout_processed_alert"
  | "kyc_update_alert";

const TEMPLATE_MAP: Record<string, AlertTemplateName> = {
  LOW_PAPER: "low_paper_alert",
  OUT_OF_PAPER: "low_paper_alert",
  KIOSK_OFFLINE: "kiosk_offline_alert",
  PRINT_FAILURE: "print_failure_alert",
  PAYOUT_PROCESSED: "payout_processed_alert",
  KYC_UPDATE: "kyc_update_alert",
  REFUND_SPIKE: "print_failure_alert",
};

export function templateNameFor(alertType: string): AlertTemplateName | null {
  return TEMPLATE_MAP[alertType] || null;
}

export interface WhatsAppSendInput {
  toPhone: string;        // e.g. "919795957106" (no +, no spaces)
  template: AlertTemplateName;
  langCode?: string;      // "en", "mr", "hi"
  bodyParams: string[];   // positional variables {{1}}, {{2}}, ...
}

export async function sendTemplate(env: Env, input: WhatsAppSendInput): Promise<any> {
  if (!env.WHATSAPP_API_KEY || !env.WHATSAPP_PHONE_NUMBER_ID) {
    throw new Error("WhatsApp not configured");
  }

  const body = {
    messaging_product: "whatsapp",
    to: input.toPhone.replace(/\D/g, ""),
    type: "template",
    template: {
      name: input.template,
      language: { code: input.langCode || "en" },
      components: input.bodyParams.length > 0 ? [
        {
          type: "body",
          parameters: input.bodyParams.map(p => ({ type: "text", text: p })),
        },
      ] : [],
    },
  };

  const res = await fetch(
    `https://graph.facebook.com/v18.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`WhatsApp send failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

// Simple text-session fallback (works within 24-hour customer-initiated window only)
export async function sendText(env: Env, toPhone: string, text: string): Promise<any> {
  if (!env.WHATSAPP_API_KEY || !env.WHATSAPP_PHONE_NUMBER_ID) {
    throw new Error("WhatsApp not configured");
  }
  const res = await fetch(
    `https://graph.facebook.com/v18.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toPhone.replace(/\D/g, ""),
        type: "text",
        text: { body: text },
      }),
    }
  );
  if (!res.ok) throw new Error(`WhatsApp text failed: ${res.status}`);
  return await res.json();
}
