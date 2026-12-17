// Demo aislada. Reiniciar el proceso restablece las plazas de ejemplo.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const port = Number(process.env.PREVIEW_PORT || 8897);
const origin = 'http://127.0.0.1:' + port;
const root = fileURLToPath(new URL('../public/', import.meta.url));
const shared = fileURLToPath(new URL('../../public/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif',
};

const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const games = catalog.map(g => ({
  owner: 'Pedro', kind: 'board', status: 'approved', exps: [], min: 2, max: 6,
  ...g, cover: g.cover || g.image || '', image: g.image || g.cover || '',
}));
const dixit = games.find(g => g.id === 'idmxp4pbjsf0732afa');
if (!dixit) throw new Error('Falta Dixit en catalog.json');
const party = ['Codenames: Pictures', 'Exploding Kittens', 'Love Letter'].map(name => {
  const game = games.find(g => g.name.trim().toLowerCase() === name.toLowerCase());
  if (!game) throw new Error('Falta ' + name + ' en catalog.json');
  return game;
});
const names = [['Ana', 'Leo', 'Jan', 'Ola'], ['Marta', 'Pablo', 'Zofia']];
const tables = [dixit, party[0]].map((game, i) => ({
  id: 't' + (i + 1), n: i + 1, gameId: game.id, owner: game.owner,
  min: game.min, max: 6, cx: game.cx, start: '19:00', end: '22:00',
  rules: names[i][0], expIds: [],
  players: names[i].map((name, j) => ({ id: 'p' + i + j, name, member: true })),
}));
tables[1].gameIds = party.map(g => g.id);
const event = {
  id: 'demo', title: 'Noche de juegos · Demo local', organizer: 'Pedro', placeId: 'wro',
  date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(Date.now() + 2 * 86400000),
  start: '19:00', end: '22:00', status: 'approved', maxTables: 3, tables, requests: [],
};
const state = {
  games, places: [{ id: 'wro', name: 'Wrocław', city: 'Wrocław' }], events: [event],
  reviews: [], campaigns: [], me: null, portal: { mode: 'off' },
};
const tokens = new Map();
const key = name => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function editTable(path, { eventId, gameIds, tableId }, send) {
  if (eventId !== event.id) return send(404, { error: 'notfound' });
  if (path === '/api/table/remove') {
    const index = tables.findIndex(t => t.id === tableId);
    if (index < 0) return send(404, { error: 'notfound' });
    const table = tables[index];
    if (!table.demoCreated || table.players.length) return send(403, { error: 'forbidden' });
    tables.splice(index, 1);
    return send(200, { ok: true });
  }
  if (!Array.isArray(gameIds) || gameIds.length < 1 || gameIds.length > 3) {
    return send(400, { error: 'invalid' });
  }
  const selected = gameIds.map(id => games.find(g => g.id === id));
  if (selected.some(g => !g)) return send(400, { error: 'invalid' });
  const used = new Set(tables.flatMap(t => t.gameIds || [t.gameId]));
  if (new Set(gameIds).size !== gameIds.length || gameIds.some(id => used.has(id))) {
    return send(409, { error: 'inevent' });
  }
  if (tables.length >= event.maxTables) return send(409, { error: 'notables' });
  const game = selected[0];
  const id = randomUUID();
  tables.push({
    id, n: tables.length + 1, demoCreated: true, gameIds, gameId: game.id,
    min: game.min, max: game.max, cx: game.cx, owner: game.owner,
    start: event.start, end: event.end, rules: '', expIds: [], players: [],
  });
  return send(200, { tableId: id });
}

function register(path, body, send) {
  if (path === '/api/join') {
    const table = tables.find(t => t.id === body.tableId);
    if (body.eventId !== event.id || !table) return send(404, { error: 'notfound' });
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 30) : '';
    if (key(name).length < 2) return send(400, { error: 'name' });
    const taken = tables.find(t => t.players.some(p => key(p.name) === key(name)));
    if (taken) return send(409, { error: 'already', n: taken.n });
    if (table.players.length >= table.max) return send(409, { error: 'full' });
    const playerId = randomUUID(), token = randomUUID();
    table.players.push({ id: playerId, name, guest: true, member: false });
    tokens.set(playerId, token);
    return send(200, { playerId, token, n: table.n });
  }
  const table = tables.find(t => t.players.some(p => p.id === body.playerId));
  if (!table) return send(404, { error: 'notfound' });
  if (!body.token || tokens.get(body.playerId) !== body.token) return send(403, { error: 'forbidden' });
  table.players = table.players.filter(p => p.id !== body.playerId);
  tokens.delete(body.playerId);
  return send(200, { ok: true, n: table.n });
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const send = (status, data) => res.writeHead(status, { 'Content-Type': types['.json'] }).end(JSON.stringify(data));
  try {
    if (req.headers.host !== '127.0.0.1:' + port) return send(403, { error: 'forbidden' });
    const path = decodeURIComponent(new URL(req.url, origin).pathname);
    if (req.method === 'GET' && path === '/api/state') return send(200, state);
    if (req.method === 'POST' && ['/api/join', '/api/leave', '/api/table/create', '/api/table/remove'].includes(path)) {
      if (req.headers.origin && req.headers.origin !== origin) return send(403, { error: 'forbidden' });
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return send(413, { error: 'size' });
      }
      const handle = path.startsWith('/api/table/') ? editTable : register;
      return handle(path, JSON.parse(raw) || {}, send);
    }
    const file = path === '/' ? 'index.html' : path.slice(1);
    const mime = types[extname(file)];
    if (!['GET', 'HEAD'].includes(req.method) || !mime || !/^[\p{L}\p{N}_. /()-]+$/u.test(file) || file.includes('..')) {
      return send(404, { error: 'notfound' });
    }
    const base = /^(assets|avatars|fonts|hq|vendor)\//.test(file) ? shared : root;
    const contents = await readFile(join(base, file));
    res.writeHead(200, { 'Content-Type': mime }).end(contents);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof URIError) return send(400, { error: 'invalid' });
    send(404, { error: 'notfound' });
  }
});

const launch = process.argv.includes('--open') && process.platform === 'win32';
function openPage() {
  execFile('explorer.exe', [origin + '/#mesas'], () => {});
}
server.on('error', async error => {
  if (launch && error.code === 'EADDRINUSE') {
    const data = await fetch(origin + '/api/state', { signal: AbortSignal.timeout(2000) })
      .then(res => res.json()).catch(() => null);
    if (data?.events?.[0]?.id === event.id) return openPage();
  }
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log('Demo local en ' + origin + '  (Ctrl+C para cerrar)');
  if (launch) openPage();
});
