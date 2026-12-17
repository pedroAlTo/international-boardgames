export function tableActions(event,games,tokens,randomUUID){
const tables = event.tables;
const key = name => String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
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
    id, n: Math.max(0,...tables.map(t=>t.n)) + 1, demoCreated: true, gameIds, gameId: game.id,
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
return {editTable,register,tokens};
}

