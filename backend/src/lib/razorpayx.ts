// RazorpayX Payouts API - transfers money from your business account to the
// operator's bank account via IMPS/NEFT/UPI.
//
// Requires a RazorpayX account (separate from Razorpay Payments) with:
//   - Business account approved
//   - Virtual Account or Current Account funded
//   - API key with payout permission
//
// Fund account IDs for operators are created when they add bank details.

import type { Env } from "../types/env";

const RZX_BASE = "https://api.razorpay.com/v1";

function authHeader(env: Env): string {
  const basic = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  return `Basic ${basic}`;
}

export interface Contact {
  name: string;
  email?: string;
  contact?: string;
  type: "vendor" | "customer" | "employee";
  reference_id?: string;
  notes?: Record<string, string>;
}

export async function createContact(env: Env, contact: Contact): Promise<any> {
  const res = await fetch(`${RZX_BASE}/contacts`, {
    method: "POST",
    headers: {
      Authorization: authHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(contact),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`RazorpayX createContact failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

export interface FundAccountInput {
  contact_id: string;
  account_type: "bank_account" | "vpa";
  bank_account?: {
    name: string;
    ifsc: string;
    account_number: string;
  };
  vpa?: {
    address: string;
  };
}

export async function createFundAccount(env: Env, input: FundAccountInput): Promise<any> {
  const res = await fetch(`${RZX_BASE}/fund_accounts`, {
    method: "POST",
    headers: {
      Authorization: authHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`RazorpayX createFundAccount failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

export interface PayoutInput {
  account_number: string; // your RazorpayX account/virtual account number
  fund_account_id: string;
  amount: number; // paise
  currency: string;
  mode: "IMPS" | "NEFT" | "RTGS" | "UPI";
  purpose: "payout" | "refund" | "cashback" | "payout_to_card" | "salary" | "utility_bill" | "vendor_bill";
  queue_if_low_balance?: boolean;
  reference_id?: string;
  narration?: string;
  notes?: Record<string, string>;
}

export async function createPayout(env: Env, input: PayoutInput): Promise<any> {
  const res = await fetch(`${RZX_BASE}/payouts`, {
    method: "POST",
    headers: {
      Authorization: authHeader(env),
      "X-Payout-Idempotency": input.reference_id || crypto.randomUUID(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...input,
      queue_if_low_balance: input.queue_if_low_balance ?? true,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`RazorpayX createPayout failed: ${res.status} ${txt}`);
  }
  return await res.json();
}

export async function fetchPayout(env: Env, payoutId: string): Promise<any> {
  const res = await fetch(`${RZX_BASE}/payouts/${payoutId}`, {
    headers: { Authorization: authHeader(env) },
  });
  if (!res.ok) throw new Error(`RazorpayX fetchPayout failed: ${res.status}`);
  return await res.json();
}
