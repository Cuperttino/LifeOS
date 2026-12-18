// LifeOS · registro de dispositivos y calendario de avisos
// GET    → clave pública VAPID
// POST   { id, subscription, schedule:[{at,title,body,tag}] } → guarda/actualiza
// DELETE { id } → elimina el dispositivo
import { ready, body, vapid } from "./_lib.js";

const MAX = 400;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const sql = await ready();
    if (req.method === "GET") {
      const k = await vapid(sql);
      return res.status(200).json({ publicKey: k.publicKey });
    }
    const b = await body(req);
    const id = String(b.id || "");
    if (!/^[a-z0-9-]{8,64}$/i.test(id)) return res.status(400).json({ error: "id no válido" });

    if (req.method === "DELETE") {
      await sql`delete from lifeos_devices where id = ${id}`;
      return res.status(200).json({ ok: true });
    }
    if (req.method === "POST") {
      const sub = b.subscription;
      if (!sub || typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || !sub.keys) return res.status(400).json({ error: "suscripción no válida" });
      const now = Date.now();
      const schedule = (Array.isArray(b.schedule) ? b.schedule : [])
        .filter(x => x && Number.isFinite(x.at) && x.at > now - 36e5 && x.at < now + 32 * 864e5)
        .slice(0, MAX)
        .map(x => ({ at: Math.round(x.at), title: String(x.title || "LifeOS").slice(0, 120), body: String(x.body || "").slice(0, 300), tag: String(x.tag || "").slice(0, 120) }))
        .sort((a, c) => a.at - c.at);
      const nextAt = schedule.length ? schedule[0].at : null;
      await sql`insert into lifeos_devices (id, subscription, schedule, next_at, updated)
        values (${id}, ${JSON.stringify(sub)}::jsonb, ${JSON.stringify(schedule)}::jsonb, ${nextAt}, ${now})
        on conflict (id) do update set subscription = excluded.subscription, schedule = excluded.schedule, next_at = excluded.next_at, updated = excluded.updated`;
      return res.status(200).json({ ok: true, scheduled: schedule.length });
    }
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Método no permitido" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
}
