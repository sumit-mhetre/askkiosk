// Razorpay webhook handler. Verifies signature, updates Payment.

import { Hono } from "hono";
import type { HonoEnv } from "../types/env";
import { verifyWebhookSignature } from "../lib/razorpay";

const webhooks = new Hono<HonoEnv>();

webhooks.post("/razorpay", async (c) => {
  const signature = c.req.header("x-razorpay-signature");
  if (!signature) return c.json({ error: "Missing signature" }, 400);
  const rawBody = await c.req.text();
  const ok = await verifyWebhookSignature(rawBody, signature, c.env.RAZORPAY_WEBHOOK_SECRET);
  if (!ok) return c.json({ error: "Bad signature" }, 400);

  const event = JSON.parse(rawBody);
  const prisma = c.var.prisma;

  if (event.event === "payment.captured") {
    const payment = event.payload.payment.entity;
    const orderId = payment.order_id;
    const pay = await prisma.payment.findFirst({ where: { gatewayOrderId: orderId } });
    if (pay && pay.status !== "SUCCESS") {
      await prisma.payment.update({
        where: { id: pay.id },
        data: {
          gatewayPaymentId: payment.id,
          status: "SUCCESS",
          method: payment.method,
        },
      });
    }
  } else if (event.event === "payment.failed") {
    const payment = event.payload.payment.entity;
    const pay = await prisma.payment.findFirst({ where: { gatewayOrderId: payment.order_id } });
    if (pay) {
      await prisma.payment.update({
        where: { id: pay.id },
        data: { status: "FAILED" },
      });
    }
  } else if (event.event === "refund.processed") {
    const refund = event.payload.refund.entity;
    const pay = await prisma.payment.findFirst({ where: { gatewayPaymentId: refund.payment_id } });
    if (pay) {
      await prisma.payment.update({
        where: { id: pay.id },
        data: {
          status: "REFUNDED",
          refundId: refund.id,
          refundAmount: refund.amount / 100,
          refundedAt: new Date(),
        },
      });
    }
  }

  return c.json({ ok: true });
});

export default webhooks;
