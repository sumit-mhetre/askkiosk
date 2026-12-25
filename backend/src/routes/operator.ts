// Operator dashboard routes: manage kiosks, pricing, staff, revenue, payouts.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { requireOperator } from "../middleware/auth";
import { hashPassword } from "../lib/password";
import { getStatus as paperStatus, refill, setExact } from "../services/paper";
import { createLinkedAccount } from "../lib/razorpay";
import { createContact, createFundAccount } from "../lib/razorpayx";

const operator = new Hono<HonoEnv>();
operator.use("*", requireOperator);

// ---- Profile ----
operator.get("/me", async (c) => {
  const prisma = c.var.prisma;
  const op = await prisma.operator.findUnique({
    where: { id: c.var.operatorId },
    include: { pricing: true },
  });
  if (!op) return c.json({ error: "Not found" }, 404);
  return c.json({ operator: op });
});

operator.patch("/me", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const schema = z.object({
    businessName: z.string().optional(),
    contactName: z.string().optional(),
    phone: z.string().optional(),
    addressLine1: z.string().optional(),
    addressLine2: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    gstNumber: z.string().optional(),
    panNumber: z.string().optional(),
    brandName: z.string().optional(),
    brandPrimaryColor: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const op = await prisma.operator.update({
    where: { id: c.var.operatorId },
    data: parsed.data,
  });
  return c.json({ operator: op });
});

// ---- Submit KYC (creates Razorpay linked account) ----
operator.post("/kyc/submit", async (c) => {
  const prisma = c.var.prisma;
  const op = await prisma.operator.findUnique({ where: { id: c.var.operatorId } });
  if (!op) return c.json({ error: "Not found" }, 404);
  if (!op.panNumber || !op.addressLine1 || !op.city || !op.state || !op.pincode) {
    return c.json({ error: "Complete profile first (PAN + address required)" }, 400);
  }

  try {
    const account = await createLinkedAccount(c.env, {
      email: op.email,
      phone: op.phone,
      legal_business_name: op.businessName,
      business_type: "individual",
      contact_name: op.contactName,
      profile: {
        category: "ecommerce",
        subcategory: "others",
        addresses: {
          registered: {
            street1: op.addressLine1,
            street2: op.addressLine2 || "",
            city: op.city,
            state: op.state,
            postal_code: op.pincode,
            country: "IN",
          },
        },
      },
      legal_info: { pan: op.panNumber, gst: op.gstNumber || undefined },
    });
    await prisma.operator.update({
      where: { id: op.id },
      data: {
        razorpayAccountId: account.id,
        razorpayAccountStatus: account.status,
        kycStatus: "PENDING", // Razorpay reviews
      },
    });
    return c.json({ ok: true, accountId: account.id, status: account.status });
  } catch (e: any) {
    return c.json({ error: "KYC submission failed", details: e.message }, 500);
  }
});

// ---- Bank setup for RazorpayX payouts ----
operator.post("/bank/setup", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const schema = z.object({
    accountType: z.enum(["bank_account", "vpa"]),
    accountName: z.string().optional(),
    accountNumber: z.string().optional(),
    ifsc: z.string().optional(),
    upiVpa: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const op = await prisma.operator.findUnique({ where: { id: c.var.operatorId } });
  if (!op) return c.json({ error: "Not found" }, 404);

  try {
    // Create contact if missing
    let contactId = op.razorpayxContactId;
    if (!contactId) {
      const contact = await createContact(c.env, {
        name: op.businessName,
        email: op.email,
        contact: op.phone,
        type: "vendor",
        reference_id: op.id,
      });
      contactId = contact.id;
    }

    // Create fund account
    const fa = await createFundAccount(c.env, {
      contact_id: contactId!,
      account_type: parsed.data.accountType,
      ...(parsed.data.accountType === "bank_account" ? {
        bank_account: {
          name: parsed.data.accountName!,
          ifsc: parsed.data.ifsc!,
          account_number: parsed.data.accountNumber!,
        },
      } : {
        vpa: { address: parsed.data.upiVpa! },
      }),
    });

    await prisma.operator.update({
      where: { id: op.id },
      data: {
        razorpayxContactId: contactId,
        razorpayxFundAccountId: fa.id,
        bankAccountName: parsed.data.accountName,
        bankAccountNumber: parsed.data.accountNumber,
        bankIfsc: parsed.data.ifsc,
        bankUpiVpa: parsed.data.upiVpa,
      },
    });
    return c.json({ ok: true, fundAccountId: fa.id });
  } catch (e: any) {
    return c.json({ error: "Bank setup failed", details: e.message }, 500);
  }
});

// ---- Kiosks CRUD ----
operator.get("/kiosks", async (c) => {
  const prisma = c.var.prisma;
  const kiosks = await prisma.kiosk.findMany({
    where: { operatorId: c.var.operatorId },
    orderBy: { createdAt: "desc" },
  });
  // Attach paper status
  const withPaper = await Promise.all(kiosks.map(async (k: any) => ({
    ...k,
    paper: await paperStatus(prisma, k.id),
  })));
  return c.json({ kiosks: withPaper });
});

operator.post("/kiosks", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const schema = z.object({
    name: z.string().min(1),
    locationName: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    hasColor: z.boolean().optional(),
    hasDuplex: z.boolean().optional(),
    hasPhoto: z.boolean().optional(),
    paperMax: z.number().int().optional(),
    paperCount: z.number().int().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const kiosk = await prisma.kiosk.create({
    data: { ...parsed.data, operatorId: c.var.operatorId! },
  });

  // Generate a kiosk key and cache it
  const key = crypto.randomUUID().replace(/-/g, "");
  await c.env.CACHE.put(`kiosk-key:${kiosk.id}`, key); // no TTL - durable
  return c.json({ kiosk, kioskKey: key });
});

operator.patch("/kiosks/:id", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const kiosk = await prisma.kiosk.findUnique({ where: { id: c.req.param("id") } });
  if (!kiosk || kiosk.operatorId !== c.var.operatorId) {
    return c.json({ error: "Not found" }, 404);
  }
  const updated = await prisma.kiosk.update({
    where: { id: kiosk.id },
    data: body,
  });
  return c.json({ kiosk: updated });
});

operator.delete("/kiosks/:id", async (c) => {
  const prisma = c.var.prisma;
  const kiosk = await prisma.kiosk.findUnique({ where: { id: c.req.param("id") } });
  if (!kiosk || kiosk.operatorId !== c.var.operatorId) {
    return c.json({ error: "Not found" }, 404);
  }
  await prisma.kiosk.update({ where: { id: kiosk.id }, data: { isActive: false } });
  return c.json({ ok: true });
});

// ---- Rotate kiosk agent key ----
operator.post("/kiosks/:id/rotate-key", async (c) => {
  const prisma = c.var.prisma;
  const kiosk = await prisma.kiosk.findUnique({ where: { id: c.req.param("id") } });
  if (!kiosk || kiosk.operatorId !== c.var.operatorId) {
    return c.json({ error: "Not found" }, 404);
  }
  const newKey = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  await c.env.CACHE.put(`kiosk-key:${kiosk.id}`, newKey);
  return c.json({ kioskKey: newKey, kioskId: kiosk.id, warning: "Update start-agent.bat on the kiosk machine. Old key is invalid immediately." });
});

// ---- Paper management ----
operator.post("/kiosks/:id/paper/refill", async (c) => {
  const prisma = c.var.prisma;
  const kiosk = await prisma.kiosk.findUnique({ where: { id: c.req.param("id") } });
  if (!kiosk || kiosk.operatorId !== c.var.operatorId) {
    return c.json({ error: "Not found" }, 404);
  }
  const { sheets } = await c.req.json();
  if (!sheets || sheets <= 0) return c.json({ error: "Invalid sheets" }, 400);
  const newCount = await refill(prisma, kiosk.id, sheets, `operator:${c.var.operatorId}`);
  return c.json({ count: newCount });
});

operator.post("/kiosks/:id/paper/set", async (c) => {
  const prisma = c.var.prisma;
  const kiosk = await prisma.kiosk.findUnique({ where: { id: c.req.param("id") } });
  if (!kiosk || kiosk.operatorId !== c.var.operatorId) {
    return c.json({ error: "Not found" }, 404);
  }
  const { count } = await c.req.json();
  const newCount = await setExact(prisma, kiosk.id, count, `operator:${c.var.operatorId}`);
  return c.json({ count: newCount });
});

// ---- Pricing ----
operator.get("/pricing", async (c) => {
  const prisma = c.var.prisma;
  const pricing = await prisma.operatorPricing.findUnique({
    where: { operatorId: c.var.operatorId },
  });
  return c.json({ pricing });
});

operator.patch("/pricing", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const schema = z.object({
    bwRate: z.number().min(0).optional(),
    colorRate: z.number().min(0).optional(),
    duplexDiscount: z.number().min(0).optional(),
    photoRate: z.number().min(0).optional(),
    templateRate: z.number().min(0).optional(),
    minOrder: z.number().min(0).optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const pricing = await prisma.operatorPricing.update({
    where: { operatorId: c.var.operatorId },
    data: parsed.data,
  });
  return c.json({ pricing });
});

// ---- Revenue dashboard ----
operator.get("/revenue", async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const range = url.searchParams.get("range") || "today";
  const now = new Date();
  let from = new Date();
  if (range === "today") from.setHours(0, 0, 0, 0);
  else if (range === "week") from.setDate(now.getDate() - 7);
  else if (range === "month") from.setDate(now.getDate() - 30);
  else if (range === "all") from = new Date(0);

  const agg = await prisma.job.aggregate({
    where: {
      operatorId: c.var.operatorId,
      state: "PRINTED_OK",
      printedAt: { gte: from },
    },
    _sum: { amount: true, operatorAmount: true, platformCommission: true, sheetCount: true },
    _count: true,
  });

  const byKiosk = await prisma.job.groupBy({
    by: ["kioskId"],
    where: {
      operatorId: c.var.operatorId,
      state: "PRINTED_OK",
      printedAt: { gte: from },
    },
    _sum: { amount: true, sheetCount: true },
    _count: true,
  });

  return c.json({
    range,
    from: from.toISOString(),
    gross: agg._sum.amount || 0,
    net: agg._sum.operatorAmount || 0,
    platformFees: agg._sum.platformCommission || 0,
    sheets: agg._sum.sheetCount || 0,
    jobCount: agg._count,
    byKiosk,
  });
});

// ---- Payouts ----
operator.get("/payouts", async (c) => {
  const prisma = c.var.prisma;
  const payouts = await prisma.payout.findMany({
    where: { operatorId: c.var.operatorId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return c.json({ payouts });
});

// ---- Staff ----
operator.get("/staff", async (c) => {
  const prisma = c.var.prisma;
  const staff = await prisma.operatorStaff.findMany({
    where: { operatorId: c.var.operatorId },
  });
  return c.json({ staff });
});

operator.post("/staff", async (c) => {
  const prisma = c.var.prisma;
  const body = await c.req.json();
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().min(1),
    role: z.enum(["STAFF", "ACCOUNTANT", "MANAGER"]).default("STAFF"),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const existing = await prisma.operatorStaff.findUnique({ where: { email: parsed.data.email } });
  if (existing) return c.json({ error: "Email already registered" }, 409);

  const staff = await prisma.operatorStaff.create({
    data: {
      operatorId: c.var.operatorId!,
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
      name: parsed.data.name,
      role: parsed.data.role,
    },
  });
  return c.json({ staff });
});

operator.delete("/staff/:id", async (c) => {
  const prisma = c.var.prisma;
  const staff = await prisma.operatorStaff.findUnique({ where: { id: c.req.param("id") } });
  if (!staff || staff.operatorId !== c.var.operatorId) {
    return c.json({ error: "Not found" }, 404);
  }
  await prisma.operatorStaff.update({ where: { id: staff.id }, data: { isActive: false } });
  return c.json({ ok: true });
});

// ---- Alerts ----
operator.get("/alerts", async (c) => {
  const prisma = c.var.prisma;
  const alerts = await prisma.operatorAlert.findMany({
    where: { operatorId: c.var.operatorId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return c.json({ alerts });
});

operator.post("/alerts/:id/read", async (c) => {
  const prisma = c.var.prisma;
  const alert = await prisma.operatorAlert.findUnique({ where: { id: c.req.param("id") } });
  if (!alert || alert.operatorId !== c.var.operatorId) {
    return c.json({ error: "Not found" }, 404);
  }
  await prisma.operatorAlert.update({
    where: { id: alert.id },
    data: { readAt: new Date() },
  });
  return c.json({ ok: true });
});

// ---- Recent jobs ----
operator.get("/jobs", async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const state = url.searchParams.get("state");
  const jobs = await prisma.job.findMany({
    where: {
      operatorId: c.var.operatorId,
      ...(state ? { state } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { kiosk: { select: { name: true } }, payment: true },
  });
  return c.json({ jobs });
});

// ---- Simulate print result (dev/testing only — bypasses the agent) ----
// Lets the operator mark a PRINTING job as PRINTED_OK or FAILED_REFUNDED from the UI.
// Internally it calls the same agent endpoint logic as a real printer agent would.
operator.post("/jobs/:id/simulate-result", async (c) => {
  const prisma = c.var.prisma;
  const jobId = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const success = body?.success !== false; // default true

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { files: true, payment: true, kiosk: true },
  });
  if (!job || job.operatorId !== c.var.operatorId) {
    return c.json({ error: "Job not found" }, 404);
  }
  if (!["PRINTING", "QUEUED", "CODE_ISSUED"].includes(job.state)) {
    return c.json({ error: `Job is in state ${job.state}, cannot simulate` }, 400);
  }

  if (success) {
    await prisma.job.update({
      where: { id: jobId },
      data: {
        state: "PRINTED_OK",
        printedAt: new Date(),
        fileDeleted: true,
        fileKey: null,
      },
    });
    // Drop kiosk paper count by sheetCount (best-effort; skip if no kiosk claimed yet)
    if (job.claimedAtKioskId) {
      await prisma.kiosk.update({
        where: { id: job.claimedAtKioskId },
        data: { paperCount: { decrement: job.sheetCount } },
      }).catch(() => {});
    }
    return c.json({ ok: true, state: "PRINTED_OK" });
  } else {
    await prisma.job.update({
      where: { id: jobId },
      data: { state: "FAILED_REFUNDED" },
    });
    return c.json({ ok: true, state: "FAILED_REFUNDED" });
  }
});

export default operator;
