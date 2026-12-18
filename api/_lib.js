// LifeOS · utilidades del servidor de notificaciones (Neon Postgres) · By Cuperttino
import webpush from "web-push";
import { neon } from "@neondatabase/serverless";

let _sql = null, _ready = null;

export function db() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.STORAGE_DATABASE_URL;
  if (!url) throw new Error("Falta conectar la base de datos (Neon)");
  if (!_sql) _sql = neon(url);
  return _sql;
}

// Crea las tablas la primera vez
export async function ready() {
  const sql = db();
  if (!_ready) _ready = (async () => {
    await sql`create table if not exists lifeos_devices (
      id text primary key,
      subscription jsonb not null,
      schedule jsonb not null default '[]'::jsonb,
      next_at bigint,
      updated bigint not null)`;
    await sql`create index if not exists lifeos_devices_next on lifeos_devices (next_at)`;
    await sql`create table if not exists lifeos_kv (k text primary key, v jsonb not null)`;
  })().catch(e => { _ready = null; throw e; });
  await _ready;
  return sql;
}

// Claves VAPID: de las variables de entorno o, si no existen, se generan una vez y se guardan en la base de datos
export async function vapid(sql) {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  let rows = await sql`select v from lifeos_kv where k = 'vapid'`;
  if (!rows.length) {
    const gen = webpush.generateVAPIDKeys();
    await sql`insert into lifeos_kv (k, v) values ('vapid', ${JSON.stringify(gen)}::jsonb) on conflict (k) do nothing`;
    rows = await sql`select v from lifeos_kv where k = 'vapid'`;
  }
  return rows[0].v;
}

export async function push(sql) {
  const k = await vapid(sql);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:lifeos@cuperttino.dev", k.publicKey, k.privateKey);
  return webpush;
}

export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
