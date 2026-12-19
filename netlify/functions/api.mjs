// International BoardGames · API (Netlify Functions + Netlify Database)
// Rutas:
//   GET  /api/state                 → todo el estado público
//   POST /api/join | leave | request | review | bring | propose | unlock
//   POST /api/poll/start | poll/vote | poll/close
//   POST /api/admin                 → acciones de organizador (cabecera x-admin-pin)
//   GET  /api/bgg/search?q=…        → búsqueda en BoardGameGeek (variable BGG_TOKEN)
//   GET  /api/bgg/thing?id=…        → ficha de un juego en BoardGameGeek
//   POST /api/me/nick | me/result | me/settings | me/stats-delete | me/delete | me/game-save | me/game-delete
//                                   → cuenta del usuario (Netlify Identity, cookie nf_jwt)
import { getDatabase } from "@netlify/database";
import { getUser, admin as identityAdmin } from "@netlify/identity";
import { getStore } from "@netlify/blobs";
import { canEditGames, gameIdsOf } from "../lib/table-access.mjs";
import { resultService, suggestion } from "../lib/results.mjs";
import { styles, faces, cleanText } from "../../public/mesa/opciones.js";
import { createHash, randomBytes, timingSafeEqual, scryptSync } from "node:crypto";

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

// ───────────── imágenes (Netlify Blobs) ─────────────
const AVATARS = ["cat-dice", "cthulhu", "dice-happy", "dragon", "ghost", "knight", "meeple-cool", "meeple-party", "owl-sleepy", "pawn-king", "pirate", "robot", "wizard"];
const imgStore = () => globalThis.__IBG_BLOBS__ || getStore("images");
const isImgUrl = (u) => /^\/api\/img\/[a-z]+\/[A-Za-z0-9_.-]+$/.test(String(u || ""));
function sniff(buf) {
  const b = new Uint8Array(buf.slice(0, 12));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ["image/jpeg", "jpg"];
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ["image/png", "png"];
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return ["image/webp", "webp"];
  return null;
}
async function dropImg(url) { if (isImgUrl(url)) { try { await imgStore().delete(url.slice("/api/img/".length)); } catch {} } }
async function serveImg(key) {
  if (!/^[a-z]+\/[A-Za-z0-9_.-]+$/.test(key)) return new Response("not found", { status: 404 });
  const r = await imgStore().getWithMetadata(key, { type: "arrayBuffer" });
  if (!r || !r.data) return new Response("not found", { status: 404 });
  return new Response(r.data, { headers: { "content-type": (r.metadata && r.metadata.type) || "image/jpeg", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
// Sube una portada (admin o dueño del juego) o un avatar (usuario con cuenta). El cliente ya la redimensiona.
async function upload(req, url, user, prof, admin) {
  const kind = url.searchParams.get("kind"), id = url.searchParams.get("id");
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > 1.5 * 1024 * 1024) throw new E("imgsize", 413);
  const t = sniff(buf);
  if (!t) throw new E("imgtype", 415);
  if (kind === "cover") {
    if (!okId(id)) throw new E("bad");
    const g = (await q("SELECT id, owner, owner_user_id, cover, image FROM games WHERE id = $1", [id]))[0];
    if (!g) throw new E("notfound", 404);
    if (!admin && !ownsGame(g, user, prof)) throw new E("forbidden", 403);
    const key = "covers/" + id + "-" + Date.now().toString(36) + "." + t[1];
    await imgStore().set(key, buf, { metadata: { type: t[0] } });
    const u = "/api/img/" + key;
    await q("UPDATE games SET cover = $2, image = $2, updated_at = $3 WHERE id = $1", [id, u, Date.now()]);
    await dropImg(g.cover); if (g.image !== g.cover) await dropImg(g.image);
    return { url: u };
  }
  if (kind === "avatar") {
    needProfile(prof);
    const key = "avatars/" + user.id.replace(/[^A-Za-z0-9_-]/g, "") + "-" + Date.now().toString(36) + "." + t[1];
    await imgStore().set(key, buf, { metadata: { type: t[0] } });
    const u = "/api/img/" + key;
    await q("UPDATE users SET avatar = $2, updated_at = $3 WHERE id = $1", [user.id, u, Date.now()]);
    await dropImg(prof.avatar);
    return { url: u };
  }
  throw new E("bad");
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
const okUserId = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(v);
const okId = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^\d{2}:\d{2}$/;
const tm = (v, def) => (TIME.test(String(v ?? "")) ? String(v) : def);
const todayWaw = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
const pts = (v) => (v === "" || v == null ? null : int(v, 0, 999, null));
const rate = (v) => (v == null || v === "" || +v < 1 ? null : int(v, 1, 5, null));
function eventEnded(date,end){
  const today=todayWaw();
  if(date!==today)return date<today;
  const time=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Warsaw",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());
  return time>=(end||"23:59");
}
const results=resultService({q,tx,E,uid,okId,sha,str,eventEnded});

// Roles en la cuenta (users.role): "main" lo puede todo; "event" gestiona eventos, catálogo y campañas.
// Main Admin solo se asigna en Netlify Identity (app_metadata.roles: «Main Admin»), que solo puede tocar el
// equipo de Netlify. Event Admin puede venir de Identity o del portal (users.role = 'event', lo pone un Main Admin).
function idRole(user) {
  const rs = (Array.isArray(user?.roles) ? user.roles : []).map((r) => String(r).toLowerCase().replace(/[\s_-]+/g, ""));
  return rs.some((r) => r === "mainadmin" || r === "main" || r === "admin") ? "main" : rs.some((r) => r === "eventadmin" || r === "event") ? "event" : "";
}
const roleOf = (prof, user) => {
  if (!prof || prof.status === "banned") return "";
  const b = idRole(user);
  return b === "main" ? "main" : prof.role === "event" || b === "event" ? "event" : "";
};
// Cuentas con Main Admin en Identity (para marcarlas en la lista y protegerlas de bloqueos).
async function identityMains(ids) {
  if (typeof globalThis.__IBG_TEST_IDMAINS__ === "function") return globalThis.__IBG_TEST_IDMAINS__(ids);
  const out = new Set();
  try {
    for (let page = 1; page <= 20; page++) {
      const l = await identityAdmin.listUsers({ page, perPage: 100 });
      l.forEach((u) => { if (idRole(u) === "main") out.add(u.id); });
      if (l.length < 100) break;
    }
  } catch (e) { console.error("identity list", e); }
  return out;
}
// Solo Main Admin: configuración del portal, locales y gestión de usuarios y roles.
const MAIN_ONLY = new Set(["portal.save", "place.save", "place.delete", "users.list", "users.release", "users.role", "users.status", "users.resetpw"]);
// Acciones que crean contenido nuevo: no las puede usar una cuenta bloqueada.
const CREATES = new Set(["propose", "me/camp", "me/game-save"]);
// Contraseña temporal legible (sin 0/O ni 1/l).
const tempPass = () => { const A = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = randomBytes(12);
  let o = ""; for (let i = 0; i < 12; i++) o += A[b[i] % A.length]; return o.slice(0, 4) + "-" + o.slice(4, 8) + "-" + o.slice(8); };

// Usuario de Netlify Identity (cookie nf_jwt). Solo se consulta si hay cookie de sesión.
async function currentUser(req) {
  if (typeof globalThis.__IBG_TEST_USER__ === "function") return globalThis.__IBG_TEST_USER__(req);
  if (!/(^|;\s*)nf_jwt=/.test(req.headers.get("cookie") || "")) return null;
  try { return await getUser(); } catch { return null; }
}
// Protección CSRF: las peticiones con sesión deben venir de nuestro propio origen.
function originOk(req) {
  const o = req.headers.get("origin");
  if (!o) return !/(^|;\s*)nf_jwt=/.test(req.headers.get("cookie") || "");
  try { return new URL(o).origin === new URL(req.url).origin; } catch { return false; }
}
async function profile(user) {
  if (!user) return null;
  return (await q("SELECT * FROM users WHERE id = $1", [user.id]))[0] || null;
}
async function nickReserved(key, userId) {
  const r = await q("SELECT id FROM users WHERE nick_key = $1", [key]);
  return r.length > 0 && r[0].id !== userId;
}
function needProfile(prof) { if (!prof) throw new E("needlogin", 401); return prof; }

// ───────────── noches con contraseña ─────────────
// La contraseña se guarda con scrypt (sal = id del evento). Quien la valida recibe un token derivado del hash
// (cambia si cambia la contraseña) y lo manda en la cabecera x-ev-keys: "id.token,id.token".
const passHash = (id, pass) => scryptSync(String(pass), "ibg:" + id, 32).toString("hex");
const evTok = (e) => sha(e.id + ":" + e.pass_hash).slice(0, 32);
function evKeys(req) {
  const out = {};
  String(req.headers.get("x-ev-keys") || "").split(",").slice(0, 50).forEach((kv) => {
    const i = kv.lastIndexOf(".");
    if (i > 0) out[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
  });
  return out;
}
function evOpen(e, ctx) {
  if (!e.pass_hash || ctx.admin) return true;
  if (ctx.user && (e.host_user_id === ctx.user.id || e.proposer_user_id === ctx.user.id || ctx.mineEv.has(e.id))) return true;
  return ctx.keys[e.id] === evTok(e);
}
async function evGuard(req, user, eventId, staff) {
  const e = (await q("SELECT id, pass_hash, host_user_id, proposer_user_id FROM events WHERE id = $1", [eventId]))[0];
  if (!e || !e.pass_hash) return;
  const mine = user ? (await q("SELECT 1 FROM players WHERE event_id = $1 AND user_id = $2", [e.id, user.id])).length > 0 : false;
  if (!evOpen(e, { admin: !!staff, user, keys: evKeys(req), mineEv: new Set(mine ? [e.id] : []) })) throw new E("locked", 403);
}
async function unlock(b) {
  const e = (await q("SELECT id, pass_hash FROM events WHERE id = $1 AND status = 'approved'", [b.eventId]))[0];
  if (!e) throw new E("notfound", 404);
  if (!e.pass_hash) return { token: "" };
  const a = Buffer.from(passHash(e.id, String(b.password || "").slice(0, 100)), "hex"), c = Buffer.from(e.pass_hash, "hex");
  if (a.length !== c.length || !timingSafeEqual(a, c)) throw new E("badpass", 403);
  return { token: evTok(e) };
}
async function setPass(id, b) {
  if (b.clearPass) await q("UPDATE events SET pass_hash = NULL WHERE id = $1", [id]);
  else if (typeof b.password === "string" && b.password.trim()) await q("UPDATE events SET pass_hash = $2 WHERE id = $1", [id, passHash(id, b.password.trim().slice(0, 100))]);
}

// Un juego es tuyo si está vinculado a tu cuenta o, si no tiene cuenta vinculada,
// su propietario coincide con tu apodo (los apodos están reservados por cuenta).
function ownsGame(g, user, prof) {
  if (!g || !user) return false;
  if (g.owner_user_id) return g.owner_user_id === user.id;
  return !!(prof && prof.nick && nrm(g.owner || "") === nrm(prof.nick));
}

// ───────────── lectura ─────────────
async function state(req, user, prof, adminMode) {
  const [games, places, events, tables, players, requests, reviews, settings, users, exps, rounds] = await Promise.all([
    q("SELECT * FROM games ORDER BY sort, created_at"),
    q("SELECT * FROM places ORDER BY sort, name"),
    q("SELECT * FROM events ORDER BY date"),
    q("SELECT * FROM event_tables ORDER BY n"),
    q("SELECT id, table_id, event_id, name, points, rating, pos, game_stars, guest, user_id, anon, rating_note, note_status, private_feedback FROM players ORDER BY created_at"),
    q("SELECT * FROM requests ORDER BY created_at"),
    q("SELECT * FROM reviews ORDER BY created_at"),
    q("SELECT value FROM settings WHERE key = 'portal'"),
    q("SELECT id, nick, in_ranking, created_at, avatar, meeple FROM users"),
    q("SELECT * FROM game_expansions ORDER BY sort, name"),
    results.list(),
  ]);
  const camps = await campState(user, adminMode, users);
  const nr = await q("SELECT event_id, player_id, stars, comment FROM event_ratings");
  const myPl = new Set(players.filter((p) => user && p.user_id === user.id).map((p) => p.id)), NR = {};
  nr.forEach((r) => (NR[r.event_id] ||= []).push({ ...r, user_id: myPl.has(r.player_id) ? "me" : "x" }));
  const expBy = {};
  exps.forEach((x) => (expBy[x.game_id] ||= []).push({
    id: x.id, name: x.name, year: x.year, bggId: x.bgg_id, image: x.image, description: x.description, descI18n: x.desc_i18n || {}, owned: x.owned,
  }));
  const U = {}; users.forEach((u) => (U[u.id] = u));
  // Avatar por apodo de cuenta registrada, para el propietario y quien explica reglas en cada mesa.
  const AV = {}; users.forEach((u) => { if (u.avatar) AV[nrm(u.nick)] = u.avatar; });
  const today = todayWaw(), evDate = {}; events.forEach((e) => (evDate[e.id] = e.date));
  const ctx = { admin: adminMode, user, keys: evKeys(req), mineEv: new Set(players.filter((p) => user && p.user_id === user.id).map((p) => p.event_id)) };
  const shut = new Set(events.filter((e) => !evOpen(e, ctx)).map((e) => e.id));
  // Aplicar la privacidad después de leer los votos. Ninguna vista pública,
  // incluido el panel de administración, recibe las asociaciones ocultas.
  const protectedScopes=new Map(), protectedGames=new Set();
  for(const row of await q("SELECT a.*,t.event_id FROM anonymous_ratings a JOIN event_tables t ON t.id=a.table_id")){
    if(!protectedScopes.has(row.table_id))protectedScopes.set(row.table_id,new Set());
    protectedScopes.get(row.table_id).add(row.game_id);
    if(row.game_id)protectedGames.add(row.event_id+'/'+row.game_id);
  }
  const byTable = {}, tableVotes=new Map();
  players.forEach((p) => {
    const mine = !!(user && p.user_id === user.id);
    const optedIn = p.user_id ? !!(U[p.user_id] && U[p.user_id].in_ranking) : !p.anon;
    // Resultados pasados de usuarios con estadísticas privadas: ocultos salvo para ellos y el admin.
    const hidden = !!p.user_id && !optedIn && !mine && !adminMode && evDate[p.event_id] < today;
    const secret=protectedScopes.get(p.table_id)?.has('') || (p.private_feedback && !mine && !adminMode);
    if(p.rating){
      if(!tableVotes.has(p.table_id))tableVotes.set(p.table_id,[]);
      tableVotes.get(p.table_id).push(secret||hidden||p.anon?{stars:p.rating}:{stars:p.rating,name:p.name});
    }
    (byTable[p.table_id] ||= []).push({
      id: p.id, name: p.anon || hidden ? "" : p.name, rating: secret?null:p.rating,
      guest: p.guest, member: !!p.user_id, mine, anon: p.anon, private: hidden, inRank: optedIn && !p.anon,
      avatar: p.user_id && !hidden && U[p.user_id] ? U[p.user_id].avatar || "" : "",
      meeple: !hidden && !p.anon ? U[p.user_id]?.meeple || null : null,
      // Texto de la valoración: público solo si está aprobado; su autor y el staff lo ven con su estado.
      // Con estadísticas privadas el texto aprobado se ve igual, pero sin nombre («Jugador privado»).
      note: !secret && p.rating_note && (p.note_status === "approved" || mine || adminMode) ? p.rating_note : "",
      noteStatus: !secret && p.rating_note && (mine || adminMode) ? p.note_status : "",
    });
  });
  // El catálogo agrupa reseñas por juego. Aquí cada plaza cuenta una vez y
  // solo en su mesa, aunque se hayan jugado varias partidas del mismo título.
  const seatReviews=new Map();
  for(const r of reviews){
    if(!r.player_id)continue;
    if(!seatReviews.has(r.player_id))seatReviews.set(r.player_id,new Map());
    seatReviews.get(r.player_id).set(r.game_id,r);
  }
  function gameRatings(t){
    const plays=rounds.get(t.id)||[], seats=byTable[t.id]||[];
    const ids=new Set([...gameIdsOf(t),...plays.map(r=>r.gameId)]);
    return Object.fromEntries([...ids].map(id=>{
      const rows=plays.filter(r=>r.gameId===id);
      const played=new Set(rows.flatMap(r=>r.entries.map(v=>v.playerId)));
      const voters=!rows.length||rows.some(r=>r.provisional)?seats:seats.filter(p=>played.has(p.id));
      const secret=protectedGames.has(t.event_id+'/'+id);
      const votes=[];
      for(const p of voters){
        const r=seatReviews.get(p.id)?.get(id);
        if(r?.event_id!==t.event_id)continue;
        votes.push(secret||r.private_feedback||p.anon||p.private?{stars:r.stars}:{stars:r.stars,name:r.author});
      }
      return [id,{total:voters.length,votes:votes.sort((a,b)=>b.stars-a.stars)}];
    }));
  }
  const byEvent = {};
  const polls = await latestPolls(user);
  tables.forEach((t) => (byEvent[t.event_id] ||= []).push({
    id: t.id, n: t.n, gameId: t.game_id, owner: t.owner, min: t.min_p, max: t.max_p, cx: t.cx,
    gameIds: gameIdsOf(t), assigned: !!t.owner_user_id,
    expByGame: Object.fromEntries(gameIdsOf(t).map(id=>[id, selectedExpansionIds(t,id,expBy[id]||[])])),
    canEditGames: canEditGames(t, user, prof, adminMode),
    poll: polls.get(t.id) || null,
    rounds:rounds.get(t.id)||[],
    gameRatings:gameRatings(t),
    privateRatings:[...(protectedScopes.get(t.id)||[])],
    tableVotes:(tableVotes.get(t.id)||[]).sort((a,b)=>b.stars-a.stars),
    start: t.start_t, end: t.end_t, rules: t.rules, ownerAv: AV[nrm(t.owner)] || "", rulesAv: AV[nrm(t.rules)] || "", expIds: Array.isArray(t.exp_ids) ? t.exp_ids : null, players: byTable[t.id] || [],
  }));
  const reqByEvent = {};
  requests.forEach((r) => (reqByEvent[r.event_id] ||= []).push({
    id: r.id, gameId: r.game_id, name: r.name, note: r.note, status: r.status, createdAt: Number(r.created_at), expIds: Array.isArray(r.exp_ids) ? r.exp_ids : null,
  }));
  return {
    games: games.filter((g) => g.status !== "pending" || adminMode || (user && g.owner_user_id === user.id)).map((g) => ({
      id: g.id, name: g.name, owner: g.owner, min: g.min_p, max: g.max_p, teams: g.teams, slotsRaw: g.slots_raw,
      scoring:g.scoring, lowScore:g.low_score,
      cx: g.cx, notes: g.notes, src: g.src, bggId: g.bgg_id, image: g.image, year: g.year,
      member: !!g.owner_user_id, mine: ownsGame(g, user, prof), status: g.status,
      cover: g.cover, description: g.description, descI18n: g.desc_i18n || {}, lang: g.lang || "", playMin: g.play_min, playMax: g.play_max, rating: g.rating,
      ratingVotes: g.rating_votes, poll: g.poll, bggName: g.bgg_name, kind: g.kind || "board", exps: expBy[g.id] || [],
      createdAt: Number(g.created_at), updatedAt: Number(g.updated_at),
    })),
    places: places.map((p) => ({ id: p.id, name: p.name, address: p.address, city: p.city, map: p.map, picture: p.picture, kind: p.picture_kind })),
    events: events.filter((e) => e.status !== "pending" || adminMode || (user && e.proposer_user_id === user.id)).map((e) => shut.has(e.id) ? {
      id: e.id, title: e.title, locked: true, past: e.date < today, status: e.status, date: e.date < today ? "0001-01-01" : "9999-12-31",
      organizer: "", placeId: null, start: "", end: "", src: "", theme: "", notes: "", maxTables: 0, tables: [], requests: [],
    } : ({
      id: e.id, date: e.date, organizer: e.organizer, placeId: e.place_id, start: e.start_t, end: e.end_t,
      src: e.src, theme: e.theme, notes: e.notes, maxTables: e.max_tables, status: e.status, title: e.title, hasPass: !!e.pass_hash, proposer: e.status === "pending" ? e.proposer : "",
      proposalNote: adminMode ? e.proposal_note : "", ownEv: !!(user && (e.creator_user_id === user.id || e.host_user_id === user.id)), myProposal: !!(user && e.proposer_user_id === user.id), createdAt: Number(e.created_at), updatedAt: Number(e.updated_at),
      tables: byEvent[e.id] || [], requests: reqByEvent[e.id] || [], nightRates: adminMode || ctx.mineEv.has(e.id) || (user && e.host_user_id === user.id) ? campRates({ n: NR[e.id] || [] }, "me").n || { n: 0, avg: null, comments: [], mine: null } : null,
    })),
    reviews: reviews.filter((r) => !shut.has(r.event_id)).map((r) => r.private_feedback || protectedGames.has(r.event_id+'/'+r.game_id)
      ? {eventId:r.event_id,gameId:r.game_id,anonymous:true,author:"",text:"",stars:r.stars,createdAt:0}
      : ({
      id: r.id, eventId: r.event_id, gameId: r.game_id, author: r.author, stars: r.stars, text: r.body,
      guest: r.guest, mine: !!(user && r.user_id === user.id), createdAt: Number(r.created_at),
      avatar: r.user_id && U[r.user_id] && U[r.user_id].in_ranking ? U[r.user_id].avatar || "" : "",
    })).sort((a,b)=>a.createdAt-b.createdAt||b.stars-a.stars),
    portal: settings[0] ? settings[0].value : null,
    me: user ? (prof
      ? { id: user.id, email: user.email || "", nick: prof.nick, meeple: prof.meeple || null, inRanking: prof.in_ranking, createdAt: Number(prof.created_at), avatar: prof.avatar || "", role: roleOf(prof, user), status: prof.status || "", mustChangePw: !!prof.must_change_pw }
      : { id: user.id, email: user.email || "", needsNick: true, suggested: str(user.userMetadata?.nick || user.name || "", 24) })
      : null,
    campaigns: camps,
    admin: adminMode,
    members: adminMode ? users.map((u) => u.nick).sort() : undefined,
    memberAv: adminMode ? Object.fromEntries(users.map((u) => [u.nick, u.avatar || ""])) : undefined,
  };
}

// ───────────── acciones públicas ─────────────
async function join(b, user, prof) {
  if (user && !prof) throw new E("neednick", 409);
  const name = prof ? prof.nick : str(b.name, 30);
  if (nrm(name).length < 2) throw new E("name");
  if (!prof && (await nickReserved(nrm(name), null))) throw new E("nickreserved", 409);
  return tx(async (x) => {
    const t = (await x(
      "SELECT t.*, e.date,e.end_t AS event_end FROM event_tables t JOIN events e ON e.id = t.event_id WHERE t.id = $1 AND t.event_id = $2 AND e.status = 'approved' FOR UPDATE OF t",
      [b.tableId, b.eventId]))[0];
    if (!t) throw new E("notfound", 404);
    if (eventEnded(t.date,t.event_end)) throw new E("past");
    const dup = (await x(
      "SELECT t.n FROM players p JOIN event_tables t ON t.id = p.table_id WHERE p.event_id = $1 AND p.name_key = $2",
      [b.eventId, nrm(name)]))[0];
    if (dup) throw new E("already", 409, { n: dup.n });
    const { c } = (await x("SELECT count(*)::int AS c FROM players WHERE table_id = $1", [t.id]))[0];
    if (c >= t.max_p) throw new E("full", 409);
    const id = uid(), token = randomBytes(18).toString("hex");
    await x(
      "INSERT INTO players (id, table_id, event_id, name, name_key, token_hash, guest, user_id, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [id, t.id, b.eventId, name, nrm(name), sha(token), !prof, prof ? prof.id : null, Date.now()]);
    return { playerId: id, token, n: t.n };
  });
}

async function leave(b, admin, user) {
  const p = (await q("SELECT p.*, t.n FROM players p JOIN event_tables t ON t.id = p.table_id WHERE p.id = $1", [b.playerId]))[0];
  if (!p) throw new E("notfound", 404);
  const owner = user && p.user_id === user.id;
  if (!admin && !owner && (!p.token_hash || p.token_hash !== sha(b.token || ""))) throw new E("forbidden", 403);
  await q("DELETE FROM players WHERE id = $1", [p.id]);
  return { ok: true, n: p.n };
}

// Juegos del host: los vinculados a su cuenta o, si no tiene, los que llevan su nombre como propietario.
// Si el host no tiene ninguno, se ofrece todo el catálogo.
// Valorar una noche ya pasada: quien jugó, con su cuenta o con el token de invitado de su plaza.
async function rateNight(b, user) {
  const p = (await q("SELECT p.*, e.date AS ev_date, e.end_t AS ev_end FROM players p JOIN events e ON e.id = p.event_id WHERE p.id = $1 AND e.status='approved'", [b.playerId]))[0];
  if (!p || p.event_id !== b.eventId) throw new E("notfound", 404);
  if (p.user_id ? p.user_id!==user?.id : !p.token_hash || p.token_hash!==sha(b.token||"")) throw new E("forbidden",403);
  if (!eventEnded(p.ev_date,p.ev_end)) throw new E("notyet",409);
  if (b.remove) { await q("DELETE FROM event_ratings WHERE event_id = $1 AND player_id = $2", [p.event_id, p.id]); return { ok: true }; }
  const stars = int(b.stars, 1, 5, null);
  if (!stars) throw new E("stars");
  await q(`INSERT INTO event_ratings (event_id, player_id, stars, comment, created_at) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (event_id, player_id) DO UPDATE SET stars = EXCLUDED.stars, comment = EXCLUDED.comment`,
    [p.event_id, p.id, stars, str(b.comment, 500), Date.now()]);
  return { ok: true };
}
async function hostGameIds(ev) {
  const rows = await q("SELECT id FROM games WHERE status = 'approved' AND (($1::text IS NOT NULL AND owner_user_id = $1) OR lower(trim(owner)) = $2)", [ev.host_user_id || null, nrm(ev.organizer)]);
  if (rows.length) return new Set(rows.map((r) => r.id));
  return new Set((await q("SELECT id FROM games WHERE status = 'approved'")).map((r) => r.id));
}
async function request(b, user, prof) {
  if (user && !prof) throw new E("neednick", 409);
  const name = prof ? prof.nick : str(b.name, 30), note = str(b.note, 300);
  if (nrm(name).length < 2) throw new E("name");
  if (!prof && (await nickReserved(nrm(name), null))) throw new E("nickreserved", 409);
  const e = (await q("SELECT * FROM events WHERE id = $1 AND status = 'approved'", [b.eventId]))[0];
  if (!e) throw new E("notfound", 404);
  if (e.date < todayWaw()) throw new E("past");
  const g = (await q("SELECT id FROM games WHERE id = $1", [b.gameId]))[0];
  if (!g) throw new E("notfound", 404);
  if (!(await hostGameIds(e)).has(g.id)) throw new E("nothost", 409);
  const inEvent = await q("SELECT 1 FROM event_tables WHERE event_id = $1 AND (game_id = $2 OR $2 = ANY(extra_game_ids))", [e.id, g.id]);
  if (inEvent.length) throw new E("inevent", 409);
  const dup = await q("SELECT 1 FROM requests WHERE event_id = $1 AND game_id = $2 AND name_key = $3 AND status = 'pending'", [e.id, g.id, nrm(name)]);
  if (dup.length) throw new E("reqdup", 409);
  const { c } = (await q("SELECT count(*)::int AS c FROM requests WHERE event_id = $1 AND status = 'pending'", [e.id]))[0];
  if (c >= 40) throw new E("limit", 429);
  await q("INSERT INTO requests (id, event_id, game_id, name, name_key, note, status, user_id, created_at, exp_ids) VALUES ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9::jsonb)",
    [uid(), e.id, g.id, name, nrm(name), note, prof ? prof.id : null, Date.now(), await expFor(q, g.id, b.expIds)]);
  return { ok: true };
}

// Propuesta de noche (invitado o usuario): queda pendiente hasta que el admin la apruebe. Quien propone es el host.
async function propose(b, user, prof) {
  if (user && !prof) throw new E("neednick", 409);
  const name = prof ? prof.nick : str(b.name, 30);
  if (nrm(name).length < 2) throw new E("name");
  if (!prof && (await nickReserved(nrm(name), null))) throw new E("nickreserved", 409);
  const e = cleanEvent(Object.assign({}, b.event, { organizer: name, theme: "", src: "new" }));
  if (e.date < todayWaw()) throw new E("past");
  if (e.placeId && !(await q("SELECT 1 FROM places WHERE id = $1", [e.placeId])).length) e.placeId = "";
  const { c } = (await q("SELECT count(*)::int AS c FROM events WHERE status = 'pending'"))[0];
  if (c >= 30) throw new E("limit", 429);
  const { m } = (await q("SELECT count(*)::int AS m FROM events WHERE status = 'pending' AND lower(proposer) = lower($1)", [name]))[0];
  if (m >= 3) throw new E("limit", 429);
  const id = uid(), now = Date.now();
  await q(`INSERT INTO events (id, date, organizer, place_id, start_t, end_t, src, theme, notes, max_tables, status, proposer, proposer_user_id, proposal_note, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,'new','',$7,$8,'pending',$9,$10,$11,$12,$12)`,
    [id, e.date, name, e.placeId || null, e.start, e.end, e.notes, e.maxTables, name, prof ? prof.id : null, str(b.note, 300), now]);
  await linkHost(q, id, name);
  await q("UPDATE events SET title = $2 WHERE id = $1", [id, e.title]);
  await setPass(id, b);
  return { id };
}

// "Traigo el mío": cualquiera (invitado o con cuenta) trae un juego. Se crea (o reutiliza) en el catálogo con
// nombre y propietario obligatorios, se monta una mesa nueva y, si quien lo trae no tiene plaza, se le sienta.
async function bringOwn(b, user, prof) {
  if (user && !prof) throw new E("neednick", 409);
  const G = cleanGame(b.game || {});
  if (nrm(G.owner).length < 2) throw new E("owner");
  const player = prof ? prof.nick : str(b.name, 30);
  if (nrm(player).length < 2) throw new E("name");
  if (!prof && (await nickReserved(nrm(player), null))) throw new E("nickreserved", 409);
  return tx(async (x) => {
    const ev = (await x("SELECT * FROM events WHERE id = $1 AND status = 'approved' FOR UPDATE", [b.eventId]))[0];
    if (!ev) throw new E("notfound", 404);
    if (eventEnded(ev.date,ev.end_t)) throw new E("past");
    const ownerKey = nrm(G.owner), now = Date.now();
    let g = (await x("SELECT * FROM games WHERE lower(name) = lower($1)", [G.name])).find((r) => nrm(r.owner) === ownerKey);
    if (!g) {
      const id = uid(), ownerUser = prof && nrm(prof.nick) === ownerKey ? prof.id : null;
      await x(
        `INSERT INTO games (id, name, owner, min_p, max_p, teams, slots_raw, cx, notes, src, sort, bgg_id, image, year, owner_user_id, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'brought',(SELECT coalesce(max(sort),0)+1 FROM games),$10,$11,$12,$13,$14,$14)`,
        [id, G.name, G.owner, G.min, G.max, G.teams, G.min ? G.min + "-" + (G.max || G.min) + " Players" : "", G.cx, G.notes, G.bggId, G.image, G.year, ownerUser, now]);
      await x("UPDATE games SET status='pending', scoring=$2, low_score=$3 WHERE id=$1", [id,G.scoring,G.lowScore]);
      await saveBgg(x, id, G, G.bggId);
      g = (await x("SELECT * FROM games WHERE id = $1", [id]))[0];
    }
    await checkAvailable(x, ev.id, [g.id]);
    if (g.status === "pending") return pendingBring(x, ev, g, player, prof);
    const { id: tid, n } = await placeGame(x, ev, { gameId: g.id, owner: g.owner, min: Math.min(g.min_p || 2, 12), max: Math.min(g.max_p || 4, 12), cx: g.cx, rules: g.owner });
    const seated = (await x(prof ? "SELECT 1 FROM players WHERE event_id = $1 AND user_id = $2" : "SELECT 1 FROM players WHERE event_id = $1 AND name_key = $2",
      [ev.id, prof ? prof.id : nrm(player)])).length > 0;
    let token = null, playerId = null;
    if (!seated) {
      playerId = uid(); token = prof ? null : randomBytes(18).toString("hex");
      await x("INSERT INTO players (id, table_id, event_id, name, name_key, token_hash, guest, user_id, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [playerId, tid, ev.id, player, nrm(player), token ? sha(token) : null, !prof, prof ? prof.id : null, now]);
    }
    return { n, gameId: g.id, seated: !seated, playerId, token };
  });
}

// Juego aún sin aprobar: la mesa no se monta todavía; queda una petición que el admin aprueba junto con el juego.
async function pendingBring(x, ev, g, player, prof, expIds) {
  const dup = await x("SELECT 1 FROM requests WHERE event_id = $1 AND game_id = $2 AND status = 'pending'", [ev.id, g.id]);
  if (!dup.length) await x("INSERT INTO requests (id, event_id, game_id, name, name_key, note, status, user_id, created_at, exp_ids) VALUES ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9::jsonb)",
    [uid(), ev.id, g.id, player, nrm(player), "bring", prof ? prof.id : null, Date.now(), await expFor(x, g.id, expIds)]);
  return { pending: true, gameId: g.id };
}

// ───────────── acciones de organizador ─────────────
function cleanEvent(e = {}) {
  if (!DATE.test(String(e.date || ""))) throw new E("date");
  return {
    date: e.date, organizer: str(e.organizer, 30) || "—", placeId: str(e.placeId, 40), start: tm(e.start, "18:00"),
    end: tm(e.end, "23:00"), theme: str(e.theme, 20), notes: str(e.notes, 600), src: e.src === "excel" ? "excel" : "new",
    maxTables: int(e.maxTables, 1, 30, 6), title: str(e.title, 60),
  };
}
function cleanTable(t = {}, ev = {}) {
  let mn = int(t.min, 1, 12, 2), mx = int(t.max, 1, 12, 4);
  if (mn > mx) [mn, mx] = [mx, mn];
  return {
    gameId: okId(t.gameId) ? t.gameId : null, owner: str(t.owner, 30), min: mn, max: mx, cx: numOrNull(t.cx, 0, 5), expIds: cleanExpIds(t.expIds),
    start: tm(t.start, ev.start_t || ev.start || "18:00"), end: tm(t.end, ev.end_t || ev.end || "23:00"), rules: str(t.rules, 30),
  };
}
// Expansiones elegidas para una mesa: sin lista = todas las disponibles; con lista = solo las disponibles de esa lista.
const cleanExpIds = (v) => (Array.isArray(v) ? [...new Set(v.filter(okId))].slice(0, 30) : undefined);
function selectedExpansionIds(table,id,options) {
  const saved = table?.game_id===id ? table.exp_ids : table?.extra_exp_ids?.[id];
  return options.filter(x=>x.owned && (!Array.isArray(saved) || saved.includes(x.id))).map(x=>x.id);
}

// Comprobar las casillas de cada juego independientemente, incluida la lista vacía.
async function tableExpansions(x,table,ids,body) {
  const rows=await x("SELECT id,game_id,owned FROM game_expansions WHERE game_id=ANY($1::text[]) ORDER BY sort,name",[ids]);
  const entries=[];
  for (const id of ids) {
    const options=rows.filter(r=>r.game_id===id);
    const saved=selectedExpansionIds(table,id,options);
    const before=body.previousExps?.[id];
    if (Array.isArray(before) && JSON.stringify(saved)!==JSON.stringify(before)) throw new E("stale",409);
    const chosen=body.expByGame?.[id] ?? saved;
    if (!Array.isArray(chosen) || new Set(chosen).size!==chosen.length ||
      !chosen.every(key=>options.some(x=>x.owned && x.id===key))) throw new E("invalid");
    if (options.length) entries.push([id,chosen]);
  }
  const byGame=Object.fromEntries(entries);
  const primary=byGame[ids[0]];
  delete byGame[ids[0]];
  return {primary,extra:JSON.stringify(byGame)};
}

async function expFor(x, gameId, ids) {
  if (!gameId) return null;
  const own = (await x("SELECT id FROM game_expansions WHERE game_id = $1 AND owned ORDER BY sort, name", [gameId])).map((r) => r.id);
  if (!own.length) return null;
  const want = cleanExpIds(ids);
  return JSON.stringify(want ? own.filter((id) => want.includes(id)) : own);
}
async function saveExps(x, gameId, list) {
  const keep = [];
  for (const [i, e] of list.slice(0, 30).entries()) {
    const name = str(e?.name, 80);
    if (name.length < 2) continue;
    const id = okId(e.id) ? e.id : uid(), img = str(e.image, 400);
    keep.push(id);
    await x(`INSERT INTO game_expansions (id, game_id, name, year, bgg_id, image, description, owned, sort, created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
             ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, year=EXCLUDED.year, bgg_id=EXCLUDED.bgg_id, image=EXCLUDED.image,
               desc_i18n = CASE WHEN game_expansions.description IS DISTINCT FROM EXCLUDED.description THEN '{}'::jsonb ELSE game_expansions.desc_i18n END,
               description=EXCLUDED.description, owned=EXCLUDED.owned, sort=EXCLUDED.sort
             WHERE game_expansions.game_id = EXCLUDED.game_id`,
      [id, gameId, name, e.year ? int(e.year, 1900, 3000, null) : null, e.bggId ? int(e.bggId, 1, 1e9, null) : null,
        /^https:\/\//.test(img) || isImgUrl(img) ? img : "", str(e.description, 600), e.owned !== false, i + 1, Date.now()]);
  }
  await x("DELETE FROM game_expansions WHERE game_id = $1 AND NOT (id = ANY($2::text[]))", [gameId, keep]);
}
const GAME_LANGS = ["en", "es", "pl", "de", "fr", "it", "pt", "nl", "cs", "uk", "ja", "zh", "ko", "xx"];
function cleanGame(g = {}) {
  if(g.scoring!==undefined&&!['points','rank','coop','play'].includes(g.scoring))throw new E("invalid");
  const scoring=g.scoring||(g.kind==='rpg'?'play':'points');
  const name = str(g.name, 80);
  if (name.length < 2) throw new E("name");
  let mn = g.min == null || g.min === "" ? null : int(g.min, 1, 99, null);
  let mx = g.max == null || g.max === "" ? null : int(g.max, 1, 99, null);
  if (mn != null && mx != null && mn > mx) [mn, mx] = [mx, mn];
  const img = str(g.image, 400);
  return {
    name, owner: str(g.owner, 30), min: mn, max: mx, scoring, lowScore:scoring==='points'&&g.lowScore===true, teams: ['points','rank'].includes(scoring)&&!!g.teams, slotsRaw: str(g.slotsRaw, 40),
    cx: numOrNull(g.cx, 0, 5), notes: str(g.notes, 600), bggId: g.bggId ? int(g.bggId, 1, 1e9, null) : null,
    image: /^https:\/\//.test(img) || isImgUrl(img) ? img : "", year: g.year ? int(g.year, -5000, 3000, null) : null,
    lang: g.lang === undefined ? undefined : GAME_LANGS.includes(String(g.lang)) ? String(g.lang) : "",
    kind: g.kind === "rpg" ? "rpg" : g.kind === "board" ? "board" : undefined,
    ...cleanBgg(g),
  };
}
function cleanBgg(g) {
  const cover = str(g.cover, 400);
  const poll = Array.isArray(g.poll) ? g.poll.slice(0, 20).map((p) => ({
    n: str(p.n, 4), best: int(p.best, 0, 1e7, 0), rec: int(p.rec, 0, 1e7, 0), not: int(p.not, 0, 1e7, 0) })) : null;
  return {
    cover: /^https:\/\//.test(cover) || isImgUrl(cover) ? cover : "", description: str(g.description, 2100),
    playMin: g.playMin ? int(g.playMin, 1, 10000, null) : null, playMax: g.playMax ? int(g.playMax, 1, 10000, null) : null,
    rating: numOrNull(g.rating, 0, 10), ratingVotes: g.ratingVotes ? int(g.ratingVotes, 0, 1e8, null) : null,
    poll: poll && poll.length ? poll : null, bggName: str(g.bggName, 120),
  };
}
// Guarda en un juego los campos de BGG (si vienen) sin tocar lo demás.
async function saveBgg(x, id, B, bggId) {
  await x(`UPDATE games SET desc_i18n = CASE WHEN description IS DISTINCT FROM $3 THEN '{}'::jsonb ELSE desc_i18n END, cover=$2, description=$3, play_min=$4, play_max=$5, rating=$6, rating_votes=$7, poll=$8::jsonb,
           bgg_name=$9, bgg_at=$10, lang=COALESCE($11, lang) WHERE id=$1`,
    [id, B.cover, B.description, B.playMin, B.playMax, B.rating, B.ratingVotes, B.poll ? JSON.stringify(B.poll) : null, B.bggName,
      bggId ? Date.now() : null, B.lang === undefined ? null : B.lang]);
}
async function insertPlayer(x, eventId, tableId, p, keep) {
  const name = str(p.name, 30);
  if (!nrm(name)) return;
  await x(
    "INSERT INTO players (id, table_id, event_id, name, name_key, points, rating, guest, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,true,$8) ON CONFLICT DO NOTHING",
    [keep && okId(p.id) ? p.id : uid(), tableId, eventId, name, nrm(name), keep ? pts(p.points) : null, keep ? rate(p.rating) : null, Date.now()]);
}
async function insertTable(x, ev, tb, n, keep) {
  const T = cleanTable(tb, ev), id = keep && okId(tb.id) ? tb.id : uid();
  const extra = Array.isArray(tb.gameIds) ? [...new Set(tb.gameIds.filter(k => okId(k) && k !== T.gameId))] : [];
  await x(
    `INSERT INTO event_tables (id, event_id, n, game_id, owner, min_p, max_p, cx, start_t, end_t, rules, exp_ids, owner_user_id, extra_game_ids)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,(SELECT id FROM users WHERE nick_key = $13),$14::text[])`,
    [id, ev.id, n, T.gameId, T.owner, T.min, T.max, T.cx, T.start, T.end, T.rules, await expFor(x, T.gameId, T.expIds), nrm(T.owner), extra]);
  if (Array.isArray(tb.players)) for (const p of tb.players.slice(0, 12)) await insertPlayer(x, ev.id, id, p, keep);
  return id;
}

// Vincula el evento al usuario cuyo apodo coincide con el host y guarda su apodo exacto.
async function linkHost(x, eventId, organizer) {
  await x("UPDATE events SET host_user_id = NULL WHERE id = $1", [eventId]);
  await x("UPDATE events SET host_user_id = u.id, organizer = u.nick FROM users u WHERE events.id = $1 AND u.nick_key = $2", [eventId, nrm(organizer)]);
}
// Mesa para un juego nuevo: reutiliza una mesa vacía (sin juego ni jugadores) o crea otra si no se supera el máximo.
async function placeGame(x, ev, data) {
  const empty = (await x(`SELECT t.* FROM event_tables t WHERE t.event_id = $1 AND t.game_id IS NULL AND t.owner_user_id IS NULL AND cardinality(t.extra_game_ids)=0
    AND NOT EXISTS (SELECT 1 FROM players p WHERE p.table_id = t.id)
    AND NOT EXISTS (SELECT 1 FROM table_polls f WHERE f.table_id = t.id AND f.closed_at IS NULL)
    ORDER BY t.n LIMIT 1 FOR UPDATE`, [ev.id]))[0];
  if (empty) {
    const T = cleanTable(data, ev);
    await x("UPDATE event_tables SET game_id=$2, owner=$3, min_p=$4, max_p=$5, cx=$6, rules=$7, exp_ids=$8::jsonb, owner_user_id=(SELECT id FROM users WHERE nick_key=$9) WHERE id=$1",
      [empty.id, T.gameId, T.owner, T.min, T.max, T.cx, T.rules, await expFor(x, T.gameId, T.expIds), nrm(T.owner)]);
    return { id: empty.id, n: empty.n };
  }
  const { c, n } = (await x("SELECT count(*)::int AS c, coalesce(max(n),0)+1 AS n FROM event_tables WHERE event_id = $1", [ev.id]))[0];
  if (ev.max_tables && c >= ev.max_tables) throw new E("notables", 409);
  const id = await insertTable(x, ev, data, n, false);
  return { id, n };
}
async function checkAvailable(x, eventId, ids, except = null) {
  const used = await x(`SELECT 1 FROM event_tables WHERE event_id=$1 AND id IS DISTINCT FROM $2
    AND (game_id = ANY($3::text[]) OR extra_game_ids && $3::text[]) LIMIT 1`, [eventId, except, ids]);
  if (used.length) throw new E("inevent", 409);
}

// Se bloquea primero la noche y luego la mesa para que dos ediciones concurrentes
// no asignen el mismo ejemplar a dos mesas distintas.
async function manageTable(path, b, user, prof, staff) {
  needProfile(prof);
  if (!staff && prof.status === "blocked") throw new E("blocked", 403);
  const create = path === "table/create";
  if (!okId(b.eventId) || (!create && !okId(b.tableId))) throw new E("invalid");
  return tx(async x => {
    const [ev] = await x("SELECT * FROM events WHERE id=$1 AND status='approved' FOR UPDATE", [b.eventId]);
    if (!ev) throw new E("notfound", 404);
    if (ev.date < todayWaw()) throw new E("past", 409);
    let table;
    if (!create) {
      [table] = await x("SELECT * FROM event_tables WHERE id=$1 AND event_id=$2 FOR UPDATE", [b.tableId, ev.id]);
      if (!table) throw new E("notfound", 404);
      if (!canEditGames(table, user, prof, staff)) throw new E("forbidden", 403);
      if (path === "table/remove") {
        if ((await x("SELECT 1 FROM players WHERE table_id=$1 LIMIT 1", [table.id])).length) throw new E("stale", 409);
        await x("DELETE FROM event_tables WHERE id=$1", [table.id]);
        return {ok:true};
      }
      if (b.previous && JSON.stringify(b.previous) !== JSON.stringify(gameIdsOf(table))) throw new E("stale", 409);
    }
    const ids = b.gameIds;
    if (!Array.isArray(ids) || (create && !ids.length) || !ids.every(okId) || new Set(ids).size !== ids.length) throw new E("invalid");
    const games = await x("SELECT * FROM games WHERE status='approved' AND id=ANY($1::text[]) FOR SHARE", [ids]);
    if (games.length !== ids.length) throw new E("invalid");
    await checkAvailable(x, ev.id, ids, table?.id);
    const first = games.find(g => g.id === ids[0]);
    const expansions=await tableExpansions(x,table,ids,b);
    if (create) {
      const {id,n} = await placeGame(x, ev, {gameId:first.id, owner:prof.nick, min:first.min_p || 2, max:first.max_p || 4, cx:first.cx,expIds:expansions.primary});
      await x("UPDATE event_tables SET owner_user_id=$2,extra_game_ids=$3::text[],extra_exp_ids=$4::jsonb WHERE id=$1", [id,user.id,ids.slice(1),expansions.extra]);
      return {tableId:id,n};
    }
    // El aforo, las reservas y el propietario pertenecen a la mesa.
    const primary = ids[0] || null;
    await x(`UPDATE event_tables SET game_id=$2,extra_game_ids=$3::text[],
      cx=CASE WHEN game_id IS NOT DISTINCT FROM $2 THEN cx ELSE $4 END,
      exp_ids=$5::jsonb,extra_exp_ids=$6::jsonb WHERE id=$1`,
      [table.id,primary,ids.slice(1),first?.cx ?? null,JSON.stringify(expansions.primary)??null,expansions.extra]);
    return {tableId:table.id,n:table.n};
  });
}
// ROLLUP devuelve el recuento por juego y una fila sin juego para las plazas
// que han votado, aunque hayan elegido varios. Solo se exponen las marcas propias.
async function latestPolls(user) {
  const rows = await q(`WITH latest AS (
    SELECT DISTINCT ON (table_id) * FROM table_polls ORDER BY table_id, created_at DESC, id DESC
  )
  SELECT l.id,l.table_id,l.options,l.closed_at,l.result,l.multiple,l.voter_count,v.game_id,
         count(DISTINCT p.id)::int AS votes, bool_or(p.user_id=$1) AS mine
    FROM latest l LEFT JOIN table_votes v ON v.poll_id=l.id
    LEFT JOIN players p ON p.id=v.player_id AND p.table_id=l.table_id
    GROUP BY l.id,l.table_id,l.options,l.closed_at,l.result,l.multiple,l.voter_count,ROLLUP(v.game_id)`, [user?.id || null]);
  const polls = new Map();
  for (const r of rows) {
    if (!polls.has(r.table_id)) polls.set(r.table_id, {
      id:r.id, closed:r.closed_at!==null, multiple:r.multiple, voters:r.voter_count??0, mine:null, myChoices:[],
      options:r.options.map(g=>({...g,votes:Number.isInteger(r.result?.[g.id])?r.result[g.id]:0}))
    });
    const poll=polls.get(r.table_id);
    if (r.game_id===null) {
      if (!poll.closed) poll.voters=r.votes;
      continue;
    }
    if (r.mine) {
      poll.myChoices.push(r.game_id);
      if (!poll.multiple) poll.mine=r.game_id;
    }
    const option=poll.options.find(g=>g.id===r.game_id);
    if (option && !poll.closed) option.votes=r.votes;
  }
  return polls;
}

// Una propuesta puede abrir varias votaciones. Los votos y el cierre siempre
// pertenecen a una única mesa. Si cambió algún destino se cancela todo el envío.
async function startPoll(b, user, prof, staff, req) {
  const ids=b.gameIds;
  if (b.multiple!==undefined && typeof b.multiple!=="boolean") throw new E("invalid");
  if (!Array.isArray(ids) || ids.length<2 || !ids.every(okId) || new Set(ids).size!==ids.length) throw new E("invalid");
  const create=b.newTable===true;
  const targets=b.targets===undefined?[{tableId:b.tableId,eventId:b.eventId}]:b.targets;
  const eventIds=new Set([b.eventId]);
  const destinations=new Map();
  if (create) {
    needProfile(prof);
    if (!staff && prof.status==="blocked") throw new E("blocked",403);
    if (b.targets!==undefined || b.tableId!==undefined || !Number.isInteger(b.seats) || b.seats<2 || b.seats>12) throw new E("invalid");
  } else {
    if (!Array.isArray(targets) || !targets.length) throw new E("invalid");
    for (const target of targets) {
      if (!okId(target?.tableId) || !okId(target.eventId) || destinations.has(target.tableId)) throw new E("invalid");
      destinations.set(target.tableId,target.eventId);
      eventIds.add(target.eventId);
    }
  }
  return tx(async x => {
    const events=await x(`SELECT e.*, EXISTS(SELECT 1 FROM players p WHERE p.event_id=e.id AND p.user_id=$2) AS joined
      FROM events e WHERE e.id=ANY($1::text[]) AND e.status='approved' ORDER BY e.id FOR UPDATE OF e`,[[...eventIds],user?.id||null]);
    if (events.length!==eventIds.size) throw new E("notfound",404);
    const ctx={admin:!!staff,user,keys:evKeys(req),mineEv:new Set(events.filter(e=>e.joined).map(e=>e.id))};
    if (events.some(e=>!evOpen(e,ctx))) throw new E("locked",403);
    if (events.some(e=>e.date<todayWaw())) throw new E("past",409);
    if (create) {
      const {id}=await placeGame(x,events[0],{owner:prof.nick,min:2,max:b.seats});
      await x("UPDATE event_tables SET owner_user_id=$2 WHERE id=$1",[id,user.id]);
      destinations.set(id,b.eventId);
    }
    const tableIds=[...destinations.keys()];
    const tables=await x("SELECT * FROM event_tables WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE",[tableIds]);
    if (tables.length!==tableIds.length || tables.some(t=>destinations.get(t.id)!==t.event_id)) throw new E("notfound",404);
    if (!tables.every(t=>canEditGames(t,user,prof,staff))) throw new E("forbidden",403);
    const active=await x("SELECT 1 FROM table_polls WHERE table_id=ANY($1::text[]) AND closed_at IS NULL LIMIT 1",[tableIds]);
    if (active.length) throw new E("stale",409);
    const options=await x(`SELECT id,name,cover,image FROM games WHERE status='approved' AND id=ANY($1::text[])
      ORDER BY array_position($1::text[],id)`,[ids]);
    if (options.length!==ids.length) throw new E("invalid");
    const pollIds=tableIds.map(()=>uid());
    await x(`INSERT INTO table_polls (id,table_id,options,created_at,multiple)
      SELECT poll_id,table_id,$3::jsonb,$4,$5 FROM unnest($1::text[],$2::text[]) AS p(poll_id,table_id)`,
      [pollIds,tableIds,JSON.stringify(options),Date.now(),b.multiple===true]);
    return {id:pollIds[0],tableId:tableIds[0],tableIds};
  });
}

async function pollAction(path, b, user, prof, staff) {
  if (!okId(b.eventId) || !okId(b.tableId)) throw new E("invalid");
  return tx(async x => {
    const [table] = await x(`SELECT t.*,e.date FROM event_tables t JOIN events e ON e.id=t.event_id
      WHERE t.id=$1 AND e.id=$2 AND e.status='approved' FOR UPDATE OF t`, [b.tableId,b.eventId]);
    if (!table) throw new E("notfound",404);
    if (table.date < todayWaw()) throw new E("past",409);
    if (path !== "poll/vote" && !canEditGames(table,user,prof,staff)) throw new E("forbidden",403);
    const [poll] = await x("SELECT * FROM table_polls WHERE table_id=$1 AND closed_at IS NULL FOR UPDATE",[table.id]);
    if (!poll || b.pollId!==poll.id) throw new E("stale",409);
    if (path === "poll/close") {
      const totals=await x(`SELECT v.game_id,count(DISTINCT p.id)::int AS votes FROM table_votes v JOIN players p ON p.id=v.player_id
        WHERE v.poll_id=$1 AND p.table_id=$2 GROUP BY ROLLUP(v.game_id)`,[poll.id,table.id]);
      const voters=totals.find(t=>t.game_id===null).votes;
      const result=Object.fromEntries(totals.filter(t=>t.game_id!==null).map(t=>[t.game_id,t.votes]));
      await x("UPDATE table_polls SET closed_at=$2,result=$3::jsonb,voter_count=$4 WHERE id=$1",
        [poll.id,Date.now(),JSON.stringify(result),voters]);
      return {ok:true};
    }
    if (!okId(b.playerId)) throw new E("forbidden",403);
    const [seat]=await x("SELECT id,user_id,token_hash FROM players WHERE table_id=$1 AND id=$2 FOR UPDATE",[table.id,b.playerId]);
    const allowed=seat && (seat.user_id ? seat.user_id===user?.id : seat.token_hash && seat.token_hash===sha(b.token||""));
    if (!allowed) throw new E("forbidden",403);
    // Los clientes anteriores envían gameId o null. La selección completa se
    // valida antes de sustituirla dentro de la misma transacción.
    if (b.gameIds!==undefined && b.gameId!==undefined) throw new E("invalid");
    const gameIds=b.gameIds!==undefined?b.gameIds:b.gameId===null?[]:[b.gameId];
    const options=new Set(poll.options.map(g=>g.id));
    if (!Array.isArray(gameIds) || gameIds.length>(poll.multiple?options.size:1) ||
        new Set(gameIds).size!==gameIds.length || !gameIds.every(id=>options.has(id))) throw new E("invalid");
    await x("DELETE FROM table_votes WHERE poll_id=$1 AND player_id=$2",[poll.id,seat.id]);
    if (gameIds.length) await x(`INSERT INTO table_votes (poll_id,player_id,game_id)
      SELECT $1,$2,unnest($3::text[])`,[poll.id,seat.id,gameIds]);
    return {ok:true,gameIds};
  });
}
const ADMIN = {
  async "camp.add"(b) {
    if (!okId(b.id)) throw new E("notfound", 404);
    return campAdd(b.id, b.nick);
  },
  async "camp.del"(b) {
    if (!okId(b.id)) throw new E("notfound", 404);
    await q("DELETE FROM campaigns WHERE id = $1", [b.id]);
    return { ok: true };
  },
  async "event.create"(b, who) {
    const keep = !!b.keepIds, e = cleanEvent(b.event), now = Date.now();
    const id = keep && okId(b.event?.id) ? b.event.id : uid();
    return tx(async (x) => {
      await x(
        "INSERT INTO events (id, date, organizer, place_id, start_t, end_t, src, theme, notes, max_tables, created_at, updated_at, creator_user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12)",
        [id, e.date, e.organizer, e.placeId, e.start, e.end, keep ? e.src : "new", e.theme, e.notes, Math.max(e.maxTables, Array.isArray(b.tables) ? b.tables.length : 0), now, who?.user?.id || null]);
      const ev = { id, start: e.start, end: e.end };
      const tables = Array.isArray(b.tables) ? b.tables.slice(0, 30) : [];
      for (let i = 0; i < tables.length; i++) await insertTable(x, ev, tables[i], int(tables[i].n, 1, 99, i + 1), keep);
      if (keep && Array.isArray(b.requests)) for (const r of b.requests.slice(0, 40)) {
        if (!okId(r.gameId)) continue;
        await x("INSERT INTO requests (id, event_id, game_id, name, name_key, note, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING",
          [okId(r.id) ? r.id : uid(), id, r.gameId, str(r.name, 30), nrm(r.name), str(r.note, 300),
            ["pending", "approved", "declined"].includes(r.status) ? r.status : "pending", int(r.createdAt, 0, 9e15, now)]);
      }
      await linkHost(x, id, e.organizer);
      await x("UPDATE events SET title = $2 WHERE id = $1", [id, e.title]);
      if (b.password) await x("UPDATE events SET pass_hash = $2 WHERE id = $1", [id, passHash(id, String(b.password).trim().slice(0, 100))]);
      return { id };
    });
  },
  async "event.update"(b) {
    const e = cleanEvent(b.event);
    const r = await q(
      "UPDATE events SET date=$2, organizer=$3, place_id=$4, start_t=$5, end_t=$6, theme=$7, notes=$8, max_tables=$10, updated_at=$9 WHERE id=$1 RETURNING id",
      [b.id, e.date, e.organizer, e.placeId, e.start, e.end, e.theme, e.notes, Date.now(), e.maxTables]);
    if (!r.length) throw new E("notfound", 404);
    await linkHost(q, b.id, e.organizer);
    await q("UPDATE events SET title = $2 WHERE id = $1", [b.id, e.title]);
    await setPass(b.id, b);
    return { id: b.id };
  },
  async "event.approve"(b) {
    const r = await q("UPDATE events SET status = 'approved', updated_at = $2 WHERE id = $1 AND status = 'pending' RETURNING id", [b.id, Date.now()]);
    if (!r.length) throw new E("notfound", 404);
    return { ok: true };
  },
  async "event.decline"(b) { await q("DELETE FROM events WHERE id = $1 AND status = 'pending'", [b.id]); return { ok: true }; },
  async "event.delete"(b) { await q("DELETE FROM events WHERE id = $1", [b.id]); return { ok: true }; },

  async "table.save"(b) {
    const keep = !!b.keepIds, tb = b.table || {};
    return tx(async (x) => {
      const [ev] = await x("SELECT * FROM events WHERE id=$1 FOR UPDATE", [b.eventId]);
      if (!ev) throw new E("notfound", 404);
      const existing = okId(tb.id) && (await x("SELECT * FROM event_tables WHERE id=$1 AND event_id=$2 FOR UPDATE", [tb.id, ev.id]))[0];
      const T = cleanTable(tb, ev);
      if (existing) {
        const extra = existing.extra_game_ids.filter(id => id !== T.gameId);
        const primary = T.gameId || extra.shift() || null;
        if (primary) await checkAvailable(x,ev.id,[primary],tb.id);
        await x(`UPDATE event_tables SET game_id=$2, owner=$3, min_p=$4, max_p=$5, cx=$6, start_t=$7, end_t=$8, rules=$9, exp_ids=$10::jsonb,
          owner_user_id=(SELECT id FROM users WHERE nick_key=$11), extra_game_ids=$12::text[],
          extra_exp_ids=extra_exp_ids - coalesce($2::text,'') WHERE id=$1`,
          [tb.id, primary, T.owner, T.min, T.max, T.cx, T.start, T.end, T.rules, await expFor(x, primary,
            T.expIds ?? (primary===existing.game_id?existing.exp_ids:existing.extra_exp_ids[primary])), nrm(T.owner), extra]);
        return { id: tb.id };
      }
      if (T.gameId) await checkAvailable(x,ev.id,[T.gameId,...(Array.isArray(tb.gameIds)?tb.gameIds.filter(okId):[])]);
      const { c, n } = (await x("SELECT count(*)::int AS c, coalesce(max(n),0)+1 AS n FROM event_tables WHERE event_id = $1", [ev.id]))[0];
      if (!keep && ev.max_tables && c >= ev.max_tables) throw new E("notables", 409);
      const id = await insertTable(x, ev, tb, keep ? int(tb.n, 1, 99, n) : n, keep);
      return { id };
    });
  },
  async "table.delete"(b) { await q("DELETE FROM event_tables WHERE id = $1", [b.id]); return { ok: true }; },

  async "player.kick"(b) { await q("DELETE FROM players WHERE id = $1", [b.id]); return { ok: true }; },
  async "player.add"(b) {
    const t = (await q("SELECT id, event_id FROM event_tables WHERE id = $1 AND event_id = $2", [b.tableId, b.eventId]))[0];
    if (!t) throw new E("notfound", 404);
    // Alta manual por apodo (también en noches pasadas): si es una cuenta registrada, la plaza queda vinculada a ella.
    if (b.nick != null) {
      const name = str(b.nick, 30), key = nrm(name);
      if (key.length < 2) throw new E("name");
      if ((await q("SELECT 1 FROM players WHERE event_id = $1 AND name_key = $2", [t.event_id, key])).length) throw new E("inevent", 409);
      const u = (await q("SELECT id, nick FROM users WHERE nick_key = $1", [key]))[0];
      if (u && (await q("SELECT 1 FROM players WHERE event_id = $1 AND user_id = $2", [t.event_id, u.id])).length) throw new E("inevent", 409);
      await q("INSERT INTO players (id, table_id, event_id, name, name_key, guest, user_id, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
        [uid(), t.id, t.event_id, u ? u.nick : name, key, !u, u ? u.id : null, Date.now()]);
      return { ok: true, member: !!u, nick: u ? u.nick : name };
    }
    await tx((x) => insertPlayer(x, t.event_id, t.id, b.player || {}, true));
    return { ok: true };
  },
  async "note.review"(b) {
    if (!okId(b.playerId)) throw new E("notfound", 404);
    const r = await q("UPDATE players SET note_status = $2 WHERE id = $1 AND rating_note <> '' RETURNING id", [b.playerId, b.ok ? "approved" : "rejected"]);
    if (!r.length) throw new E("notfound", 404);
    return { ok: true };
  },
  // El editor antiguo mezclaba puntuaciones y valoraciones ajenas.
  async "results.save"() { throw new E("stale",409); },

  async "request.approve"(b) {
    return tx(async (x) => {
      const r = (await x("SELECT * FROM requests WHERE id = $1 FOR UPDATE", [b.id]))[0];
      if (!r) throw new E("notfound", 404);
      const ev = (await x("SELECT * FROM events WHERE id = $1 FOR UPDATE", [r.event_id]))[0];
      const g = (await x("SELECT * FROM games WHERE id = $1", [r.game_id]))[0];
      if (!ev || !g) throw new E("notfound", 404);
      await checkAvailable(x,ev.id,[g.id],b.target || null);
      let tid, n;
      if (!b.target || b.target === "new") {
        const pl = await placeGame(x, ev, { gameId: g.id, owner: g.owner, min: Math.min(g.min_p || 2, 12), max: Math.min(g.max_p || 4, 12), cx: g.cx, rules: g.owner,
          expIds: Array.isArray(r.exp_ids) ? r.exp_ids : undefined });
        tid = pl.id; n = pl.n;
      } else {
        const t = (await x("SELECT * FROM event_tables WHERE id = $1 AND event_id = $2 FOR UPDATE", [b.target, ev.id]))[0];
        if (!t) throw new E("notfound", 404);
        tid = t.id; n = t.n;
        await x(`UPDATE event_tables SET game_id=$2, owner=$3, min_p=$4, max_p=$5, cx=$6, rules=$7, exp_ids=$8::jsonb,
          owner_user_id=(SELECT id FROM users WHERE nick_key=$9),extra_game_ids=array_remove(extra_game_ids,$2),extra_exp_ids=extra_exp_ids - $2::text WHERE id=$1`,
          [t.id, g.id, g.owner || t.owner, Math.min(g.min_p || t.min_p, 12), Math.min(g.max_p || t.max_p, 12), g.cx, g.owner || t.rules,
            await expFor(x, g.id, Array.isArray(r.exp_ids) ? r.exp_ids : undefined), nrm(g.owner || t.owner)]);
      }
      await insertPlayer(x, ev.id, tid, { name: r.name }, false);
      if (r.user_id) await x("UPDATE players SET user_id = $3, guest = false WHERE event_id = $1 AND name_key = $2 AND user_id IS NULL", [ev.id, r.name_key, r.user_id]);
      await x("UPDATE requests SET status = 'approved' WHERE id = $1", [r.id]);
      await x("UPDATE games SET status = 'approved' WHERE id = $1 AND status = 'pending'", [g.id]);
      return { n, game: g.name, name: r.name };
    });
  },
  async "request.status"(b) {
    if (!["pending", "declined"].includes(b.status)) throw new E("bad");
    await q("UPDATE requests SET status = $2 WHERE id = $1", [b.id, b.status]);
    if (b.status === "declined") await q(`DELETE FROM games g WHERE g.status = 'pending' AND g.src = 'brought' AND g.id = (SELECT game_id FROM requests WHERE id = $1)
      AND NOT EXISTS (SELECT 1 FROM requests r WHERE r.game_id = g.id AND r.status = 'pending')`, [b.id]);
    return { ok: true };
  },

  async "game.approve"(b) {
    const r = await q("UPDATE games SET status = 'approved', updated_at = $2 WHERE id = $1 AND status = 'pending' RETURNING id", [b.id, Date.now()]);
    if (!r.length) throw new E("notfound", 404);
    return { ok: true };
  },
  async "game.save"(b) {
    const G = cleanGame(b.game), id = okId(b.game?.id) ? b.game.id : uid(), now = Date.now();
    await q(
      `INSERT INTO games (id, name, owner, min_p, max_p, teams, slots_raw, cx, notes, src, sort, bgg_id, image, year, created_at, updated_at, scoring, low_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'manual',(SELECT coalesce(min(sort),0)-1 FROM games),$10,$11,$12,$13,$13,$14,$15)
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, owner=EXCLUDED.owner, min_p=EXCLUDED.min_p, max_p=EXCLUDED.max_p,
         teams=EXCLUDED.teams, scoring=EXCLUDED.scoring, low_score=EXCLUDED.low_score, slots_raw=EXCLUDED.slots_raw, cx=EXCLUDED.cx, notes=EXCLUDED.notes, bgg_id=EXCLUDED.bgg_id,
         image=EXCLUDED.image, year=EXCLUDED.year, updated_at=EXCLUDED.updated_at`,
      [id, G.name, G.owner, G.min, G.max, G.teams, G.slotsRaw, G.cx, G.notes, G.bggId, G.image, G.year, now,G.scoring,G.lowScore]);
    // El propietario se vincula a la cuenta cuyo apodo coincida (o se desvincula si no hay ninguna).
    await q("UPDATE games SET owner_user_id = (SELECT id FROM users WHERE nick_key = $2) WHERE id = $1", [id, nrm(G.owner)]);
    await saveBgg(q, id, G, G.bggId);
    if (G.kind) await q("UPDATE games SET kind = $2 WHERE id = $1", [id, G.kind]);
    if (Array.isArray(b.game?.exps)) await tx((x) => saveExps(x, id, b.game.exps));
    return { id };
  },
  async "game.restore"(b) {
    const list = Array.isArray(b.games) ? b.games.slice(0, 500) : [];
    await tx(async (x) => {
      for (const g of list) {
        if (!okId(g.id)) continue;
        const G = cleanGame(g);
        await x(
          `INSERT INTO games (id, name, owner, min_p, max_p, teams, slots_raw, cx, notes, src, sort, bgg_id, image, year, created_at, updated_at, scoring, low_score)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT (id) DO NOTHING`,
          [g.id, G.name, G.owner, G.min, G.max, G.teams, G.slotsRaw, G.cx, G.notes, g.src === "excel" ? "excel" : "manual",
            int(g.sort, -1e6, 1e6, 0), G.bggId, G.image, G.year, int(g.createdAt, 0, 9e15, Date.now()), Date.now(),G.scoring,G.lowScore]);
        await saveBgg(x, g.id, G, G.bggId);
      }
    });
    return { ok: true };
  },
  async "game.delete"(b) {
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter(okId);
    // Las portadas subidas se conservan para poder deshacer; solo se borran al reemplazarlas.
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
    const [existing] = await q("SELECT picture, picture_kind FROM places WHERE id=$1", [id]);
    let picture = existing?.picture || "";
    if (p.picture === "") picture = "";
    else if (p.picture && p.picture !== picture) {
      if (typeof p.picture !== "string" || !/^data:image\/(webp|png|jpeg);base64,/.test(p.picture)) throw new E("imgtype",415);
      const bytes = Buffer.from(p.picture.slice(p.picture.indexOf(",")+1), "base64");
      if (bytes.length > 2 * 1024 * 1024) throw new E("imgsize",413);
      const type = sniff(bytes);
      if (!type) throw new E("imgtype",415);
      const key = "places/"+id+"-"+uid()+"."+type[1];
      await imgStore().set(key,bytes,{metadata:{type:type[0]}});
      picture = "/api/img/"+key;
    }
    await q(
      `INSERT INTO places (id, name, address, city, map, sort, picture, picture_kind)
       VALUES ($1,$2,$3,$4,$5,(SELECT coalesce(max(sort),0)+1 FROM places),$6,$7)
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, address=EXCLUDED.address, city=EXCLUDED.city,
         map=EXCLUDED.map, picture=EXCLUDED.picture, picture_kind=EXCLUDED.picture_kind`,
      [id, name, str(p.address, 120), str(p.city, 60), /^https?:\/\//.test(map) ? map : "", picture, p.kind ?? existing?.picture_kind ?? "photo"]);
    return { id };
  },
  async "place.delete"(b) { await q("DELETE FROM places WHERE id = $1", [b.id]); return { ok: true }; },

  // Sincroniza con BGG los juegos sin datos (lotes pequeños; el cliente lo llama en bucle hasta que remaining = 0).
  // Busca por nombre (primero exacto), elige la mejor coincidencia y trae los detalles en una sola consulta.
  async "bgg.sync"(b) {
    const limit = int(b.limit, 1, 8, 4), force = !!b.force;
    const todo = await q(`SELECT id, name, bgg_id FROM games WHERE ${force ? "true" : "bgg_at IS NULL"} AND kind = 'board' AND id <> ALL($1::text[]) ORDER BY sort LIMIT $2`,
      [Array.isArray(b.skip) ? b.skip.filter(okId) : [], limit]);
    const done = [];
    for (const g of todo) {
      let bggId = g.bgg_id;
      if (!bggId) {
        const qn = g.name.replace(/\s*\+\s*(expansi[oó]n(es)?|expansions?)\s*$/i, "").trim();
        let r = await bggSearch(qn, true);
        if (!r.items.length) r = await bggSearch(qn, false);
        const best = r.items.find((i) => i.type === "boardgame") || r.items[0];
        bggId = best ? best.id : null;
      }
      done.push({ id: g.id, name: g.name, bggId });
    }
    const ids = done.filter((d) => d.bggId).map((d) => d.bggId);
    const things = ids.length ? await bggThings(ids) : {};
    for (const d of done) {
      const t = d.bggId && things[d.bggId];
      if (!t) { await q("UPDATE games SET bgg_at = $2 WHERE id = $1", [d.id, -Date.now()]); d.matched = null; continue; }
      await q(`UPDATE games SET bgg_id=$2, image=COALESCE(NULLIF($3,''), image), cover=$4, description=CASE WHEN $17 OR description = '' THEN $5 ELSE description END, desc_i18n=CASE WHEN $17 THEN '{}'::jsonb ELSE desc_i18n END, play_min=$6, play_max=$7,
               rating=$8, rating_votes=$9, poll=$10::jsonb, bgg_name=$11, year=$12, bgg_at=$13,
               min_p=COALESCE($14, min_p), max_p=COALESCE($15, max_p), cx=COALESCE($16, cx), updated_at=$13 WHERE id=$1`,
        [d.id, t.id, t.thumbnail, t.image, t.description, t.playMin || t.playtime, t.playMax || t.playtime, t.rating, t.votes,
          t.poll ? JSON.stringify(t.poll) : null, t.name, t.year, Date.now(), t.min, t.max, t.weight, force]);
      d.matched = t.name; d.year = t.year;
    }
    const { c } = (await q("SELECT count(*)::int AS c FROM games WHERE bgg_at IS NULL"))[0];
    return { done, remaining: force ? null : c };
  },
  // Portadas y años de las expansiones desde BGG: enlaza por nombre las que no tienen id y rellena las que no tienen portada.
  async "bgg.exps"(b) {
    const force = !!b.force;
    const rows = await q(`SELECT x.id, x.name, x.bgg_id, x.image, x.year, g.bgg_id AS game_bgg FROM game_expansions x JOIN games g ON g.id = x.game_id
                          WHERE g.kind = 'board' ORDER BY x.game_id, x.sort`);
    const linked = [], updated = [], missing = [];
    const noId = rows.filter((r) => !r.bgg_id && r.game_bgg);
    const bases = [...new Set(noId.map((r) => r.game_bgg))];
    for (let i = 0; i < bases.length; i += 20) {
      const links = await bggExpLinks(bases.slice(i, i + 20));
      for (const r of noId.filter((x) => bases.slice(i, i + 20).includes(x.game_bgg))) {
        const k = expKey(r.name), opts = links[r.game_bgg] || [];
        const hit = opts.find((o) => expKey(o.name) === k) || opts.find((o) => nrm(o.name).includes(nrm(r.name)));
        if (hit) { r.bgg_id = hit.id; await q("UPDATE game_expansions SET bgg_id = $2 WHERE id = $1", [r.id, hit.id]); linked.push(r.name); }
        else missing.push(r.name);
      }
    }
    const todo = rows.filter((r) => r.bgg_id && (force || !r.image || !r.year));
    for (let i = 0; i < todo.length; i += 20) {
      const part = todo.slice(i, i + 20), things = await bggThings(part.map((r) => r.bgg_id));
      for (const r of part) {
        const t = things[r.bgg_id];
        if (!t) { missing.push(r.name); continue; }
        await q(`UPDATE game_expansions SET image = CASE WHEN $3 OR image = '' THEN COALESCE(NULLIF($2, ''), image) ELSE image END,
                 year = COALESCE(year, $4) WHERE id = $1`, [r.id, t.image || t.thumbnail || "", force, t.year || null]);
        updated.push(r.name);
      }
    }
    return { linked, updated, missing };
  },
  async "bgg.unlink"(b) {
    await q("UPDATE games SET bgg_id=NULL, cover='', description='', play_min=NULL, play_max=NULL, rating=NULL, rating_votes=NULL, poll=NULL, bgg_name='', bgg_at=NULL, desc_i18n='{}'::jsonb WHERE id=$1", [b.id]);
    return { ok: true };
  },
  async "users.list"() {
    const rows = await q(`SELECT u.id, u.nick, u.in_ranking, u.created_at, u.role, u.status, u.avatar, u.must_change_pw,
      (SELECT count(*)::int FROM players p WHERE p.user_id = u.id) AS seats,
      (SELECT count(*)::int FROM games g WHERE g.owner_user_id = u.id) AS games
      FROM users u ORDER BY u.nick`);
    const mains = await identityMains(rows.map((u) => u.id));
    return { users: rows.map((u) => ({ id: u.id, nick: u.nick, inRanking: u.in_ranking, createdAt: Number(u.created_at), seats: u.seats, games: u.games, role: u.role === "event" ? "event" : "", netlifyMain: mains.has(u.id), status: u.status, avatar: u.avatar || "", mustChangePw: u.must_change_pw })) };
  },
  // Libera un apodo (p. ej. si alguien reservó el de otra persona): desvincula sus datos sin borrar la cuenta de Identity.
  // Desde el portal solo se da o se quita Event Admin; Main Admin se asigna en Netlify.
  async "users.role"(b, who) {
    const role = ["", "event"].includes(b.role) ? b.role : null;
    if (role === null || !okUserId(b.id)) throw new E("role");
    const r = await q("UPDATE users SET role = $2 WHERE id = $1 RETURNING id", [b.id, role]);
    if (!r.length) throw new E("notfound", 404);
    return { ok: true };
  },
  async "users.status"(b, who) {
    const st = ["", "blocked", "banned"].includes(b.status) ? b.status : null;
    if (st === null || !okUserId(b.id)) throw new E("role");
    const u = (await q("SELECT id, role FROM users WHERE id = $1", [b.id]))[0];
    if (!u) throw new E("notfound", 404);
    // Nadie se bloquea a sí mismo ni a un Main Admin (primero hay que quitarle el rol en Netlify).
    if (st && (u.id === who.user.id || (await identityMains([u.id])).has(u.id))) throw new E("protected", 409);
    await q("UPDATE users SET status = $2 WHERE id = $1", [b.id, st]);
    return { ok: true };
  },
  // Pone una contraseña temporal en Netlify Identity; la persona tendrá que cambiarla al entrar.
  async "users.resetpw"(b, who) {
    if (!okUserId(b.id)) throw new E("role");
    const u = (await q("SELECT id FROM users WHERE id = $1", [b.id]))[0];
    if (!u) throw new E("notfound", 404);
    if (u.id === who.user.id || (await identityMains([u.id])).has(u.id)) throw new E("protected", 409);
    const password = tempPass();
    if (!globalThis.__IBG_TEST_USER__) {
      try { await identityAdmin.updateUser(u.id, { password }); } catch (e) { console.error("identity resetpw", e); throw new E("identity", 502); }
    }
    await q("UPDATE users SET must_change_pw = true WHERE id = $1", [u.id]);
    return { ok: true, password };
  },
  async "users.release"(b) {
    await tx(async (x) => {
      await x("UPDATE players SET user_id = NULL, guest = true WHERE user_id = $1", [b.id]);
      await x("UPDATE games SET owner_user_id = NULL WHERE owner_user_id = $1", [b.id]);
      await x("UPDATE reviews SET user_id = NULL, guest = true WHERE user_id = $1", [b.id]);
      await x("UPDATE requests SET user_id = NULL WHERE user_id = $1", [b.id]);
      await x("DELETE FROM users WHERE id = $1", [b.id]);
    });
    return { ok: true };
  },
  async "portal.save"(b) {
    const raw = JSON.stringify(b.portal || {});
    if (raw.length > 30000) throw new E("toolarge", 413);
    await q("INSERT INTO settings (key, value) VALUES ('portal', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [raw]);
    return { ok: true };
  },
};


// ───────────── cuenta del usuario ─────────────
// Anonimiza los resultados pasados: la fila queda como "anónima" para que las mesas y medallas sigan cuadrando.
async function anonymizePast(x, userId) {
  await x(
    `UPDATE players p SET user_id = NULL, anon = true, guest = true, token_hash = NULL, name = '', name_key = 'anon:' || p.id
     FROM events e WHERE e.id = p.event_id AND p.user_id = $1 AND e.date < $2`, [userId, todayWaw()]);
  await x("UPDATE reviews SET user_id = NULL, author = 'Guest', guest = true WHERE user_id = $1", [userId]);
}
// ───────────── campañas de rol ─────────────
// Visibles para su máster, sus jugadores y el admin; las que reclutan con plazas libres, para todo el mundo.
// La ubicación libre (puede ser una casa) solo la ven los de dentro.
async function campState(user, adminMode, users) {
  const [cs, cps, sk, mv, rt] = await Promise.all([
    q("SELECT * FROM campaigns ORDER BY start_date, created_at"),
    q("SELECT campaign_id, user_id, joined_at FROM campaign_players ORDER BY joined_at"),
    q("SELECT campaign_id, day FROM campaign_skips ORDER BY day"),
    q("SELECT * FROM campaign_moves ORDER BY day"),
    q("SELECT campaign_id, day, user_id, stars, comment FROM campaign_ratings"),
  ]);
  const U = {}; users.forEach((u) => (U[u.id] = u));
  const P = {}, S = {}, M = {};
  mv.forEach((r) => (M[r.campaign_id] ||= []).push(r));
  const R = {}; rt.forEach((r) => ((R[r.campaign_id] ||= {})[r.day] ||= []).push(r));
  cps.forEach((r) => (P[r.campaign_id] ||= []).push(r));
  sk.forEach((r) => (S[r.campaign_id] ||= []).push(r.day));
  const me = user ? user.id : null;
  return cs.flatMap((c) => {
    const ps = P[c.id] || [], gm = me === c.gm_user_id, joined = !!me && ps.some((p) => p.user_id === me);
    const open = Math.max(0, c.seats - ps.length), inside = gm || joined || adminMode;
    if (!inside && !(c.status === "active" && c.recruiting && open > 0)) return [];
    return [{
      id: c.id, gameId: c.game_id, title: c.title, gm: U[c.gm_user_id] ? U[c.gm_user_id].nick : "", gmAvatar: U[c.gm_user_id]?.avatar || "",
      mine: gm, joined, inside, pitch: c.pitch, safety: c.safety, level: c.level, lang: c.lang, seats: c.seats, open, recruiting: c.recruiting,
      everyWeeks: c.every_weeks, start: c.start_date, startT: c.start_t, endT: c.end_t, sessions: c.sessions,
      placeId: c.place_id, location: inside ? c.location : "", hasLocation: !!c.location, status: c.status,
      players: ps.map((p) => ({ id: gm || adminMode ? p.user_id : undefined, nick: U[p.user_id] ? U[p.user_id].nick : "", avatar: U[p.user_id]?.avatar || "", mine: p.user_id === me })),
      skips: S[c.id] || [], createdAt: Number(c.created_at),
      rates: inside ? campRates(R[c.id] || {}, me) : {},
      moves: (M[c.id] || []).map((m) => ({ day: m.day, newDay: m.new_day, startT: m.start_t, endT: m.end_t, note: inside ? m.note : "" })),
    }];
  });
}
// Resumen anónimo por sesión. Media y comentarios solo con 2 votos o más (con uno se sabría quién fue);
// los comentarios van en orden alfabético para que el orden no delate a nadie.
const RATE_MIN = 2;
function campRates(byDay, me) {
  const out = {};
  for (const [day, l] of Object.entries(byDay)) {
    const mine = l.find((r) => r.user_id === me), show = l.length >= RATE_MIN;
    out[day] = {
      n: l.length, avg: show ? Math.round((l.reduce((a, r) => a + r.stars, 0) / l.length) * 10) / 10 : null,
      comments: show ? l.map((r) => r.comment).filter(Boolean).sort((a, b) => a.localeCompare(b)) : [],
      mine: mine ? { stars: mine.stars, comment: mine.comment } : null,
    };
  }
  return out;
}
function cleanCamp(c = {}) {
  return {
    title: str(c.title, 80), gameId: okId(c.gameId) ? c.gameId : null, pitch: str(c.pitch, 1500), safety: str(c.safety, 800),
    level: ["new", "any", "exp"].includes(c.level) ? c.level : "any", lang: str(c.lang, 10),
    seats: int(c.seats, 1, 12, 4), recruiting: c.recruiting !== false, everyWeeks: int(c.everyWeeks, 1, 8, 1),
    start: DATE.test(String(c.start || "")) ? c.start : null, startT: tm(c.startT, "18:00"), endT: tm(c.endT, "22:00"),
    sessions: c.sessions === "" || c.sessions == null ? null : int(c.sessions, 1, 200, null),
    placeId: okId(c.placeId) ? c.placeId : null, location: str(c.location, 200),
    status: ["active", "paused", "ended"].includes(c.status) ? c.status : "active",
  };
}
async function campMine(id, user, lock) {
  if (!okId(id)) throw new E("notfound", 404);
  const c = (await q("SELECT * FROM campaigns WHERE id = $1" + (lock ? " FOR UPDATE" : ""), [id]))[0];
  if (!c) throw new E("notfound", 404);
  if (user && c.gm_user_id !== user.id) throw new E("forbidden", 403);
  return c;
}
// Añade un usuario registrado (por apodo) a una campaña: lo usan el máster y el admin.
async function campAdd(id, nick) {
  const key = nrm(str(nick, 30));
  const u = key && (await q("SELECT id, nick FROM users WHERE nick_key = $1", [key]))[0];
  if (!u) throw new E("nouser", 404);
  return tx(async (x) => {
    const c = (await x("SELECT * FROM campaigns WHERE id = $1 FOR UPDATE", [id]))[0];
    if (!c) throw new E("notfound", 404);
    if (c.gm_user_id === u.id) throw new E("campgm", 409);
    const ps = await x("SELECT user_id FROM campaign_players WHERE campaign_id = $1", [id]);
    if (ps.some((p) => p.user_id === u.id)) return { ok: true, nick: u.nick };
    if (ps.length >= c.seats) throw new E("full", 409);
    await x("INSERT INTO campaign_players (campaign_id, user_id, joined_at) VALUES ($1,$2,$3)", [id, u.id, Date.now()]);
    return { ok: true, nick: u.nick };
  });
}
const CAMP = {
  async "camp-add"(b, user) { await campMine(b.id, user); return campAdd(b.id, b.nick); },
  async camp(b, user, prof) {
    needProfile(prof);
    const c = cleanCamp(b.camp), now = Date.now();
    if (c.title.length < 2) throw new E("name");
    if (!c.start) throw new E("date");
    const g = c.gameId && (await q("SELECT kind FROM games WHERE id = $1", [c.gameId]))[0];
    if (!g || g.kind !== "rpg") throw new E("campgame");
    if (c.placeId && !(await q("SELECT 1 FROM places WHERE id = $1", [c.placeId])).length) c.placeId = null;
    const vals = [c.gameId, c.title, c.pitch, c.safety, c.level, c.lang, c.seats, c.recruiting, c.everyWeeks, c.start, c.startT, c.endT, c.sessions, c.placeId, c.location, c.status, now];
    if (b.camp && b.camp.id) {
      await campMine(b.camp.id, user);
      const { n } = (await q("SELECT count(*)::int AS n FROM campaign_players WHERE campaign_id = $1", [b.camp.id]))[0];
      if (c.seats < n) throw new E("campseats", 409, { n });
      await q(`UPDATE campaigns SET game_id=$2, title=$3, pitch=$4, safety=$5, level=$6, lang=$7, seats=$8, recruiting=$9, every_weeks=$10,
               start_date=$11, start_t=$12, end_t=$13, sessions=$14, place_id=$15, location=$16, status=$17, updated_at=$18 WHERE id=$1`, [b.camp.id, ...vals]);
      return { id: b.camp.id };
    }
    const id = uid();
    await q(`INSERT INTO campaigns (id, game_id, title, pitch, safety, level, lang, seats, recruiting, every_weeks, start_date, start_t, end_t, sessions,
             place_id, location, status, created_at, updated_at, gm_user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$18,$19)`,
      [id, ...vals, user.id]);
    return { id, created: true };
  },
  async "camp-join"(b, user, prof) {
    needProfile(prof);
    return tx(async (x) => {
      if (!okId(b.id)) throw new E("notfound", 404);
      const c = (await x("SELECT * FROM campaigns WHERE id = $1 FOR UPDATE", [b.id]))[0];
      if (!c) throw new E("notfound", 404);
      if (c.gm_user_id === user.id) throw new E("campgm", 409);
      const ps = await x("SELECT user_id FROM campaign_players WHERE campaign_id = $1", [b.id]);
      if (ps.some((p) => p.user_id === user.id)) return { ok: true };
      if (c.status !== "active" || !c.recruiting) throw new E("campclosed", 409);
      if (ps.length >= c.seats) throw new E("full", 409);
      await x("INSERT INTO campaign_players (campaign_id, user_id, joined_at) VALUES ($1,$2,$3)", [b.id, user.id, Date.now()]);
      return { ok: true };
    });
  },
  async "camp-leave"(b, user) {
    if (!okId(b.id)) throw new E("notfound", 404);
    await q("DELETE FROM campaign_players WHERE campaign_id = $1 AND user_id = $2", [b.id, user.id]);
    return { ok: true };
  },
  async "camp-kick"(b, user) {
    await campMine(b.id, user);
    await q("DELETE FROM campaign_players WHERE campaign_id = $1 AND user_id = $2", [b.id, str(b.userId, 80)]);
    return { ok: true };
  },
  async "camp-skip"(b, user) {
    await campMine(b.id, user);
    if (!DATE.test(String(b.day || ""))) throw new E("date");
    if (b.on === false) await q("DELETE FROM campaign_skips WHERE campaign_id = $1 AND day = $2", [b.id, b.day]);
    else await q("INSERT INTO campaign_skips (campaign_id, day) VALUES ($1,$2) ON CONFLICT DO NOTHING", [b.id, b.day]);
    return { ok: true };
  },
  async "camp-move"(b, user) {
    const c = await campMine(b.id, user);
    if (!DATE.test(String(b.day || ""))) throw new E("date");
    if (b.reset) { await q("DELETE FROM campaign_moves WHERE campaign_id = $1 AND day = $2", [b.id, b.day]); return { ok: true }; }
    if (!DATE.test(String(b.newDay || ""))) throw new E("date");
    await q(`INSERT INTO campaign_moves (campaign_id, day, new_day, start_t, end_t, note) VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (campaign_id, day) DO UPDATE SET new_day = EXCLUDED.new_day, start_t = EXCLUDED.start_t, end_t = EXCLUDED.end_t, note = EXCLUDED.note`,
      [b.id, b.day, b.newDay, tm(b.startT, c.start_t), tm(b.endT, c.end_t), str(b.note, 200)]);
    return { ok: true };
  },
  async "camp-rate"(b, user, prof) {
    needProfile(prof);
    if (!okId(b.id) || !DATE.test(String(b.day || ""))) throw new E("date");
    const c = (await q("SELECT * FROM campaigns WHERE id = $1", [b.id]))[0];
    if (!c) throw new E("notfound", 404);
    if (!(await q("SELECT 1 FROM campaign_players WHERE campaign_id = $1 AND user_id = $2", [b.id, user.id])).length) throw new E("forbidden", 403);
    if (b.remove) { await q("DELETE FROM campaign_ratings WHERE campaign_id = $1 AND day = $2 AND user_id = $3", [b.id, b.day, user.id]); return { ok: true }; }
    // La fecha tiene que ser una sesión de la campaña, no cancelada y ya jugada (o de hoy, ya terminada).
    const diff = Math.round((Date.parse(b.day + "T12:00:00Z") - Date.parse(c.start_date + "T12:00:00Z")) / 864e5);
    if (diff < 0 || diff % (7 * c.every_weeks)) throw new E("date");
    if ((await q("SELECT 1 FROM campaign_skips WHERE campaign_id = $1 AND day = $2", [b.id, b.day])).length) throw new E("date");
    const mv = (await q("SELECT new_day, end_t FROM campaign_moves WHERE campaign_id = $1 AND day = $2", [b.id, b.day]))[0];
    const when = mv ? mv.new_day : b.day, endT = mv ? mv.end_t : c.end_t, today = todayWaw();
    const nowT = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    if (when > today || (when === today && nowT < endT)) throw new E("notyet", 409);
    const stars = int(b.stars, 1, 5, null);
    if (!stars) throw new E("stars");
    await q(`INSERT INTO campaign_ratings (campaign_id, day, user_id, stars, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (campaign_id, day, user_id) DO UPDATE SET stars = EXCLUDED.stars, comment = EXCLUDED.comment`,
      [b.id, b.day, user.id, stars, str(b.comment, 500), Date.now()]);
    return { ok: true };
  },
  async "camp-del"(b, user) {
    await campMine(b.id, user);
    await q("DELETE FROM campaigns WHERE id = $1", [b.id]);
    return { ok: true };
  },
};

const ME = {
  ...CAMP,
  async meeple(b,user,prof) {
    needProfile(prof);
    const m=b.meeple;
    if (!m || !styles.includes(m.style) || (m.face!==undefined && !faces.includes(m.face))
      || !["none","etiqueta","escudo","comic","neon","corazon"].includes(m.badge)
      || typeof m.tint!=="string" || !/^#[0-9a-f]{6}$/i.test(m.tint)) throw new E("invalid");
    const look={style:m.style,tint:m.tint,badge:m.badge};
    if (typeof m.text==="string") look.text=cleanText(m.text);
    else if (m.text===undefined && ["name","initials"].includes(m.mode)) {
      Object.assign(look,{mode:m.mode,name:cleanText(m.name),initials:cleanText(m.initials,3)});
    } else throw new E("invalid");
    if (m.face!==undefined) look.face=m.face;
    await q("UPDATE users SET meeple=$2::jsonb, updated_at=$3 WHERE id=$1",[user.id, JSON.stringify(look),Date.now()]);
    return {ok:true};
  },
  async nick(b, user, prof) {
    const nick = str(b.nick, 30), key = nrm(nick);
    if (key.length < 2 || !/^[\p{L}\p{N} ._-]+$/u.test(nick)) throw new E("nickbad");
    if (await nickReserved(key, user.id)) throw new E("nicktaken", 409);
    const now = Date.now();
    return tx(async (x) => {
      if (!prof) {
        await x("INSERT INTO users (id, nick, nick_key, created_at, updated_at) VALUES ($1,$2,$3,$4,$4)", [user.id, nick, key, now]);
        // Reclama lo que ya existía con ese apodo como invitado: mesas, valoraciones y juegos.
        await x("UPDATE players SET user_id = $1, guest = false, name = $2 WHERE name_key = $3 AND user_id IS NULL AND NOT anon", [user.id, nick, key]);
        const rv = await x("SELECT id, author FROM reviews WHERE user_id IS NULL AND guest = true");
        for (const r of rv) if (nrm(r.author) === key) await x("UPDATE reviews SET user_id = $1, author = $2, guest = false WHERE id = $3", [user.id, nick, r.id]);
        const gs = await x("SELECT id, owner FROM games WHERE owner_user_id IS NULL");
        for (const g of gs) if (nrm(g.owner) === key) await x("UPDATE games SET owner_user_id = $1, owner = $2 WHERE id = $3", [user.id, nick, g.id]);
        await x("UPDATE requests SET user_id = $1 WHERE name_key = $2 AND user_id IS NULL", [user.id, key]);
        const evs = await x("SELECT id, organizer FROM events WHERE host_user_id IS NULL");
        for (const ev of evs) if (nrm(ev.organizer) === key) await x("UPDATE events SET host_user_id = $1, organizer = $2 WHERE id = $3", [user.id, nick, ev.id]);
        return { nick, created: true };
      }
      await x("UPDATE users SET nick = $2, nick_key = $3, updated_at = $4 WHERE id = $1", [user.id, nick, key, now]);
      try {
        await x("UPDATE players SET name = $2, name_key = $3 WHERE user_id = $1", [user.id, nick, key]);
      } catch (e) { if (e && e.code === "23505") throw new E("nickconflict", 409); throw e; }
      await x("UPDATE games SET owner = $2 WHERE owner_user_id = $1", [user.id, nick]);
      await x("UPDATE event_tables SET owner = $2 WHERE owner_user_id = $1", [user.id, nick]);
      await x("UPDATE events SET organizer = $2 WHERE host_user_id = $1", [user.id, nick]);
      await x("UPDATE reviews SET author = $2 WHERE user_id = $1", [user.id, nick]);
      await x("UPDATE requests SET name = $2, name_key = $3 WHERE user_id = $1", [user.id, nick, key]);
      return { nick, created: false };
    });
  },
  async settings(b, user, prof) {
    needProfile(prof);
    await q("UPDATE users SET in_ranking = $2, updated_at = $3 WHERE id = $1", [user.id, !!b.inRanking, Date.now()]);
    return { ok: true };
  },
  async avatar(b, user, prof) {
    needProfile(prof);
    const v = b.preset ? (AVATARS.includes(b.preset) ? "/avatars/" + b.preset + ".svg" : null) : "";
    if (v === null) throw new E("bad");
    await q("UPDATE users SET avatar = $2, updated_at = $3 WHERE id = $1", [user.id, v, Date.now()]);
    await dropImg(prof.avatar);
    return { avatar: v };
  },
  async result(b,user,prof) {
    needProfile(prof);
    return results.personal(b,user,true);
  },
  async "stats-delete"(b, user, prof) {
    needProfile(prof);
    await tx((x) => anonymizePast(x, user.id));
    return { ok: true };
  },
  async delete(b, user, prof) {
    if (prof) await dropImg(prof.avatar);
    const myCovers = await q("SELECT cover FROM games WHERE owner_user_id = $1 AND src <> 'excel'", [user.id]);
    for (const g of myCovers) await dropImg(g.cover);
    await tx(async (x) => {
      await anonymizePast(x, user.id);
      await x("DELETE FROM players WHERE user_id = $1", [user.id]);            // plazas en eventos futuros
      await x("DELETE FROM requests WHERE user_id = $1 AND status = 'pending'", [user.id]);
      await x("UPDATE requests SET user_id = NULL WHERE user_id = $1", [user.id]);
      // Los juegos que añadió se van con él/ella; los del Excel del grupo se quedan, sin dueño vinculado.
      await x("DELETE FROM games WHERE owner_user_id = $1 AND src <> 'excel'", [user.id]);
      await x("UPDATE games SET owner_user_id = NULL WHERE owner_user_id = $1", [user.id]);
      await x("DELETE FROM users WHERE id = $1", [user.id]);
    });
    let identityDeleted = true;
    try { if (!globalThis.__IBG_TEST_USER__) await identityAdmin.deleteUser(user.id); } catch (e) { identityDeleted = false; console.error("identity delete", e); }
    return { ok: true, identityDeleted };
  },
  async "game-save"(b, user, prof) {
    needProfile(prof);
    const id = okId(b.game?.id) ? b.game.id : null;
    if (id) {
      const g = (await q("SELECT owner, owner_user_id FROM games WHERE id = $1", [id]))[0];
      if (g && !ownsGame(g, user, prof)) throw new E("forbidden", 403);
    }
    const r = await ADMIN["game.save"]({ game: { ...b.game, owner: prof.nick } });
    await q("UPDATE games SET owner_user_id = $2, owner = $3 WHERE id = $1", [r.id, user.id, prof.nick]);
    if (!id) await q("UPDATE games SET status = 'pending' WHERE id = $1", [r.id]);
    r.pending = !id || (await q("SELECT status FROM games WHERE id = $1", [r.id]))[0]?.status === "pending";
    return r;
  },
  // Un usuario trae uno de sus juegos: mesa nueva con ese juego y, si aún no tiene plaza en el evento, se le sienta.
  async bring(b, user, prof) {
    needProfile(prof);
    return tx(async (x) => {
      const ev = (await x("SELECT * FROM events WHERE id = $1 AND status = 'approved' FOR UPDATE", [b.eventId]))[0];
      if (!ev) throw new E("notfound", 404);
      if (eventEnded(ev.date,ev.end_t)) throw new E("past");
      const g = (await x("SELECT * FROM games WHERE id = $1", [b.gameId]))[0];
      if (!ownsGame(g, user, prof)) throw new E("forbidden", 403);
      if (!g.owner_user_id) await x("UPDATE games SET owner_user_id = $2 WHERE id = $1 AND owner_user_id IS NULL", [g.id, user.id]);
      await checkAvailable(x, ev.id, [g.id]);
      if (g.status === "pending") return pendingBring(x, ev, g, prof.nick, prof, b.expIds);
      const { id: tid, n } = await placeGame(x, ev, { gameId: g.id, owner: prof.nick, min: Math.min(g.min_p || 2, 12), max: Math.min(g.max_p || 4, 12), cx: g.cx, rules: prof.nick, expIds: b.expIds });
      const seated = (await x("SELECT 1 FROM players WHERE event_id = $1 AND user_id = $2", [ev.id, user.id])).length > 0;
      if (!seated) await x("INSERT INTO players (id, table_id, event_id, name, name_key, guest, user_id, created_at) VALUES ($1,$2,$3,$4,$5,false,$6,$7) ON CONFLICT DO NOTHING",
        [uid(), tid, ev.id, prof.nick, nrm(prof.nick), user.id, Date.now()]);
      return { n, seated: !seated };
    });
  },
  async "game-delete"(b, user, prof) {
    needProfile(prof);
    const g = (await q("SELECT owner, owner_user_id FROM games WHERE id = $1", [b.id]))[0];
    if (!ownsGame(g, user, prof)) throw new E("forbidden", 403);
    await q("DELETE FROM games WHERE id = $1", [b.id]);
    return { ok: true };
  },
};

// ───────────── BoardGameGeek (XML API2) ─────────────
const BGG = "https://boardgamegeek.com/xmlapi2/";
const xmlDecode = (s) => String(s ?? "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attr = (tag, name) => { const m = tag.match(new RegExp("\\b" + name + '="([^"]*)"')); return m ? xmlDecode(m[1]) : null; };

// Caché en memoria de la instancia (BGG pide cachear y minimizar peticiones).
const BGG_CACHE = new Map(), BGG_TTL = 6 * 3600e3;
async function bggFetch(path) {
  const hit = BGG_CACHE.get(path);
  if (hit && Date.now() - hit.t < BGG_TTL) return hit.x;
  const x = await bggFetchRaw(path);
  if (BGG_CACHE.size > 300) BGG_CACHE.delete(BGG_CACHE.keys().next().value);
  BGG_CACHE.set(path, { t: Date.now(), x });
  return x;
}
async function bggFetchRaw(path) {
  const token = env("BGG_TOKEN");
  if (!token) throw new E("bggtoken", 503);
  const r = await fetch(BGG + path, { headers: { Authorization: "Bearer " + token, Accept: "application/xml" } });
  if (r.status === 401 || r.status === 403) throw new E("bggtoken", 503);
  if (r.status === 429) throw new E("bggbusy", 429);
  if (!r.ok) throw new E("bgg", 502);
  return r.text();
}
async function bggThings(ids) {
  const xml = await bggFetch("thing?stats=1&id=" + ids.slice(0, 20).join(","));
  const out = {};
  for (const m of xml.matchAll(/<item\b([^>]*)>([\s\S]*?)<\/item>/g)) { const id = +attr(m[1], "id"); if (id) out[id] = parseThing(id, m[2]); }
  return out;
}
// Enlaces de expansión de los juegos base (id de BGG → [{ id, name }]).
async function bggExpLinks(ids) {
  const xml = await bggFetch("thing?id=" + ids.slice(0, 20).join(","));
  const out = {};
  for (const m of xml.matchAll(/<item\b([^>]*)>([\s\S]*?)<\/item>/g)) {
    const id = +attr(m[1], "id");
    if (!id) continue;
    out[id] = [...m[2].matchAll(/<link\b[^>]*>/g)].map((l) => l[0])
      .filter((l) => attr(l, "type") === "boardgameexpansion" && attr(l, "inbound") !== "true")
      .map((l) => ({ id: +attr(l, "id"), name: attr(l, "value") }));
  }
  return out;
}
const expKey = (s) => nrm(String(s).replace(/^.*[:–—]\s*/, "")).replace(/^the /, "");
async function bggSearch(qs, exact) {
  const query = str(qs, 80);
  if (query.length < 2) return { items: [] };
  const xml = await bggFetch("search?type=boardgame,boardgameexpansion" + (exact ? "&exact=1" : "") + "&query=" + encodeURIComponent(query));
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
  return parseThing(n, item[1]);
}
// Convierte un <item> de la API XML2 en los datos que usa el portal.
function parseThing(n, body) {
  const one = (tag) => { const m = body.match(new RegExp("<" + tag + "\\b[^>]*>")); return m ? attr(m[0], "value") : null; };
  const txt = (tag) => { const m = body.match(new RegExp("<" + tag + ">([\\s\\S]*?)</" + tag + ">")); return m ? xmlDecode(m[1]).trim() : ""; };
  const primary = body.match(/<name\b[^>]*type="primary"[^>]*>/);
  const weight = one("averageweight"), avg = one("average"), votes = one("usersrated");
  // Encuesta de número de jugadores recomendado
  const poll = [];
  const pm = body.match(/<poll\b[^>]*name="suggested_numplayers"[^>]*>([\s\S]*?)<\/poll>/);
  if (pm) for (const r of pm[1].matchAll(/<results\b([^>]*)>([\s\S]*?)<\/results>/g)) {
    const np = attr(r[1], "numplayers"), v = {};
    for (const x of r[2].matchAll(/<result\b([^>]*)\/?>/g)) v[attr(x[1], "value")] = +attr(x[1], "numvotes") || 0;
    const best = v["Best"] || 0, rec = v["Recommended"] || 0, not = v["Not Recommended"] || 0;
    if (np) poll.push({ n: np, best, rec, not });
  }
  const desc = txt("description").replace(/<[^>]+>/g, "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const mechanics=Array.from(body.matchAll(/<link\b[^>]*>/g),m=>m[0])
    .filter(tag=>attr(tag,'type')==='boardgamemechanic').map(tag=>attr(tag,'value'));
  return {
    id: n, name: primary ? attr(primary[0], "value") : "", year: +one("yearpublished") || null,
    scoringSuggestion:suggestion(mechanics),
    min: +one("minplayers") || null, max: +one("maxplayers") || null,
    playtime: +one("playingtime") || null, playMin: +one("minplaytime") || null, playMax: +one("maxplaytime") || null,
    weight: weight && +weight > 0 ? Math.round(+weight * 100) / 100 : null,
    rating: avg && +avg > 0 ? Math.round(+avg * 100) / 100 : null, votes: +votes || 0,
    poll: poll.some((p) => p.best + p.rec + p.not > 0) ? poll : null,
    description: desc.length > 2000 ? desc.slice(0, 1990).replace(/\s+\S*$/, "") + "…" : desc,
    thumbnail: txt("thumbnail"), image: txt("image"), url: "https://boardgamegeek.com/boardgame/" + n,
  };
}

// ───────────── router ─────────────
export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  try {
    if (req.method === "GET") {
      if (path === "state") {
        const user = await currentUser(req);
        const prof = await profile(user);
        return json(await state(req, user, prof, !!roleOf(prof, user)));
      }
      if (path.startsWith("img/")) return await serveImg(path.slice(4));
      if (path === "bgg/search") return json(await bggSearch(url.searchParams.get("q")));
      if (path === "bgg/thing") return json(await bggThing(url.searchParams.get("id")));
      return json({ error: "notfound" }, 404);
    }
    if (req.method !== "POST") return json({ error: "method" }, 405);
    if (!originOk(req)) return json({ error: "forbidden" }, 403);
    const user = await currentUser(req), prof = await profile(user), role = roleOf(prof, user), staff = !!role;
    // Una cuenta baneada no puede usar nada salvo borrar su propia cuenta (derecho a eliminar sus datos).
    if (prof && prof.status === "banned" && path !== "me/delete") return json({ error: "banned" }, 403);
    if (prof && prof.must_change_pw && path !== "me/pw-done" && path !== "me/delete") return json({ error: "mustpw" }, 403);
    if (prof && prof.status === "blocked" && CREATES.has(path) && !(path === "me/camp" || path === "me/game-save")) return json({ error: "blocked" }, 403);
    if (path === "upload") return json(await upload(req, url, user, prof, staff));
    let b;
    try { b = await req.json(); } catch { return json({ error: "json" }, 400); }
    if (!b || typeof b !== "object") return json({ error: "json" }, 400);
    if (["join", "request", "review", "bring", "me/bring", "me/result", "rate-night"].includes(path) && b.eventId) await evGuard(req, user, b.eventId, staff);
    switch (path) {
      case "table/round":
      case "table/result":
        if(!okId(b.eventId)||!okId(b.tableId))throw new E("invalid");
        await evGuard(req,user,b.eventId,staff);
        return json(await (path==="table/round"?results.saveRound(b,user,prof,staff):results.personal(b,user)));
      case "poll/start":
      case "poll/vote":
      case "poll/close":
        if (!okId(b.eventId)) throw new E("invalid");
        if (path==="poll/start") return json(await startPoll(b,user,prof,staff,req));
        await evGuard(req,user,b.eventId,staff);
        return json(await pollAction(path,b,user,prof,staff));
      case "table/create":
      case "table/games":
      case "table/remove": {
        needProfile(prof);
        await evGuard(req, user, b.eventId, staff);
        return json(await manageTable(path, b, user, prof, staff));
      }
      case "unlock": return json(await unlock(b));
      case "join": return json(await join(b, user, prof));
      case "leave": return json(await leave(b, staff, user));
      case "request": return json(await request(b, user, prof));
      case "review":
        if(!okId(b.playerId)||!okId(b.tableId)||!b.stars)throw new E("forbidden",403);
        return json(await results.personal({eventId:b.eventId,tableId:b.tableId,playerId:b.playerId,token:b.token,
          games:[{gameId:b.gameId,stars:b.stars,text:b.text}]},user));
      case "bring": return json(await bringOwn(b, user, prof));
      case "propose": return json(await propose(b, user, prof));
      case "rate-night": return json(await rateNight(b, user));
      case "admin": {
        if (!staff) return json({ error: "forbidden" }, 401);
        const fn = ADMIN[b.action];
        if (!fn) return json({ error: "action" }, 400);
        if (role !== "main") {
          if (MAIN_ONLY.has(b.action)) return json({ error: "forbidden" }, 403);
          // Un Event Admin solo edita o borra los eventos que creó o que organiza con su cuenta.
          if (b.action === "event.update" || b.action === "event.delete") {
            const id = b.action === "event.update" ? b.id ?? b.event?.id : b.id;
            const e = okId(id) && (await q("SELECT creator_user_id, host_user_id, status FROM events WHERE id = $1", [id]))[0];
            // Las propuestas pendientes sí las puede retocar antes de aprobarlas.
            const pendingEdit = e && e.status === "pending" && b.action === "event.update";
            if (!e || (!pendingEdit && e.creator_user_id !== user.id && e.host_user_id !== user.id)) return json({ error: "notyours" }, 403);
          }
        }
        return json(await fn(b, { user, prof, role }));
      }
    }
    if (path.startsWith("me/")) {
      if (!user) return json({ error: "needlogin" }, 401);
      // Bloqueo: no puede crear campañas ni juegos nuevos (sí editar lo que ya tenía).
      if (prof && prof.status === "blocked" && (path === "me/camp" ? !b.camp?.id : path === "me/game-save" ? !b.game?.id : false)) return json({ error: "blocked" }, 403);
      if (path === "me/pw-done") { await q("UPDATE users SET must_change_pw = false WHERE id = $1", [user.id]); return json({ ok: true }); }
      const fn = ME[path.slice(3)];
      if (!fn) return json({ error: "notfound" }, 404);
      return json(await fn(b, user, prof));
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
