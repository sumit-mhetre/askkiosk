// Auth middleware for Hono. Different middleware for different actors.

import type { MiddlewareHandler } from "hono";
import type { HonoEnv } from "../types/env";
import { verifyToken } from "../lib/jwt";

function getBearer(c: any): string | null {
  const h = c.req.header("authorization") || c.req.header("Authorization");
  if (!h) return null;
  const parts = h.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") return null;
  return parts[1];
}

export const requirePlatformAdmin: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const token = getBearer(c);
  if (!token) return c.json({ error: "No token" }, 401);
  const payload = await verifyToken(token, c.env.JWT_SECRET);
  if (!payload || payload.kind !== "platform_admin") {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("platformAdminId", payload.sub);
  await next();
};

export const requireOperator: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const token = getBearer(c);
  if (!token) return c.json({ error: "No token" }, 401);
  const payload = await verifyToken(token, c.env.JWT_SECRET);
  if (!payload) return c.json({ error: "Unauthorized" }, 401);

  // Operator token OR a staff token resolves to their operator
  if (payload.kind === "operator") {
    c.set("operatorId", payload.sub);
  } else if (payload.kind === "staff" && payload.operatorId) {
    c.set("operatorId", payload.operatorId);
    c.set("staffId", payload.sub);
    c.set("staffRole", payload.role);
  } else {
    return c.json({ error: "Operator access required" }, 403);
  }
  await next();
};

export const requireCustomer: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const token = getBearer(c);
  if (!token) return c.json({ error: "No token" }, 401);
  const payload = await verifyToken(token, c.env.JWT_SECRET);
  if (!payload || payload.kind !== "customer") {
    return c.json({ error: "Customer login required" }, 401);
  }
  c.set("customerId", payload.sub);
  await next();
};

// Optional customer: sets customerId if token present but doesn't fail.
export const optionalCustomer: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const token = getBearer(c);
  if (token) {
    const payload = await verifyToken(token, c.env.JWT_SECRET);
    if (payload && payload.kind === "customer") {
      c.set("customerId", payload.sub);
    }
  }
  await next();
};

// Kiosk agent auth: uses a per-kiosk API key.
export const requireKioskAgent: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const key = c.req.header("x-kiosk-key");
  const kioskId = c.req.header("x-kiosk-id");
  if (!key || !kioskId) return c.json({ error: "Missing kiosk credentials" }, 401);

  // Kiosk keys are stored in KV as kiosk-key:<kioskId> => hashedKey
  const expected = await c.env.CACHE.get(`kiosk-key:${kioskId}`);
  if (!expected || expected !== key) {
    // Fall back to DB check
    const kiosk = await c.var.prisma.kiosk.findUnique({ where: { id: kioskId } });
    if (!kiosk) return c.json({ error: "Unknown kiosk" }, 401);
    // Expectation: kiosk key stored in Setting or similar. For v2 we keep it
    // simple and store the hashed key in Kiosk as a separate column later.
    // For now, require KV entry.
    return c.json({ error: "Kiosk key not registered" }, 401);
  }
  c.set("kioskId", kioskId);
  await next();
};
