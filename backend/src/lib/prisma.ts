// Prisma client factory for Cloudflare Workers using Prisma Postgres (Accelerate).
// Each request gets its own client because Workers can't hold connections.

import { PrismaClient } from "@prisma/client";
import { withAccelerate } from "@prisma/extension-accelerate";
import type { Env } from "../types/env";

export function createPrisma(env: Env): PrismaClient {
  const client = new PrismaClient({
    datasourceUrl: env.DATABASE_URL,
  });
  return client.$extends(withAccelerate()) as unknown as PrismaClient;
}
