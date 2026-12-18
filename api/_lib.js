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

export function push() {
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) throw new Error("Faltan las claves VAPID");
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:lifeos@example.com", pub, priv);
  return webpush;
}

export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
