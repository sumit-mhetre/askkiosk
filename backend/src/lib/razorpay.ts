// Razorpay helpers using REST API (works on Workers, no SDK needed).
// Supports Razorpay Route for per-operator settlements.

import type { Env } from "../types/env";

const RZP_BASE = "https://api.razorpay.com/v1";

function authHeader(env: Env): string {
  const basic = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  return `Basic ${basic}`;
}

export interface CreateOrderInput {
  amount: number; // in paise (rupees * 100)
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
  // For Route: transfer breakup to linked operator account
  transfers?: Array<{
    account: string; // acc_XXX linked account id
    amount: number;  // paise
    currency: string;
    notes?: Record<string, string>;
    on_hold?: 0 | 1;
    on_hold_until?: number;
  }>;
}

export async function createOrder(env: Env, input: CreateOrderInput): Promise<any> {
  const res = await fetch(`${RZP_BASE}/orders`, {
    method: "POST",
    headers: {
      Authorization: authHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency || "INR",
      receipt: input.receipt,
      notes: input.notes,
      transfers: input.transfers,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Razorpay createOrder failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

export async function fetchPayment(env: Env, paymentId: string): Promise<any> {
  const res = await fetch(`${RZP_BASE}/payments/${paymentId}`, {
    headers: { Authorization: authHeader(env) },
  });
  if (!res.ok) throw new Error(`Razorpay fetchPayment failed: ${res.status}`);
  return await res.json();
}

export async function refundPayment(
  env: Env,
  paymentId: string,
  amount?: number,
  notes?: Record<string, string>
): Promise<any> {
  const res = await fetch(`${RZP_BASE}/payments/${paymentId}/refund`, {
    method: "POST",
    headers: {
      Authorization: authHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount,
      notes,
      speed: "normal",
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Razorpay refundPayment failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

// Verify webhook signature (HMAC SHA256).
// Workers: we use SubtleCrypto since no Node crypto.
export async function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(rawBody)
  );
  const expected = Array.from(new Uint8Array(sigBuf))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
  // constant-time compare
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

// Verify checkout signature (order_id|payment_id)
export async function verifyCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const payload = `${orderId}|${paymentId}`;
  return await verifyWebhookSignature(payload, signature, secret);
}

// Release a held transfer (Razorpay Route): operator share becomes claimable.
// Call this when a job reaches PRINTED_OK and the transfer was created with on_hold: 1.
export async function releaseHeldTransfer(env: Env, transferId: string): Promise<any> {
  const res = await fetch(`${RZP_BASE}/transfers/${transferId}`, {
    method: "PATCH",
    headers: {
      Authorization: authHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ on_hold: 0 }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Razorpay release transfer failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

// List transfers for a payment (needed to find transfer id from payment id)
export async function fetchTransfersForPayment(env: Env, paymentId: string): Promise<any[]> {
  const res = await fetch(`${RZP_BASE}/payments/${paymentId}/transfers`, {
    headers: { Authorization: authHeader(env) },
  });
  if (!res.ok) throw new Error(`Razorpay fetch transfers failed: ${res.status}`);
  const data = await res.json();
  return data.items || [];
}

// Reverse a transfer (unhold + take back operator share, used on refund)
export async function reverseTransfer(env: Env, transferId: string, amount?: number): Promise<any> {
  const res = await fetch(`${RZP_BASE}/transfers/${transferId}/reversals`, {
    method: "POST",
    headers: {
      Authorization: authHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(amount ? { amount } : {}),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Razorpay reverse transfer failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

// Create a linked account (Route) for an operator
export async function createLinkedAccount(
  env: Env,
  input: {
    email: string;
    phone: string;
    legal_business_name: string;
    business_type: string; // "individual" | "proprietorship" | "partnership" | "llp"
    contact_name: string;
    profile: {
      category: string;
      subcategory: string;
      addresses: {
        registered: {
          street1: string;
          street2?: string;
          city: string;
          state: string;
          postal_code: string;
          country: string;
        };
      };
    };
    legal_info?: {
      pan?: string;
      gst?: string;
    };
  }
): Promise<any> {
  const res = await fetch(`${RZP_BASE}/accounts`, {
    method: "POST",
    headers: {
      Authorization: authHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Razorpay createLinkedAccount failed: ${res.status} ${txt}`);
  }
  return await res.json();
}
