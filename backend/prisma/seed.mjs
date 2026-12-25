// Seed script for Prisma Postgres. Run: node prisma/seed.mjs
// Requires DATABASE_URL env var.

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Platform admin
  const adminEmail = process.env.PLATFORM_ADMIN_EMAIL || "admin@askkiosk.local";
  const adminPw = process.env.PLATFORM_ADMIN_PASSWORD || "changeme123";
  const existing = await prisma.platformAdmin.findUnique({ where: { email: adminEmail } });
  if (!existing) {
    await prisma.platformAdmin.create({
      data: {
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPw, 10),
        name: "Platform Admin",
      },
    });
    console.log(`Created platform admin: ${adminEmail} / ${adminPw}`);
  } else {
    console.log(`Platform admin exists: ${adminEmail}`);
  }

  // Platform defaults
  await prisma.platformSetting.upsert({
    where: { key: "platform_name" },
    update: {},
    create: { key: "platform_name", value: JSON.stringify("ASK Kiosk") },
  });

  // Seed a demo operator (optional - skip in production)
  if (process.env.SEED_DEMO === "true") {
    const demoOp = await prisma.operator.upsert({
      where: { email: "demo@askkiosk.local" },
      update: {},
      create: {
        businessName: "Demo Print Shop",
        contactName: "Demo Owner",
        email: "demo@askkiosk.local",
        phone: "+919999999999",
        passwordHash: await bcrypt.hash("demo1234", 10),
        kycStatus: "APPROVED",
        brandName: "Demo Print Shop",
        city: "Mumbai",
        state: "Maharashtra",
        pricing: { create: {} },
      },
    });
    console.log(`Demo operator: ${demoOp.email} / demo1234`);
  }

  // Seed a few common Indian form templates (placeholders - real PDFs would live in R2)
  const templates = [
    {
      name: "Bonafide Certificate Application",
      category: "college",
      language: "en",
      fieldsJson: JSON.stringify([
        { name: "studentName", label: "Student Name", type: "text", required: true },
        { name: "rollNumber", label: "Roll Number", type: "text", required: true },
        { name: "class", label: "Class / Year", type: "text", required: true },
        { name: "purpose", label: "Purpose", type: "textarea" },
      ]),
      pdfTemplateKey: "templates/bonafide.pdf",
    },
    {
      name: "RTI Application",
      category: "government",
      language: "en",
      fieldsJson: JSON.stringify([
        { name: "applicantName", label: "Applicant Name", type: "text", required: true },
        { name: "department", label: "Department", type: "text", required: true },
        { name: "information", label: "Information Sought", type: "textarea", required: true },
      ]),
      pdfTemplateKey: "templates/rti.pdf",
    },
    {
      name: "Rental Agreement",
      category: "legal",
      language: "en",
      fieldsJson: JSON.stringify([
        { name: "landlord", label: "Landlord Name", type: "text", required: true },
        { name: "tenant", label: "Tenant Name", type: "text", required: true },
        { name: "address", label: "Property Address", type: "textarea", required: true },
        { name: "rentAmount", label: "Monthly Rent", type: "number", required: true },
      ]),
      pdfTemplateKey: "templates/rental.pdf",
      pageCount: 3,
    },
  ];
  for (const t of templates) {
    await prisma.formTemplate.upsert({
      where: { id: t.name.toLowerCase().replace(/[^a-z0-9]/g, "-").slice(0, 36) },
      update: {},
      create: { id: t.name.toLowerCase().replace(/[^a-z0-9]/g, "-").slice(0, 36), ...t },
    });
  }
  console.log("Seeded form templates");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
