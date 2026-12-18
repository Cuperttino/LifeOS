// LifeOS · utilidades del servidor de notificaciones · By Cuperttino
import webpush from "web-push";
import { Redis } from "@upstash/redis";

export const SET = "lifeos:subs";
export const key = id => `lifeos:sub:${id}`;

export function redis() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Falta configurar la base de datos (Upstash Redis)");
  return new Redis({ url, token });
}

// Claves VAPID: de las variables de entorno o, si no existen, se generan una vez y se guardan en Redis
export async function vapid(db) {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  let k = await db.get("lifeos:vapid");
  if (!k || !k.publicKey) {
    const gen = webpush.generateVAPIDKeys();
    const ok = await db.set("lifeos:vapid", gen, { nx: true });
    k = ok ? gen : await db.get("lifeos:vapid");
  }
  return k;
}

export async function push(db) {
  const k = await vapid(db);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:lifeos@cuperttino.dev", k.publicKey, k.privateKey);
  return webpush;
}

export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
