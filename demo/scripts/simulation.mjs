export function simulation(catalog,randomUUID){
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
  if (path === '/api/table/append') {
    const table=tables.find(t=>t.id===tableId);
    if(!table)return send(404,{error:'notfound'});
    const ids=[...(table.gameIds||[table.gameId]),...gameIds];
    if(ids.length>3)return send(409,{error:'full'});
    table.gameIds=ids;
    return send(200,{tableId});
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
return {state,editTable,register,tokens};
}

