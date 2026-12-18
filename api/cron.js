// LifeOS · envía los avisos que ya tocan. Lo llama un cron cada pocos minutos.
// Es seguro llamarlo de más: cada aviso se envía una sola vez.
import { redis, push, key, SET } from "./_lib.js";

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "No autorizado" });
  try {
    const db = redis(), wp = await push(db), now = Date.now();
    const ids = (await db.smembers(SET)) || [];
    let sent = 0, removed = 0;
    for (const id of ids) {
      const d = await db.get(key(id));
      if (!d || !d.subscription) { await db.srem(SET, id); continue; }
      const schedule = Array.isArray(d.schedule) ? d.schedule : [];
      const due = schedule.filter(x => x.at <= now);
      if (!due.length) continue;
      let gone = false;
      // Solo se envían los avisos de las últimas 3 horas (los más antiguos se descartan)
      for (const n of due.filter(x => x.at > now - 3 * 36e5)) {
        try {
          await wp.sendNotification(d.subscription, JSON.stringify({ title: n.title, body: n.body, tag: n.tag }), { TTL: 3600, urgency: "high" });
          sent++;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) { gone = true; break; }
          console.error("push", id, e.statusCode, e.body);
        }
      }
      if (gone) { await db.del(key(id)); await db.srem(SET, id); removed++; continue; }
      d.schedule = schedule.filter(x => x.at > now);
      await db.set(key(id), d);
    }
    return res.status(200).json({ ok: true, devices: ids.length, sent, removed });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
}
