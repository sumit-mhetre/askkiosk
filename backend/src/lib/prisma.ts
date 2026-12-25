// Prisma client factory for Cloudflare Workers via Hyperdrive.
// Each request gets its own client because Workers can't hold connections.

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import type { Env } from "../types/env";

export function createPrisma(env: Env): PrismaClient {
  const connectionString = env.HYPERDRIVE.connectionString;
  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter } as any);
}
