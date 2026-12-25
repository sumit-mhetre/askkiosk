// Common middleware: request id, CORS, Prisma injection.

import type { MiddlewareHandler } from "hono";
import type { HonoEnv } from "../types/env";
import { createPrisma } from "../lib/prisma";

export const withRequestId: MiddlewareHandler<HonoEnv> = async (c, next) => {
  c.set("requestId", crypto.randomUUID());
  await next();
};

export const withPrisma: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const prisma = createPrisma(c.env);
  c.set("prisma", prisma);
  try {
    await next();
  } finally {
    // Workers can let the connection pool close itself after response.
    // Explicit disconnect can slow things down; we rely on short-lived pool.
    try { await prisma.$disconnect(); } catch { /* noop */ }
  }
};

export const withCors: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const origin = c.req.header("origin") || "*";
  c.header("Access-Control-Allow-Origin", origin);
  c.header("Access-Control-Allow-Credentials", "true");
  c.header(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Kiosk-Id, X-Kiosk-Key, X-Razorpay-Signature"
  );
  c.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  if (c.req.method === "OPTIONS") {
    return c.body(null, 204);
  }
  await next();
};
