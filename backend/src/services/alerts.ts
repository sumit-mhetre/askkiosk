// Alert service: creates OperatorAlert rows and enqueues delivery.

import type { PrismaClient, AlertType, AlertSeverity } from "@prisma/client";
import type { Env } from "../types/env";

export interface CreateAlertInput {
  operatorId: string;
  kioskId?: string;
  type: AlertType;
  severity?: AlertSeverity;
  title: string;
  body: string;
  context?: Record<string, any>;
  channels?: Array<"whatsapp" | "email">;
}

export async function createAlert(
  prisma: PrismaClient,
  env: Env,
  input: CreateAlertInput
): Promise<void> {
  const alert = await prisma.operatorAlert.create({
    data: {
      operatorId: input.operatorId,
      kioskId: input.kioskId,
      type: input.type,
      severity: input.severity || "INFO",
      title: input.title,
      body: input.body,
      contextJson: input.context ? JSON.stringify(input.context) : null,
    },
  });

  // Enqueue for delivery
  const channels = input.channels || ["whatsapp", "email"];
  for (const ch of channels) {
    await env.ALERT_QUEUE.send({
      type: "deliver_alert",
      alertId: alert.id,
      channel: ch,
    });
  }
}

export async function checkAndAlertLowPaper(
  prisma: PrismaClient,
  env: Env,
  kioskId: string,
  afterCount: number
): Promise<void> {
  const kiosk = await prisma.kiosk.findUnique({
    where: { id: kioskId },
    include: { operator: true },
  });
  if (!kiosk || !kiosk.paperTrackingEnabled) return;

  // Debounce: once per 6 hours per kiosk per type
  const dedupeKey = (t: string) => `alert-sent:${kioskId}:${t}`;

  if (afterCount <= 0) {
    const sent = await env.CACHE.get(dedupeKey("OUT_OF_PAPER"));
    if (sent) return;
    await env.CACHE.put(dedupeKey("OUT_OF_PAPER"), "1", { expirationTtl: 6 * 3600 });
    await createAlert(prisma, env, {
      operatorId: kiosk.operatorId,
      kioskId,
      type: "OUT_OF_PAPER",
      severity: "CRITICAL",
      title: `${kiosk.name} is out of paper`,
      body: `Your kiosk "${kiosk.name}" at ${kiosk.locationName || kiosk.city || "unknown"} has run out of paper. Customers cannot print until you refill.`,
      context: { kioskName: kiosk.name, location: kiosk.locationName },
    });
  } else if (afterCount <= kiosk.paperLowThreshold) {
    const sent = await env.CACHE.get(dedupeKey("LOW_PAPER"));
    if (sent) return;
    await env.CACHE.put(dedupeKey("LOW_PAPER"), "1", { expirationTtl: 6 * 3600 });
    await createAlert(prisma, env, {
      operatorId: kiosk.operatorId,
      kioskId,
      type: "LOW_PAPER",
      severity: "WARNING",
      title: `${kiosk.name} paper running low (${afterCount} sheets)`,
      body: `Your kiosk "${kiosk.name}" has only ${afterCount} sheets left. Refill soon to avoid service interruption.`,
      context: { kioskName: kiosk.name, afterCount },
    });
  }
}
