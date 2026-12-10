// International BoardGames · API (Netlify Functions + Netlify Database)
// Rutas:
//   GET  /api/state                 → todo el estado público
//   POST /api/join | leave | request | review
//   POST /api/admin/login           → comprueba el PIN (variable ADMIN_PIN)
//   POST /api/admin                 → acciones de organizador (cabecera x-admin-pin)
//   GET  /api/bgg/search?q=…        → búsqueda en BoardGameGeek (variable BGG_TOKEN)
//   GET  /api/bgg/thing?id=…        → ficha de un juego en BoardGameGeek
import { getDatabase } from "@netlify/database";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

let DB = null;
function pool() {
  if (!DB) DB = globalThis.__IBG_DB__ || getDatabase();
  return DB.pool;
}
async function q(text, params = []) {
  return (await pool().query(text, params)).rows;
}
async function tx(fn) {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const r = await fn(async (t, p = []) => (await c.query(t, p)).rows);
    await c.query("COMMIT");
    return r;
  } catch (e) {
    try { await c.query("ROLLBACK"); } catch {}
    throw e;
  } finally {
    c.release();
  }
}

// ───────────── utilidades ─────────────
class E extends Error {
  constructor(code, status = 400, extra = {}) { super(code); this.status = status; this.extra = extra; }
}
const env = (k) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? "");
const json = (d, s = 200) => Response.json(d, { status: s, headers: { "cache-control": "no-store" } });
const nrm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const uid = () => "id" + Date.now().toString(36) + randomBytes(4).toString("hex");
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const str = (v, max = 200) => String(v ?? "").trim().slice(0, max);
const int = (v, min, max, def) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const numOrNull = (v, min, max) => { if (v === "" || v == null) return null; const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : null; };
const okId = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^\d{2}:\d{2}$/;
const tm = (v, def) => (TIME.test(String(v ?? "")) ? String(v) : def);
const todayWaw = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
const pts = (v) => (v === "" || v == null ? null : int(v, 0, 999, null));
const rate = (v) => (v == null || v === "" || +v < 1 ? null : int(v, 1, 5, null));

function pinOk(pin) {
  const real = String(env("ADMIN_PIN") || "").trim();
  pin = String(pin || "").trim();
  if (!real || !pin) return false;
  return timingSafeEqual(Buffer.from(sha(real)), Buffer.from(sha(pin)));
}
const isAdmin = (req) => pinOk(req.headers.get("x-admin-pin") || "");

// ───────────── lectura ─────────────
async function state() {
  const [games, places, events, tables, players, requests, reviews, settings] = await Promise.all([
    q("SELECT * FROM games ORDER BY sort, created_at"),
    q("SELECT * FROM places ORDER BY sort, name"),
    q("SELECT * FROM events ORDER BY date"),
    q("SELECT * FROM event_tables ORDER BY n"),
    q("SELECT id, table_id, name, points, rating, guest FROM players ORDER BY created_at"),
    q("SELECT * FROM requests ORDER BY created_at"),
    q("SELECT * FROM reviews ORDER BY created_at"),
    q("SELECT value FROM settings WHERE key = 'portal'"),
  ]);
  const byTable = {};
  players.forEach((p) => (byTable[p.table_id] ||= []).push({
    id: p.id, name: p.name, points: p.points, rating: p.rating, place: null, guest: p.guest,
  }));
  const byEvent = {};
  tables.forEach((t) => (byEvent[t.event_id] ||= []).push({
    id: t.id, n: t.n, gameId: t.game_id, owner: t.owner, min: t.min_p, max: t.max_p, cx: t.cx,
    start: t.start_t, end: t.end_t, rules: t.rules, players: byTable[t.id] || [],
  }));
  const reqByEvent = {};
  requests.forEach((r) => (reqByEvent[r.event_id] ||= []).push({
    id: r.id, gameId: r.game_id, name: r.name, note: r.note, status: r.status, createdAt: Number(r.created_at),
  }));
  return {
    games: games.map((g) => ({
      id: g.id, name: g.name, owner: g.owner, min: g.min_p, max: g.max_p, teams: g.teams, slotsRaw: g.slots_raw,
      cx: g.cx, notes: g.notes, src: g.src, bggId: g.bgg_id, image: g.image, year: g.year,
      createdAt: Number(g.created_at), updatedAt: Number(g.updated_at),
    })),
    places: places.map((p) => ({ id: p.id, name: p.name, address: p.address, city: p.city, map: p.map })),
    events: events.map((e) => ({
      id: e.id, date: e.date, organizer: e.organizer, placeId: e.place_id, start: e.start_t, end: e.end_t,
      src: e.src, theme: e.theme, notes: e.notes, createdAt: Number(e.created_at), updatedAt: Number(e.updated_at),
      tables: byEvent[e.id] || [], requests: reqByEvent[e.id] || [],
    })),
    reviews: reviews.map((r) => ({
      id: r.id, eventId: r.event_id, gameId: r.game_id, author: r.author, stars: r.stars, text: r.body,
      guest: r.guest, createdAt: Number(r.created_at),
    })),
    portal: settings[0] ? settings[0].value : null,
  };
}

// ───────────── acciones públicas ─────────────
async function join(b) {
  const name = str(b.name, 24);
  if (nrm(name).length < 2) throw new E("name");
  return tx(async (x) => {
    const t = (await x(
      "SELECT t.*, e.date FROM event_tables t JOIN events e ON e.id = t.event_id WHERE t.id = $1 AND t.event_id = $2 FOR UPDATE OF t",
      [b.tableId, b.eventId]))[0];
    if (!t) throw new E("notfound", 404);
    if (t.date < todayWaw()) throw new E("past");
    const dup = (await x(
      "SELECT t.n FROM players p JOIN event_tables t ON t.id = p.table_id WHERE p.event_id = $1 AND p.name_key = $2",
      [b.eventId, nrm(name)]))[0];
    if (dup) throw new E("already", 409, { n: dup.n });
    const { c } = (await x("SELECT count(*)::int AS c FROM players WHERE table_id = $1", [t.id]))[0];
    if (c >= t.max_p) throw new E("full", 409);
    const id = uid(), token = randomBytes(18).toString("hex");
    await x(
      "INSERT INTO players (id, table_id, event_id, name, name_key, token_hash, guest, created_at) VALUES ($1,$2,$3,$4,$5,$6,true,$7)",
      [id, t.id, b.eventId, name, nrm(name), sha(token), Date.now()]);
    return { playerId: id, token, n: t.n };
  });
}

async function leave(b, admin) {
  const p = (await q("SELECT p.*, t.n FROM players p JOIN event_tables t ON t.id = p.table_id WHERE p.id = $1", [b.playerId]))[0];
  if (!p) throw new E("notfound", 404);
  if (!admin && (!p.token_hash || p.token_hash !== sha(b.token || ""))) throw new E("forbidden", 403);
  await q("DELETE FROM players WHERE id = $1", [p.id]);
  return { ok: true, n: p.n };
}

async function request(b) {
  const name = str(b.name, 24), note = str(b.note, 300);
  if (nrm(name).length < 2) throw new E("name");
  const e = (await q("SELECT * FROM events WHERE id = $1", [b.eventId]))[0];
  if (!e) throw new E("notfound", 404);
  if (e.date < todayWaw()) throw new E("past");
  const g = (await q("SELECT id FROM games WHERE id = $1", [b.gameId]))[0];
  if (!g) throw new E("notfound", 404);
  const inEvent = await q("SELECT 1 FROM event_tables WHERE event_id = $1 AND game_id = $2", [e.id, g.id]);
  if (inEvent.length) throw new E("inevent", 409);
  const dup = await q("SELECT 1 FROM requests WHERE event_id = $1 AND game_id = $2 AND name_key = $3 AND status = 'pending'", [e.id, g.id, nrm(name)]);
  if (dup.length) throw new E("reqdup", 409);
  const { c } = (await q("SELECT count(*)::int AS c FROM requests WHERE event_id = $1 AND status = 'pending'", [e.id]))[0];
  if (c >= 40) throw new E("limit", 429);
  await q("INSERT INTO requests (id, event_id, game_id, name, name_key, note, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,'pending',$7)",
    [uid(), e.id, g.id, name, nrm(name), note, Date.now()]);
  return { ok: true };
}

async function review(b) {
  const stars = int(b.stars, 0, 5, 0);
  if (stars < 1) throw new E("stars");
  const e = (await q("SELECT id FROM events WHERE id = $1", [b.eventId]))[0];
  const g = (await q("SELECT id FROM games WHERE id = $1", [b.gameId]))[0];
  if (!e || !g) throw new E("notfound", 404);
  const author = str(b.author, 24);
  await q("INSERT INTO reviews (id, event_id, game_id, author, stars, body, guest, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
    [uid(), e.id, g.id, author || "Guest", stars, str(b.text, 500), !author || author === "Guest", Date.now()]);
  return { ok: true };
}

// ───────────── acciones de organizador ─────────────
function cleanEvent(e = {}) {
  if (!DATE.test(String(e.date || ""))) throw new E("date");
  return {
    date: e.date, organizer: str(e.organizer, 24) || "—", placeId: str(e.placeId, 40), start: tm(e.start, "18:00"),
    end: tm(e.end, "23:00"), theme: str(e.theme, 20), notes: str(e.notes, 600), src: e.src === "excel" ? "excel" : "new",
  };
}
function cleanTable(t = {}, ev = {}) {
  let mn = int(t.min, 1, 12, 2), mx = int(t.max, 1, 12, 4);
  if (mn > mx) [mn, mx] = [mx, mn];
  return {
    gameId: okId(t.gameId) ? t.gameId : null, owner: str(t.owner, 30), min: mn, max: mx, cx: numOrNull(t.cx, 0, 5),
    start: tm(t.start, ev.start_t || ev.start || "18:00"), end: tm(t.end, ev.end_t || ev.end || "23:00"), rules: str(t.rules, 30),
  };
}
function cleanGame(g = {}) {
  const name = str(g.name, 80);
  if (name.length < 2) throw new E("name");
  let mn = g.min == null || g.min === "" ? null : int(g.min, 1, 99, null);
  let mx = g.max == null || g.max === "" ? null : int(g.max, 1, 99, null);
  if (mn != null && mx != null && mn > mx) [mn, mx] = [mx, mn];
  const img = str(g.image, 400);
  return {
    name, owner: str(g.owner, 30), min: mn, max: mx, teams: !!g.teams, slotsRaw: str(g.slotsRaw, 40),
    cx: numOrNull(g.cx, 0, 5), notes: str(g.notes, 600), bggId: g.bggId ? int(g.bggId, 1, 1e9, null) : null,
    image: /^https:\/\//.test(img) ? img : "", year: g.year ? int(g.year, -5000, 3000, null) : null,
  };
}
async function insertPlayer(x, eventId, tableId, p, keep) {
  const name = str(p.name, 24);
  if (!nrm(name)) return;
  await x(
    "INSERT INTO players (id, table_id, event_id, name, name_key, points, rating, guest, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,true,$8) ON CONFLICT DO NOTHING",
    [keep && okId(p.id) ? p.id : uid(), tableId, eventId, name, nrm(name), keep ? pts(p.points) : null, keep ? rate(p.rating) : null, Date.now()]);
}
async function insertTable(x, ev, tb, n, keep) {
  const T = cleanTable(tb, ev), id = keep && okId(tb.id) ? tb.id : uid();
  await x(
    "INSERT INTO event_tables (id, event_id, n, game_id, owner, min_p, max_p, cx, start_t, end_t, rules) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
    [id, ev.id, n, T.gameId, T.owner, T.min, T.max, T.cx, T.start, T.end, T.rules]);
  if (Array.isArray(tb.players)) for (const p of tb.players.slice(0, 12)) await insertPlayer(x, ev.id, id, p, keep);
  return id;
}

const ADMIN = {
  async "event.create"(b) {
    const keep = !!b.keepIds, e = cleanEvent(b.event), now = Date.now();
    const id = keep && okId(b.event?.id) ? b.event.id : uid();
    return tx(async (x) => {
      await x(
        "INSERT INTO events (id, date, organizer, place_id, start_t, end_t, src, theme, notes, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)",
        [id, e.date, e.organizer, e.placeId, e.start, e.end, keep ? e.src : "new", e.theme, e.notes, now]);
      const ev = { id, start: e.start, end: e.end };
      const tables = Array.isArray(b.tables) && b.tables.length ? b.tables.slice(0, 30) : [{}, {}, {}, {}];
      for (let i = 0; i < tables.length; i++) await insertTable(x, ev, tables[i], int(tables[i].n, 1, 99, i + 1), keep);
      if (keep && Array.isArray(b.requests)) for (const r of b.requests.slice(0, 40)) {
        if (!okId(r.gameId)) continue;
        await x("INSERT INTO requests (id, event_id, game_id, name, name_key, note, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING",
          [okId(r.id) ? r.id : uid(), id, r.gameId, str(r.name, 24), nrm(r.name), str(r.note, 300),
            ["pending", "approved", "declined"].includes(r.status) ? r.status : "pending", int(r.createdAt, 0, 9e15, now)]);
      }
      return { id };
    });
  },
  async "event.update"(b) {
    const e = cleanEvent(b.event);
    const r = await q(
      "UPDATE events SET date=$2, organizer=$3, place_id=$4, start_t=$5, end_t=$6, theme=$7, notes=$8, updated_at=$9 WHERE id=$1 RETURNING id",
      [b.id, e.date, e.organizer, e.placeId, e.start, e.end, e.theme, e.notes, Date.now()]);
    if (!r.length) throw new E("notfound", 404);
    return { id: b.id };
  },
  async "event.delete"(b) { await q("DELETE FROM events WHERE id = $1", [b.id]); return { ok: true }; },

  async "table.save"(b) {
    const keep = !!b.keepIds, tb = b.table || {};
    const ev = (await q("SELECT * FROM events WHERE id = $1", [b.eventId]))[0];
    if (!ev) throw new E("notfound", 404);
    const exists = okId(tb.id) && (await q("SELECT 1 FROM event_tables WHERE id = $1 AND event_id = $2", [tb.id, ev.id])).length;
    if (exists) {
      const T = cleanTable(tb, ev);
      await q("UPDATE event_tables SET game_id=$2, owner=$3, min_p=$4, max_p=$5, cx=$6, start_t=$7, end_t=$8, rules=$9 WHERE id=$1",
        [tb.id, T.gameId, T.owner, T.min, T.max, T.cx, T.start, T.end, T.rules]);
      return { id: tb.id };
    }
    return tx(async (x) => {
      const { n } = (await x("SELECT coalesce(max(n),0)+1 AS n FROM event_tables WHERE event_id = $1", [ev.id]))[0];
      const id = await insertTable(x, ev, tb, keep ? int(tb.n, 1, 99, n) : n, keep);
      return { id };
    });
  },
  async "table.delete"(b) { await q("DELETE FROM event_tables WHERE id = $1", [b.id]); return { ok: true }; },

  async "player.kick"(b) { await q("DELETE FROM players WHERE id = $1", [b.id]); return { ok: true }; },
  async "player.add"(b) {
    const t = (await q("SELECT id, event_id FROM event_tables WHERE id = $1 AND event_id = $2", [b.tableId, b.eventId]))[0];
    if (!t) throw new E("notfound", 404);
    await tx((x) => insertPlayer(x, t.event_id, t.id, b.player || {}, true));
    return { ok: true };
  },
  async "results.save"(b) {
    const list = Array.isArray(b.players) ? b.players.slice(0, 200) : [];
    await tx(async (x) => {
      for (const p of list) await x("UPDATE players SET points=$3, rating=$4 WHERE id=$1 AND event_id=$2", [p.id, b.eventId, pts(p.points), rate(p.rating)]);
      await x("UPDATE events SET updated_at=$2 WHERE id=$1", [b.eventId, Date.now()]);
    });
    return { ok: true };
  },

  async "request.approve"(b) {
    return tx(async (x) => {
      const r = (await x("SELECT * FROM requests WHERE id = $1 FOR UPDATE", [b.id]))[0];
      if (!r) throw new E("notfound", 404);
      const ev = (await x("SELECT * FROM events WHERE id = $1", [r.event_id]))[0];
      const g = (await x("SELECT * FROM games WHERE id = $1", [r.game_id]))[0];
      if (!ev || !g) throw new E("notfound", 404);
      let tid, n;
      if (!b.target || b.target === "new") {
        n = (await x("SELECT coalesce(max(n),0)+1 AS n FROM event_tables WHERE event_id = $1", [ev.id]))[0].n;
        tid = await insertTable(x, ev, { gameId: g.id, owner: g.owner, min: g.min_p || 2, max: g.max_p || 4, cx: g.cx, rules: g.owner }, n, false);
      } else {
        const t = (await x("SELECT * FROM event_tables WHERE id = $1 AND event_id = $2 FOR UPDATE", [b.target, ev.id]))[0];
        if (!t) throw new E("notfound", 404);
        tid = t.id; n = t.n;
        await x("UPDATE event_tables SET game_id=$2, owner=$3, min_p=$4, max_p=$5, cx=$6, rules=$7 WHERE id=$1",
          [t.id, g.id, g.owner || t.owner, Math.min(g.min_p || t.min_p, 12), Math.min(g.max_p || t.max_p, 12), g.cx, g.owner || t.rules]);
      }
      await insertPlayer(x, ev.id, tid, { name: r.name }, false);
      await x("UPDATE requests SET status = 'approved' WHERE id = $1", [r.id]);
      return { n, game: g.name, name: r.name };
    });
  },
  async "request.status"(b) {
    if (!["pending", "declined"].includes(b.status)) throw new E("bad");
    await q("UPDATE requests SET status = $2 WHERE id = $1", [b.id, b.status]);
    return { ok: true };
  },

  async "game.save"(b) {
    const G = cleanGame(b.game), id = okId(b.game?.id) ? b.game.id : uid(), now = Date.now();
    await q(
      `INSERT INTO games (id, name, owner, min_p, max_p, teams, slots_raw, cx, notes, src, sort, bgg_id, image, year, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'manual',(SELECT coalesce(min(sort),0)-1 FROM games),$10,$11,$12,$13,$13)
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, owner=EXCLUDED.owner, min_p=EXCLUDED.min_p, max_p=EXCLUDED.max_p,
         teams=EXCLUDED.teams, slots_raw=EXCLUDED.slots_raw, cx=EXCLUDED.cx, notes=EXCLUDED.notes, bgg_id=EXCLUDED.bgg_id,
         image=EXCLUDED.image, year=EXCLUDED.year, updated_at=EXCLUDED.updated_at`,
      [id, G.name, G.owner, G.min, G.max, G.teams, G.slotsRaw, G.cx, G.notes, G.bggId, G.image, G.year, now]);
    return { id };
  },
  async "game.restore"(b) {
    const list = Array.isArray(b.games) ? b.games.slice(0, 500) : [];
    await tx(async (x) => {
      for (const g of list) {
        if (!okId(g.id)) continue;
        const G = cleanGame(g);
        await x(
          `INSERT INTO games (id, name, owner, min_p, max_p, teams, slots_raw, cx, notes, src, sort, bgg_id, image, year, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) ON CONFLICT (id) DO NOTHING`,
          [g.id, G.name, G.owner, G.min, G.max, G.teams, G.slotsRaw, G.cx, G.notes, g.src === "excel" ? "excel" : "manual",
            int(g.sort, -1e6, 1e6, 0), G.bggId, G.image, G.year, int(g.createdAt, 0, 9e15, Date.now()), Date.now()]);
      }
    });
    return { ok: true };
  },
  async "game.delete"(b) {
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter(okId);
    await q("DELETE FROM games WHERE id = ANY($1::text[])", [ids]);
    return { ok: true };
  },
  async "game.reorder"(b) {
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter(okId);
    await q("UPDATE games g SET sort = v.i FROM unnest($1::text[]) WITH ORDINALITY AS v(id, i) WHERE g.id = v.id", [ids]);
    return { ok: true };
  },
  async "game.owner"(b) {
    const items = Array.isArray(b.items) ? b.items.slice(0, 500) : [];
    await tx(async (x) => { for (const it of items) await x("UPDATE games SET owner=$2, updated_at=$3 WHERE id=$1", [it.id, str(it.owner, 30), Date.now()]); });
    return { ok: true };
  },

  async "place.save"(b) {
    const p = b.place || {}, name = str(p.name, 60);
    if (name.length < 2) throw new E("name");
    const map = str(p.map, 400);
    const id = okId(p.id) ? p.id : uid();
    await q(
      `INSERT INTO places (id, name, address, city, map, sort) VALUES ($1,$2,$3,$4,$5,(SELECT coalesce(max(sort),0)+1 FROM places))
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, address=EXCLUDED.address, city=EXCLUDED.city, map=EXCLUDED.map`,
      [id, name, str(p.address, 120), str(p.city, 60), /^https:\/\//.test(map) ? map : ""]);
    return { id };
  },
  async "place.delete"(b) { await q("DELETE FROM places WHERE id = $1", [b.id]); return { ok: true }; },

  async "portal.save"(b) {
    const raw = JSON.stringify(b.portal || {});
    if (raw.length > 30000) throw new E("toolarge", 413);
    await q("INSERT INTO settings (key, value) VALUES ('portal', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [raw]);
    return { ok: true };
  },
};

// ───────────── BoardGameGeek (XML API2) ─────────────
const BGG = "https://boardgamegeek.com/xmlapi2/";
const xmlDecode = (s) => String(s ?? "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attr = (tag, name) => { const m = tag.match(new RegExp("\\b" + name + '="([^"]*)"')); return m ? xmlDecode(m[1]) : null; };

async function bggFetch(path) {
  const token = env("BGG_TOKEN");
  if (!token) throw new E("bggtoken", 503);
  const r = await fetch(BGG + path, { headers: { Authorization: "Bearer " + token, Accept: "application/xml" } });
  if (r.status === 401 || r.status === 403) throw new E("bggtoken", 503);
  if (r.status === 429) throw new E("bggbusy", 429);
  if (!r.ok) throw new E("bgg", 502);
  return r.text();
}
async function bggSearch(qs) {
  const query = str(qs, 80);
  if (query.length < 2) return { items: [] };
  const xml = await bggFetch("search?type=boardgame,boardgameexpansion&query=" + encodeURIComponent(query));
  const items = [];
  for (const m of xml.matchAll(/<item\b([^>]*)>([\s\S]*?)<\/item>/g)) {
    const name = m[2].match(/<name\b[^>]*>/), year = m[2].match(/<yearpublished\b[^>]*>/);
    items.push({ id: +attr(m[1], "id"), type: attr(m[1], "type"), name: name ? attr(name[0], "value") : "", year: year ? +attr(year[0], "value") : null });
  }
  const k = nrm(query);
  const seen = new Set();
  const uniqItems = items.filter((i) => i.id && !seen.has(i.id) && seen.add(i.id));
  uniqItems.sort((a, b) => (nrm(b.name) === k) - (nrm(a.name) === k) || (a.type === "boardgame" ? -1 : 1) - (b.type === "boardgame" ? -1 : 1) || (b.year || 0) - (a.year || 0));
  return { items: uniqItems.slice(0, 15) };
}
async function bggThing(id) {
  const n = int(id, 1, 1e9, 0);
  if (!n) throw new E("bad");
  const xml = await bggFetch("thing?stats=1&id=" + n);
  const item = xml.match(/<item\b[^>]*>([\s\S]*?)<\/item>/);
  if (!item) throw new E("notfound", 404);
  const body = item[1];
  const one = (tag) => { const m = body.match(new RegExp("<" + tag + "\\b[^>]*>")); return m ? attr(m[0], "value") : null; };
  const txt = (tag) => { const m = body.match(new RegExp("<" + tag + ">([\\s\\S]*?)</" + tag + ">")); return m ? xmlDecode(m[1]).trim() : ""; };
  const primary = body.match(/<name\b[^>]*type="primary"[^>]*>/);
  const weight = one("averageweight");
  return {
    id: n, name: primary ? attr(primary[0], "value") : "", year: +one("yearpublished") || null,
    min: +one("minplayers") || null, max: +one("maxplayers") || null, playtime: +one("playingtime") || null,
    weight: weight && +weight > 0 ? Math.round(+weight * 100) / 100 : null,
    thumbnail: txt("thumbnail"), image: txt("image"), url: "https://boardgamegeek.com/boardgame/" + n,
  };
}

// ───────────── router ─────────────
export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  try {
    if (req.method === "GET") {
      if (path === "state") return json(await state());
      if (path === "bgg/search") return json(await bggSearch(url.searchParams.get("q")));
      if (path === "bgg/thing") return json(await bggThing(url.searchParams.get("id")));
      return json({ error: "notfound" }, 404);
    }
    if (req.method !== "POST") return json({ error: "method" }, 405);
    let b;
    try { b = await req.json(); } catch { return json({ error: "json" }, 400); }
    if (!b || typeof b !== "object") return json({ error: "json" }, 400);
    switch (path) {
      case "join": return json(await join(b));
      case "leave": return json(await leave(b, isAdmin(req)));
      case "request": return json(await request(b));
      case "review": return json(await review(b));
      case "admin/login":
        if (!String(env("ADMIN_PIN") || "").trim()) return json({ error: "nopin" }, 503);
        return pinOk(String(b.pin || "")) ? json({ ok: true }) : json({ error: "badpin" }, 401);
      case "admin": {
        if (!isAdmin(req)) return json({ error: "forbidden" }, 401);
        const fn = ADMIN[b.action];
        if (!fn) return json({ error: "action" }, 400);
        return json(await fn(b));
      }
    }
    return json({ error: "notfound" }, 404);
  } catch (e) {
    if (e instanceof E) return json({ error: e.message, ...e.extra }, e.status);
    if (e && e.code === "23505") return json({ error: "already" }, 409);
    console.error(e);
    return json({ error: "server" }, 500);
  }
};

export const config = { path: "/api/*" };
