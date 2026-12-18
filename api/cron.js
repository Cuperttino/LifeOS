// LifeOS · envía los avisos que ya tocan. Lo llama un cron cada pocos minutos.
// Es seguro llamarlo de más: cada aviso se envía una sola vez.
import { ready, push } from "./_lib.js";

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "No autorizado" });
  try {
    const sql = await ready(), now = Date.now();
    const rows = await sql`select id, subscription, schedule from lifeos_devices where next_at is not null and next_at <= ${now}`;
    if (!rows.length) return res.status(200).json({ ok: true, due: 0, sent: 0 });
    const wp = await push(sql);
    let sent = 0, removed = 0;
    for (const d of rows) {
      const schedule = Array.isArray(d.schedule) ? d.schedule : [];
      let gone = false;
      // Solo se envían los avisos de las últimas 3 horas (los más antiguos se descartan)
      for (const n of schedule.filter(x => x.at <= now && x.at > now - 3 * 36e5)) {
        try {
          await wp.sendNotification(d.subscription, JSON.stringify({ title: n.title, body: n.body, tag: n.tag }), { TTL: 3600, urgency: "high" });
          sent++;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410 || e.statusCode === 403) { gone = true; break; }
          console.error("push", d.id, e.statusCode, e.body);
        }
      }
      if (gone) { await sql`delete from lifeos_devices where id = ${d.id}`; removed++; continue; }
      const rest = schedule.filter(x => x.at > now);
      await sql`update lifeos_devices set schedule = ${JSON.stringify(rest)}::jsonb, next_at = ${rest.length ? rest[0].at : null} where id = ${d.id}`;
    }
    return res.status(200).json({ ok: true, due: rows.length, sent, removed });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
}
