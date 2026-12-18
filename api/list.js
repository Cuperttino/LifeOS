// LifeOS · lista de la compra compartida por código
// GET  ?code=ABC123                          → { name, items:[{id,text,done,u}] }
// POST { action:"create", name }             → { code }
// POST { action:"upsert", code, item }       → { ok }
// POST { action:"delete", code, ids:[...] }  → { ok }
import { db, body } from "./_lib.js";

const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const MAX_ITEMS = 300;
let _ready = null;

async function ready() {
  const sql = db();
  if (!_ready) _ready = (async () => {
    await sql`create table if not exists lifeos_lists (code text primary key, name text not null, created bigint not null, updated bigint not null)`;
    await sql`create table if not exists lifeos_list_items (code text not null, id text not null, text text not null, done boolean not null default false,
      deleted boolean not null default false, u bigint not null, primary key (code, id))`;
  })().catch(e => { _ready = null; throw e; });
  await _ready;
  return sql;
}
const cleanCode = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
const newCode = () => Array.from({ length: 6 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join("");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const sql = await ready();
    if (req.method === "GET") {
      const code = cleanCode(req.query?.code);
      const l = await sql`select name from lifeos_lists where code = ${code}`;
      if (!l.length) return res.status(404).json({ error: "Lista no encontrada" });
      const items = await sql`select id, text, done, u from lifeos_list_items where code = ${code} and not deleted order by u`;
      return res.status(200).json({ name: l[0].name, items: items.map(x => ({ ...x, u: Number(x.u) })) });
    }
    if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "Método no permitido" }); }
    const b = await body(req), now = Date.now();

    if (b.action === "create") {
      const name = String(b.name || "Lista de la compra").trim().slice(0, 40) || "Lista de la compra";
      for (let i = 0; i < 8; i++) {
        const code = newCode();
        const r = await sql`insert into lifeos_lists (code, name, created, updated) values (${code}, ${name}, ${now}, ${now}) on conflict (code) do nothing returning code`;
        if (r.length) return res.status(200).json({ code, name });
      }
      return res.status(500).json({ error: "No se pudo generar un código" });
    }

    const code = cleanCode(b.code);
    const l = await sql`select code from lifeos_lists where code = ${code}`;
    if (!l.length) return res.status(404).json({ error: "Lista no encontrada" });

    if (b.action === "upsert") {
      const it = b.item || {}, id = String(it.id || "").slice(0, 40), text = String(it.text || "").trim().slice(0, 120);
      if (!id || !text) return res.status(400).json({ error: "Elemento no válido" });
      const count = await sql`select count(*)::int as n from lifeos_list_items where code = ${code} and not deleted`;
      if (count[0].n >= MAX_ITEMS) return res.status(400).json({ error: "La lista está llena" });
      await sql`insert into lifeos_list_items (code, id, text, done, deleted, u) values (${code}, ${id}, ${text}, ${!!it.done}, false, ${now})
        on conflict (code, id) do update set text = excluded.text, done = excluded.done, deleted = false, u = excluded.u`;
      await sql`update lifeos_lists set updated = ${now} where code = ${code}`;
      return res.status(200).json({ ok: true });
    }
    if (b.action === "delete") {
      const ids = (Array.isArray(b.ids) ? b.ids : []).map(x => String(x).slice(0, 40)).slice(0, MAX_ITEMS);
      if (ids.length) await sql`update lifeos_list_items set deleted = true, u = ${now} where code = ${code} and id = any(${ids})`;
      await sql`update lifeos_lists set updated = ${now} where code = ${code}`;
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "Acción no válida" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
}
