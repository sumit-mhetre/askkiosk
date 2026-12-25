// Public routes: find a kiosk, view templates, platform health.

import { Hono } from "hono";
import type { HonoEnv } from "../types/env";

const pub = new Hono<HonoEnv>();

pub.get("/health", (c) => c.json({ ok: true, service: "ask-kiosk-v2", env: c.env.ENV }));

// ---- Find a kiosk: public map data ----
pub.get("/kiosks/find", async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const city = url.searchParams.get("city");
  const lat = parseFloat(url.searchParams.get("lat") || "");
  const lng = parseFloat(url.searchParams.get("lng") || "");
  const radiusKm = parseFloat(url.searchParams.get("radius") || "10");

  const kiosks = await prisma.kiosk.findMany({
    where: {
      isActive: true,
      isPublic: true,
      ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
    },
    select: {
      id: true,
      name: true,
      locationName: true,
      address: true,
      city: true,
      latitude: true,
      longitude: true,
      isOnline: true,
      hasColor: true,
      hasDuplex: true,
      hasPhoto: true,
      operator: { select: { brandName: true } },
    },
    take: 200,
  });

  // Haversine distance filter if lat/lng given
  let filtered = kiosks;
  if (!isNaN(lat) && !isNaN(lng)) {
    filtered = kiosks
      .map((k: any) => ({
        ...k,
        distanceKm: k.latitude && k.longitude
          ? haversine(lat, lng, k.latitude, k.longitude)
          : null,
      }))
      .filter((k: any) => k.distanceKm === null || k.distanceKm <= radiusKm)
      .sort((a: any, b: any) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }
  return c.json({ kiosks: filtered });
});

// ---- Browse form templates ----
pub.get("/templates", async (c) => {
  const prisma = c.var.prisma;
  const url = new URL(c.req.url);
  const category = url.searchParams.get("category");
  const language = url.searchParams.get("language") || "en";
  const templates = await prisma.formTemplate.findMany({
    where: {
      isActive: true,
      language,
      ...(category ? { category } : {}),
    },
    orderBy: { name: "asc" },
  });
  return c.json({ templates });
});

pub.get("/templates/:id", async (c) => {
  const prisma = c.var.prisma;
  const tpl = await prisma.formTemplate.findUnique({ where: { id: c.req.param("id") } });
  if (!tpl || !tpl.isActive) return c.json({ error: "Not found" }, 404);
  return c.json({ template: tpl });
});

function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export default pub;
