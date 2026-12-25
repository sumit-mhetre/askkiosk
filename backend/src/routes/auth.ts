// Authentication routes: platform admin, operator, staff, customer.

import { Hono } from "hono";
import { z } from "zod";
import type { HonoEnv } from "../types/env";
import { hashPassword, verifyPassword, generateNumericCode } from "../lib/password";
import { signToken } from "../lib/jwt";

const auth = new Hono<HonoEnv>();

// ---- Platform admin login ----
auth.post("/platform/login", async (c) => {
  const body = await c.req.json();
  const parsed = z.object({ email: z.string().email(), password: z.string() }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const prisma = c.var.prisma;
  const admin = await prisma.platformAdmin.findUnique({ where: { email: parsed.data.email } });
  if (!admin || !(await verifyPassword(parsed.data.password, admin.passwordHash))) {
    return c.json({ error: "Invalid credentials" }, 401);
  }
  const token = await signToken({ kind: "platform_admin", sub: admin.id }, c.env.JWT_SECRET);
  return c.json({ token, admin: { id: admin.id, email: admin.email, name: admin.name } });
});

// ---- Operator signup (public, KYC pending by default) ----
auth.post("/operator/signup", async (c) => {
  const body = await c.req.json();
  const schema = z.object({
    businessName: z.string().min(2),
    contactName: z.string().min(2),
    email: z.string().email(),
    phone: z.string().min(10),
    password: z.string().min(8),
    city: z.string().optional(),
    state: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input", details: parsed.error.flatten() }, 400);

  const prisma = c.var.prisma;
  const existing = await prisma.operator.findUnique({ where: { email: parsed.data.email } });
  if (existing) return c.json({ error: "Email already registered" }, 409);

  const op = await prisma.operator.create({
    data: {
      businessName: parsed.data.businessName,
      contactName: parsed.data.contactName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      passwordHash: await hashPassword(parsed.data.password),
      city: parsed.data.city,
      state: parsed.data.state,
      brandName: parsed.data.businessName,
      pricing: { create: {} }, // default pricing row
    },
  });

  const token = await signToken({ kind: "operator", sub: op.id }, c.env.JWT_SECRET);
  return c.json({
    token,
    operator: {
      id: op.id,
      businessName: op.businessName,
      email: op.email,
      kycStatus: op.kycStatus,
    },
  });
});

// ---- Operator login ----
auth.post("/operator/login", async (c) => {
  const body = await c.req.json();
  const parsed = z.object({ email: z.string().email(), password: z.string() }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const prisma = c.var.prisma;
  const op = await prisma.operator.findUnique({ where: { email: parsed.data.email } });
  if (!op || !op.isActive || !(await verifyPassword(parsed.data.password, op.passwordHash))) {
    return c.json({ error: "Invalid credentials" }, 401);
  }
  const token = await signToken({ kind: "operator", sub: op.id }, c.env.JWT_SECRET);
  return c.json({
    token,
    operator: {
      id: op.id,
      businessName: op.businessName,
      email: op.email,
      kycStatus: op.kycStatus,
      brandName: op.brandName,
    },
  });
});

// ---- Staff login ----
auth.post("/staff/login", async (c) => {
  const body = await c.req.json();
  const parsed = z.object({ email: z.string().email(), password: z.string() }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const prisma = c.var.prisma;
  const staff = await prisma.operatorStaff.findUnique({
    where: { email: parsed.data.email },
    include: { operator: true },
  });
  if (!staff || !staff.isActive || !(await verifyPassword(parsed.data.password, staff.passwordHash))) {
    return c.json({ error: "Invalid credentials" }, 401);
  }
  const token = await signToken(
    { kind: "staff", sub: staff.id, operatorId: staff.operatorId, role: staff.role },
    c.env.JWT_SECRET
  );
  return c.json({
    token,
    staff: {
      id: staff.id,
      name: staff.name,
      email: staff.email,
      role: staff.role,
      operator: { id: staff.operator.id, businessName: staff.operator.businessName },
    },
  });
});

// ---- Customer OTP login (phone-based) ----
auth.post("/customer/otp/request", async (c) => {
  const body = await c.req.json();
  const parsed = z.object({ phone: z.string().min(10).max(15) }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid phone" }, 400);

  // Rate-limit: 3 OTPs per phone per hour
  const rateKey = `otp-rate:${parsed.data.phone}`;
  const count = parseInt((await c.env.CACHE.get(rateKey)) || "0", 10);
  if (count >= 3) return c.json({ error: "Too many requests. Try later." }, 429);

  const otp = generateNumericCode(6);
  await c.env.CACHE.put(`otp:${parsed.data.phone}`, otp, { expirationTtl: 300 });
  await c.env.CACHE.put(rateKey, String(count + 1), { expirationTtl: 3600 });

  // TODO: send via SMS gateway. For now, dev-only: return OTP if ENV != production.
  // In production, enqueue to ALERT_QUEUE with type=sms.
  const dev = c.env.ENV !== "production";
  return c.json({ ok: true, devOtp: dev ? otp : undefined });
});

auth.post("/customer/otp/verify", async (c) => {
  const body = await c.req.json();
  const parsed = z.object({
    phone: z.string().min(10),
    otp: z.string().length(6),
    name: z.string().optional(),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const stored = await c.env.CACHE.get(`otp:${parsed.data.phone}`);
  if (!stored || stored !== parsed.data.otp) {
    return c.json({ error: "Invalid or expired OTP" }, 401);
  }
  await c.env.CACHE.delete(`otp:${parsed.data.phone}`);

  const prisma = c.var.prisma;
  let customer = await prisma.customer.findUnique({ where: { phone: parsed.data.phone } });
  if (!customer) {
    customer = await prisma.customer.create({
      data: { phone: parsed.data.phone, name: parsed.data.name },
    });
  } else {
    await prisma.customer.update({
      where: { id: customer.id },
      data: { lastLoginAt: new Date(), name: parsed.data.name || customer.name },
    });
  }

  const token = await signToken({ kind: "customer", sub: customer.id }, c.env.JWT_SECRET, "30d");
  return c.json({
    token,
    customer: { id: customer.id, phone: customer.phone, name: customer.name },
  });
});

export default auth;
