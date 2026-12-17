import {tableActions} from './table-actions.mjs';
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
return {state,...tableActions(event,games,tokens,randomUUID)};
}
