// Migrate data from v1 (Render Postgres) to v2 (Cloudflare Prisma Postgres).
//
// Usage:
//   V1_DATABASE_URL="postgresql://..."  (your Render DB)
//   V2_DATABASE_URL="postgresql://..."  (your Cloudflare Prisma Postgres)
//   V1_OPERATOR_EMAIL="you@example.com" (email for default v2 operator you'll become)
//   V1_OPERATOR_PASSWORD="..."           (password for that operator)
//   node prisma/migrate-from-v1.mjs
//
// What this moves:
//   - Kiosks (v1 Kiosk → v2 Kiosk, all assigned to the single default operator you create)
//   - Jobs with state = PRINTED_OK or FAILED_REFUNDED (completed history only)
//   - Payment history
// What it skips:
//   - Files in R2 (v1 stored on local disk / Render ephemeral; already lost)
//   - In-flight jobs (CODE_ISSUED, QUEUED, PRINTING) - too risky to cross-move
//   - Operators / staff from v1 (v1 was single-operator)
//
// Honest: run this AFTER you've deployed v2 backend and created at least one operator
// manually. It assumes v2 schema is already set up with `prisma db push`.

import { PrismaClient as V2Client } from "@prisma/client";
import pg from "pg";
import bcrypt from "bcryptjs";

const V1_URL = process.env.V1_DATABASE_URL;
const V2_URL = process.env.V2_DATABASE_URL || process.env.DATABASE_URL;
const OP_EMAIL = process.env.V1_OPERATOR_EMAIL;
const OP_PASSWORD = process.env.V1_OPERATOR_PASSWORD;

if (!V1_URL || !V2_URL || !OP_EMAIL || !OP_PASSWORD) {
  console.error("Missing env: V1_DATABASE_URL, V2_DATABASE_URL, V1_OPERATOR_EMAIL, V1_OPERATOR_PASSWORD");
  process.exit(1);
}

const v1 = new pg.Client({ connectionString: V1_URL });
const v2 = new V2Client({ datasources: { db: { url: V2_URL } } });

async function main() {
  await v1.connect();
  console.log("Connected to v1 (Render Postgres)");

  // Step 1: Find or create the default v2 operator
  let operator = await v2.operator.findUnique({ where: { email: OP_EMAIL } });
  if (!operator) {
    operator = await v2.operator.create({
      data: {
        businessName: "Migrated from v1",
        contactName: "Owner",
        email: OP_EMAIL,
        phone: "+919999999999",
        passwordHash: await bcrypt.hash(OP_PASSWORD, 10),
        kycStatus: "APPROVED", // skip KYC for migrated self-operator
        isActive: true,
        pricing: { create: {} },
      },
    });
    console.log(`Created default operator: ${operator.id}`);
  } else {
    console.log(`Using existing operator: ${operator.id}`);
  }

  // Step 2: Migrate kiosks
  const v1Kiosks = await v1.query(`SELECT * FROM "Kiosk" WHERE "isActive" = true`);
  console.log(`v1 kiosks: ${v1Kiosks.rows.length}`);
  for (const k of v1Kiosks.rows) {
    const existing = await v2.kiosk.findUnique({ where: { id: k.id } });
    if (existing) {
      console.log(`  skip existing: ${k.name} (${k.id})`);
      continue;
    }
    await v2.kiosk.create({
      data: {
        id: k.id,
        operatorId: operator.id,
        name: k.name,
        locationName: k.location,
        isActive: k.isActive,
        createdAt: k.createdAt,
        paperTrackingEnabled: k.paperTrackingEnabled ?? false,
        paperCount: k.paperCount ?? 250,
        paperMax: k.paperMax ?? 500,
        paperLowThreshold: k.paperLowThreshold ?? 30,
        hasColor: true,
        hasDuplex: true,
        hasPhoto: true,
      },
    });
    console.log(`  migrated: ${k.name}`);
  }

  // Step 3: Migrate completed jobs (for revenue history)
  const v1Jobs = await v1.query(`
    SELECT * FROM "Job"
    WHERE state IN ('PRINTED_OK', 'FAILED_REFUNDED', 'EXPIRED')
    ORDER BY "createdAt" ASC
  `);
  console.log(`v1 completed jobs: ${v1Jobs.rows.length}`);

  let migrated = 0;
  for (const j of v1Jobs.rows) {
    const existing = await v2.job.findUnique({ where: { id: j.id } });
    if (existing) continue;
    try {
      await v2.job.create({
        data: {
          id: j.id,
          operatorId: operator.id,
          kioskId: j.kioskId,
          kind: "DOCUMENT",
          multiMode: j.multiMode || "single",
          originalName: j.originalName,
          fileType: j.fileType,
          fileDeleted: true, // files from v1 are gone
          pageCount: j.pageCount || 0,
          copies: j.copies || 1,
          mode: j.mode || "BW",
          doubleSided: j.doubleSided || false,
          sheetCount: j.sheetCount || j.pageCount || 0,
          unitRate: j.unitRate || 0,
          subtotal: j.amount || 0,
          platformCommission: 0, // historic, no commission was taken
          operatorAmount: j.amount || 0,
          amount: j.amount || 0,
          state: j.state,
          createdAt: j.createdAt,
          updatedAt: j.updatedAt,
          paidAt: j.paidAt,
          printedAt: j.printedAt,
        },
      });
      migrated++;
    } catch (e) {
      console.error(`  job ${j.id}: ${e.message}`);
    }
  }
  console.log(`Migrated ${migrated} jobs`);

  // Step 4: Migrate payments
  const v1Payments = await v1.query(`
    SELECT p.* FROM "Payment" p
    JOIN "Job" j ON p."jobId" = j.id
    WHERE j.state IN ('PRINTED_OK', 'FAILED_REFUNDED', 'EXPIRED')
  `);
  console.log(`v1 payments: ${v1Payments.rows.length}`);
  for (const p of v1Payments.rows) {
    const existing = await v2.payment.findUnique({ where: { jobId: p.jobId } });
    if (existing) continue;
    try {
      await v2.payment.create({
        data: {
          id: p.id,
          jobId: p.jobId,
          gateway: p.gateway || "razorpay",
          gatewayOrderId: p.gatewayOrderId,
          gatewayPaymentId: p.gatewayPaymentId,
          method: p.method,
          amount: p.amount,
          currency: p.currency || "INR",
          status: p.status,
          platformAmount: 0,
          operatorAmount: p.amount,
          refundId: p.refundId,
          refundedAt: p.refundedAt,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        },
      });
    } catch (e) {
      console.error(`  payment ${p.id}: ${e.message}`);
    }
  }

  console.log("\n✅ Migration complete");
  console.log(`Operator login: ${OP_EMAIL}`);
  console.log("Next: log in at /operator/login, verify your kiosks, regenerate kiosk keys, update Windows agent.");
}

main()
  .catch(e => { console.error("MIGRATION FAILED:", e); process.exit(1); })
  .finally(async () => {
    await v1.end();
    await v2.$disconnect();
  });
