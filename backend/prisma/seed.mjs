// Seed script for Prisma Postgres. Run: node prisma/seed.mjs
// Requires DATABASE_URL env var.
// Uses Web Crypto PBKDF2 (matches backend/src/lib/password.ts).

import { PrismaClient } from "@prisma/client";
import { webcrypto } from "node:crypto";

const crypto = globalThis.crypto ?? webcrypto;
const prisma = new PrismaClient();

const ITERATIONS = 100_000;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

function b64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Buffer.from(bytes).toString("base64");
}

async function hashPassword(plain) {
  const salt = new Uint8Array(SALT_LENGTH);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(plain),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    KEY_LENGTH * 8
  );
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(new Uint8Array(bits))}`;
}

async function main() {
  // Platform admin
  const adminEmail = process.env.PLATFORM_ADMIN_EMAIL || "admin@askkiosk.local";
  const adminPw = process.env.PLATFORM_ADMIN_PASSWORD || "changeme123";
  const passwordHash = await hashPassword(adminPw);

  await prisma.platformAdmin.upsert({
    where: { email: adminEmail },
    update: { passwordHash }, // re-hash on every run so you can rotate creds safely
    create: {
      email: adminEmail,
      passwordHash,
      name: "Platform Admin",
    },
  });
  console.log(`Platform admin ready: ${adminEmail} / ${adminPw}`);

  // Platform defaults
  await prisma.platformSetting.upsert({
    where: { key: "platform_name" },
    update: {},
    create: { key: "platform_name", value: "ASK Kiosk" },
  });
  await prisma.platformSetting.upsert({
    where: { key: "default_commission_pct" },
    update: {},
    create: { key: "default_commission_pct", value: "15" },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
