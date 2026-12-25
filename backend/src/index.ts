// ASK Kiosk v2 - Cloudflare Workers entry point.
// Handles HTTP (via Hono), Queue consumers, and Cron Triggers.

import { Hono } from "hono";
import type { HonoEnv, Env } from "./types/env";

import { withRequestId, withPrisma, withCors } from "./middleware/common";

import authRoutes from "./routes/auth";
import jobRoutes from "./routes/jobs";
import kioskUiRoutes from "./routes/kiosk-ui";
import agentRoutes from "./routes/agent";
import operatorRoutes from "./routes/operator";
import customerRoutes from "./routes/customer";
import publicRoutes from "./routes/public";
import platformRoutes from "./routes/platform";
import webhookRoutes from "./routes/webhooks";

import { runWatchdog, detectOfflineKiosks, runWeeklyPayouts } from "./services/cron";
import { createPrisma } from "./lib/prisma";
import { sendTemplate, templateNameFor } from "./services/whatsapp";
import { sendEmail, alertEmailHtml } from "./services/email";
import specialtyRoutes from "./routes/specialty-jobs";
import invoiceRoutes from "./routes/invoices";

const app = new Hono<HonoEnv>();

app.use("*", withCors);
app.use("*", withRequestId);

// Health check: no DB, no middleware - for uptime pings and first-deploy smoke test
app.get("/api/health", (c) =>
  c.json({ ok: true, service: "ask-kiosk-v2", env: c.env.ENV })
);

// Everything below uses Prisma
app.use("*", withPrisma);

// Mount routers
app.route("/api/auth", authRoutes);
app.route("/api", publicRoutes);
app.route("/api", jobRoutes);
app.route("/api", kioskUiRoutes);
app.route("/api/agent", agentRoutes);
app.route("/api/operator", operatorRoutes);
app.route("/api/customer", customerRoutes);
app.route("/api/platform", platformRoutes);
app.route("/api/webhooks", webhookRoutes);
app.route("/api", specialtyRoutes);
app.route("/api", invoiceRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  console.error("Unhandled error:", err);
  const payload: Record<string, unknown> = { error: "Internal error", requestId: c.var.requestId };
  if (c.env.ENV !== "production") {
    payload.message = err instanceof Error ? err.message : String(err);
    payload.stack = err instanceof Error ? err.stack : undefined;
  }
  return c.json(payload, 500);
});

export default {
  // HTTP
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx);
  },

  // Cron
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const cron = controller.cron;
    try {
      if (cron === "*/2 * * * *") {
        await runWatchdog(env);
      } else if (cron === "*/5 * * * *") {
        await detectOfflineKiosks(env);
      } else if (cron === "0 2 * * 1") {
        await runWeeklyPayouts(env);
      }
    } catch (e) {
      console.error("Scheduled task failed:", cron, e);
    }
  },

  // Queue consumer (alerts: WhatsApp / email delivery)
  async queue(batch: MessageBatch<any>, env: Env): Promise<void> {
    const prisma = createPrisma(env);
    try {
      for (const msg of batch.messages) {
        try {
          const { type, alertId, channel } = msg.body;
          if (type === "deliver_alert") {
            const alert = await prisma.operatorAlert.findUnique({
              where: { id: alertId },
              include: { operator: true },
            });
            if (!alert) { msg.ack(); continue; }

            if (channel === "whatsapp" && env.WHATSAPP_API_KEY && alert.operator.phone) {
              const template = templateNameFor(alert.type);
              if (template) {
                try {
                  const context = alert.contextJson ? JSON.parse(alert.contextJson) : {};
                  // Params depend on template; most take [businessName, kioskName, value]
                  const params = [
                    alert.operator.businessName,
                    context.kioskName || alert.operator.businessName,
                    context.afterCount != null ? String(context.afterCount) : alert.title,
                  ];
                  await sendTemplate(env, {
                    toPhone: alert.operator.phone,
                    template,
                    langCode: "en",
                    bodyParams: params,
                  });
                  await prisma.operatorAlert.update({
                    where: { id: alertId },
                    data: { whatsappSentAt: new Date() },
                  });
                } catch (e: any) {
                  console.error("WhatsApp template send failed:", e.message);
                  throw e;
                }
              }
            } else if (channel === "email" && alert.operator.email) {
              if (env.RESEND_API_KEY) {
                try {
                  await sendEmail(env, {
                    to: alert.operator.email,
                    subject: alert.title,
                    html: alertEmailHtml(alert.title, alert.body, env.DASHBOARD_URL),
                    text: `${alert.title}\n\n${alert.body}`,
                  });
                  await prisma.operatorAlert.update({
                    where: { id: alertId },
                    data: { emailSentAt: new Date() },
                  });
                } catch (e: any) {
                  console.error("Email send failed:", e.message);
                  throw e;
                }
              }
            }
          }
          msg.ack();
        } catch (e) {
          console.error("Alert delivery failed:", e);
          msg.retry();
        }
      }
    } finally {
      await prisma.$disconnect();
    }
  },
};
