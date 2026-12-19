import { test, before, after } from 'node:test';
import { createHash } from 'node:crypto';
import { classify, suggestion } from '../netlify/lib/results.mjs';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { PGlite } from '@electric-sql/pglite';
import api from '../netlify/functions/api.mjs';
import { coverImage, coverUrls, tableBoxes } from '../public/mesa/portadas.js';
import { styles, stickerText } from '../public/mesa/opciones.js';
import { outfit } from '../public/mesa/vestuario.js';
import { lineup, crossingLanes, boxOrder } from '../public/mesa/reparto.js';
import { cards } from '../public/faq/preguntas.js';

const db = new PGlite();
const origin = 'http://localhost:8888';
let actor;
async function call(path, body, who, expected = 200) {
  actor = who ? { id: who, roles: who === 'admin' ? ['Main Admin'] : [] } : null;
  const response = await api(new Request(origin + '/api/' + path, {
    method: body ? 'POST' : 'GET', headers: { origin, 'content-type': 'application/json' },
    body: body && JSON.stringify(body)
  }));
  const result = await response.json();
  assert.equal(response.status,expected,path+' '+JSON.stringify(result.error));
  return result;
}
const tables = async who => (await call('state',null,who)).events.find(e=>e.id==='test-night').tables;
const eventId = 'test-night';
before(async()=>{
  globalThis.__IBG_DB__ = {pool: {query: db.query.bind(db), connect: async()=>({query: db.query.bind(db),release(){}})}};
  globalThis.__IBG_TEST_USER__ = ()=>actor;
  const dir = new URL('../netlify/database/migrations/', import.meta.url);
  for (const file of (await readdir(dir)).filter(f=>f.endsWith('.sql')).sort()) {
    if(file.endsWith('table_games.sql')){
      await db.exec(`
        INSERT INTO users (id,nick,nick_key,created_at,updated_at) VALUES
          ('admin','Director','director',0,0),('owner','Owner','owner',0,0),('guest','Other','other',0,0),('org','Organizer','organizer',0,0);
        UPDATE users SET role='event' WHERE id='org';
        INSERT INTO events (id,date,organizer,max_tables,created_at,updated_at) VALUES ('test-night','2099-12-01','Organizer',8,0,0);
        INSERT INTO games (id,name,min_p,max_p,created_at,updated_at) SELECT 'test-'||i,'Game '||i,2,6,0,0 FROM generate_series(0,40) i;
        INSERT INTO event_tables (id,event_id,n,game_id,owner) VALUES ('existing','test-night',1,'test-0','Owner'),('unowned','test-night',2,'test-40','');
      `);
    }
    if(file.endsWith('default_ranking.sql')){
      await db.exec(`
        INSERT INTO users (id,nick,nick_key,in_ranking,created_at,updated_at)
          VALUES ('rank-old','Luna','luna',false,0,0), ('rank-on','Sol','sol',true,0,0);
        INSERT INTO events (id,date,organizer,max_tables,created_at,updated_at)
          VALUES ('rank-night','2022-01-02','Host',2,0,0);
        INSERT INTO event_tables (id,event_id,n,game_id) VALUES ('rank-table','rank-night',1,'test-39');
        INSERT INTO players (id,table_id,event_id,name,name_key,user_id,guest,rating,rating_note,note_status,created_at)
          VALUES ('l','rank-table','rank-night','Luna','luna','rank-old',false,4,'Old note','approved',0),
                 ('s','rank-table','rank-night','Sol','sol','rank-on',false,3,'Public','approved',1),
                 ('r','rank-table','rank-night','Reserva','reserva',null,true,5,'','',2);
        INSERT INTO table_rounds (id,table_id,game_id,game_name,n,scoring)
          VALUES ('rank-round','rank-table','test-39','Test',1,'rank');
        INSERT INTO round_entries (round_id,player_id,pos) VALUES ('rank-round','l',1),('rank-round','s',null);
        INSERT INTO reviews (id,event_id,game_id,player_id,user_id,stars,author,body,created_at)
          VALUES ('rank-review','rank-night','test-39','l','rank-old',5,'Luna','Private vote',0);
      `);
    }
    await db.exec(await readFile(new URL(file,dir),'utf8'));
  }
});
after(async()=>{ await db.close(); delete globalThis.__IBG_DB__;delete globalThis.__IBG_TEST_USER__; });

test('La bienvenida se ve una vez por navegador y el registro acompaña solo a los invitados',async()=>{
  const store=new Map(),fab={querySelector:()=>({})};
  const dialog={
    open:false,addEventListener(){},showModal(){this.open=true;},close(){this.open=false;},
    querySelector:()=>({setAttribute(){}}),querySelectorAll:()=>[]
  };
  const ui={
    document:{querySelector:s=>s==='#welcome'?dialog:fab},
    matchMedia:()=>({matches:true})
  };
  runInNewContext(await readFile(new URL('../public/mesa/bienvenida.js',import.meta.url),'utf8'),ui);
  const visit=()=>ui.createWelcome({
    lang:()=>'en',t:k=>k,lsGet:key=>store.get(key),lsSet:(key,value)=>store.set(key,value)
  });
  const guest=visit();
  guest.update(false,false);
  assert.equal(fab.hidden,true);
  guest.update(true,false);
  guest.show();
  assert.equal(dialog.open,true);
  guest.close();
  guest.show();
  visit().show();
  assert.equal(dialog.open,false);
  assert.equal(fab.hidden,false);
  store.clear();
  const member=visit();
  member.update(true,true);
  assert.equal(fab.hidden,true);
  member.update(true,false);
  member.show();
  assert.equal(dialog.open,false);
  assert.equal(fab.hidden,false);
});

// Ejercitar el mismo cálculo que usa la página y la exportación, sin montar la interfaz.
const listeners={addEventListener(){}};
runInNewContext(await readFile(new URL('../public/mesa/resultados.js',import.meta.url),'utf8'),
  {window:listeners,document:listeners,IntersectionObserver:class {}});
const {stats}=listeners.createResults({});
const rankingState=async who=>{
  const {events,me,reviews}=await call('state',null,who);
  const night=events.find(e=>e.id==='rank-night');
  return {me,table:night.tables[0],review:reviews.find(r=>r.eventId===night.id),
    ranking:stats([night]),personal:stats([night],true)[0]};
};
test('El ranking activa las cuentas existentes sin publicar la autoría de votos privados anteriores',async()=>{
  const {ranking,review,table}=await rankingState();
  assert.deepEqual(Array.from(ranking,p=>[p.name,p.sessions,p.league]),[['Luna',1,3],['Sol',1,0]]);
  assert.equal(table.players.find(p=>p.id==='l').note,'');
  assert.equal(table.players.find(p=>p.id==='s').note,'Public');
  assert.deepEqual(table.tableVotes.find(v=>v.stars===4),{stars:4});
  assert.deepEqual(table.gameRatings['test-39'].votes,[{stars:5}]);
  assert.equal(review.anonymous,true);
  assert.equal(review.text,'');
});
test('La baja se conserva al editar el perfil, mantiene los resultados propios y se puede revertir',async()=>{
  const id='rank-old';
  assert.equal((await rankingState(id)).me.inRanking,true);
  await call('me/settings',{inRanking:false},id);
  await call('me/nick',{nick:'Luna'},id);
  const mine=await rankingState(id);
  assert.equal(mine.me.inRanking,false);
  assert.equal(mine.personal.league,3);
  for(const who of [null,id,'admin'])assert.equal((await rankingState(who)).ranking.some(p=>p.name==='Luna'),false);
  await call('me/settings',{inRanking:true},id);
  assert.equal((await rankingState()).ranking[0].league,3);
});
test('Una cuenta nueva entra por defecto, pero reservar y valorar la mesa no basta para aparecer',async()=>{
  await call('me/nick',{nick:'Reserva'},'rank-new');
  const initial=await rankingState('rank-new');
  assert.equal(initial.me.inRanking,true);
  assert.equal(initial.personal.sessions,0);
  assert.equal(initial.ranking.some(p=>p.name==='Reserva'),false);
  await call('table/round',{eventId:'rank-night',tableId:'rank-table',gameId:'test-39',previous:1,
    entries:[{playerId:'r'}]},'admin');
  const played=(await rankingState()).ranking.find(p=>p.name==='Reserva');
  assert.equal(played.sessions,1);
  assert.equal(played.league,0);
});

function leagueResults(placements){
  const players=placements.map((_,id)=>({id,name:'Player '+id,inRank:true}));
  const rounds=Array.from({length:Math.max(...placements.map(p=>p.length))},(_,i)=>({
    gameId:'game',entries:players.filter(p=>i<placements[p.id].length)
      .map(p=>({playerId:p.id,place:placements[p.id][i]}))
  }));
  const rows=stats([{date:'2020-01-01',tables:[{players,rounds}]}]);
  const cast=Array.from(rows,r=>({id:r.name,place:r.place,won:r.place===1}));
  return {rows,layout:lineup(cast,{league:true})};
}

test('La liga comparte la plata por puntos aunque haya distinto número de victorias y podios',()=>{
  const {rows,layout}=leagueResults([[1,2,2],[1,3],[2,3,3],[1],[]]);
  assert.deepEqual(Array.from(rows,r=>[r.league,r.place]),[[7,1],[4,2],[4,2],[3,4]]);
  assert.deepEqual(layout.stands.map(s=>s.rank),[2,1]);
  assert.equal(layout.slots.size,4);
  const a=layout.slots.get('Player 1'),b=layout.slots.get('Player 2');
  assert.equal(a.height,b.height);
  assert.notEqual(a.x,b.x);
  assert.equal(layout.slots.get('Player 3').height,0);
  assert.equal(layout.slots.get('Player 3').won,false);
});

test('En la liga saltan todos los primeros y el tercer puesto admite varios meeples',()=>{
  const gold=leagueResults([[1],[1],[2],[3]]);
  assert.deepEqual(Array.from(gold.rows,r=>r.place),[1,1,3,4]);
  assert.deepEqual(gold.layout.stands.map(s=>s.rank),[1,3]);
  assert.equal([...gold.layout.slots.values()].filter(s=>s.won).length,2);
  const bronze=leagueResults([[1],[2],[3],[3],[3],[null]]);
  assert.deepEqual(Array.from(bronze.rows,r=>r.place),[1,2,3,3,3,6]);
  const step=bronze.layout.stands.find(s=>s.rank===3);
  for(const id of [2,3,4]){
    const slot=bronze.layout.slots.get('Player '+id);
    assert.equal(slot.height,step.height);
    assert.ok(Math.abs(slot.x-step.x)<step.width/2);
  }
});

test('Las gradas de la liga conservan a todo el público sin reducir el podio al tamaño de la grada',()=>{
  const {layout}=leagueResults([[1],[2],[3],...Array.from({length:24},()=>[4])]);
  assert.equal(layout.slots.size,27);
  assert.equal(layout.stands.length,3);
  assert.ok(layout.benches.length>0);
  const audience=[...layout.slots.values()].filter(s=>s.z!=null);
  assert.equal(audience.length,24);
  assert.equal(new Set(audience.map(s=>s.x+'/'+s.z)).size,24);
  assert.ok(audience.every(s=>!s.won&&Math.abs(s.x)<7&&s.scale<layout.slots.get('Player 0').scale));
});

test('El podio conserva a toda la mesa, incluidos los que no jugaron esa partida',()=>{
  const players=[1,2,3,4,5,null].map((place,id)=>({id,place,won:place===1}));
  const {slots,stands,center}=lineup(players);
  assert.equal(slots.size,players.length);
  assert.deepEqual(stands.map(s=>s.rank),[2,1,3]);
  assert.equal(center,slots.get(0).x);
  assert.ok(slots.get(0).height>slots.get(1).height&&slots.get(1).height>slots.get(2).height);
  assert.deepEqual([...slots.values()].filter(s=>!s.height).map(s=>s.won),[false,false,false]);
  assert.ok(slots.get(3).x<slots.get(1).x&&slots.get(5).x>slots.get(2).x);
  assert.equal(new Set([...slots.values()].map(s=>s.x)).size,players.length);
});

test('Empates, victoria cooperativa y partida sin ganador comparten la mesa sin inventar puestos',()=>{
  const team=[{id:'a',won:true},{id:'b',won:true},{id:'c',won:false}];
  const tie=lineup(team.map(p=>({...p,place:p.won?1:3})));
  assert.deepEqual(tie.stands.map(s=>s.rank),[1,3]);
  assert.equal(tie.slots.get('a').height,tie.slots.get('b').height);
  const coop=lineup(team);
  assert.deepEqual(coop.stands.map(s=>s.rank),[0]);
  assert.equal(coop.slots.get('c').height,0);
  assert.equal([...coop.slots.values()].filter(s=>s.won).length,2);
  const pending=lineup(team.map(p=>({...p,won:false})));
  assert.equal(pending.win,false);
  assert.equal(pending.stands.length,0);
  assert.equal(pending.slots.size,3);
});

test('Los meeples que intercambian puestos se cruzan a distintas profundidades',()=>{
  const before=new Map([['a',{x:0}],['b',{x:1}],['c',{x:2}]]);
  const after=new Map([['b',{x:0}],['a',{x:1}],['c',{x:2}]]);
  const paths=crossingLanes(before,after);
  assert.notEqual(paths.get('a'),paths.get('b'));
  assert.deepEqual([...crossingLanes(after,after).values()],[0,0,0]);
});

test('Cambiar la caja frontal devuelve la anterior al montón y mantiene las expansiones elegidas',()=>{
  const games=[{id:'a',exps:[{id:'e',owned:true},{id:'other',owned:true}]},{id:'b'},{id:'c'}];
  const contents=tableBoxes(games,{a:['e']});
  const order=(front,previous)=>boxOrder(contents,front,previous).map(g=>g.id);
  const start=order('c');
  assert.deepEqual(start,['exp:e','a','b','c']);
  const first=order('a',start);
  assert.deepEqual(first,['exp:e','b','c','a']);
  assert.deepEqual(order('b',first),['exp:e','c','a','b']);
  assert.deepEqual(order('a',first),first);
});

test('Solo el dueño vinculado por Identity o un administrador pueden cambiar los juegos',async()=>{
  const body={eventId,tableId:'existing',gameIds:['test-0','test-1'],owner:'Owner',role:'main'};
  await call('table/games',body,null,401);
  await call('table/games',body,'guest',403);
  await call('table/games',{...body,tableId:'unowned'},'owner',403);
  assert.equal((await tables(null))[0].canEditGames,false);
  assert.equal((await tables('guest'))[0].canEditGames,false);
  assert.equal((await tables('owner'))[0].canEditGames,true);
  await call('table/games',body,'owner');
  await call('table/games',{...body,gameIds:['test-0']},'admin');
  await call('table/games',{...body,gameIds:['test-0']},'org');
  await call('table/games',{...body,gameIds:['test-0','test-0']},'owner',400);
  await call('table/games',{...body,gameIds:['missing']},'owner',400);
  await call('table/games',{...body,previous:['test-2']},'owner',409);
});

test('Crear con 34 juegos, editar y quitar el último conserva dueño, plazas y reservas',async()=>{
  const ids=Array.from({length:34},(_,i)=>'test-'+(i+2));
  await call('table/create',{eventId,gameIds:ids},null,401);
  const {tableId}=await call('table/create',{eventId,gameIds:ids,owner:'Other'},'owner');
  const load=async()=> (await tables('owner')).find(t=>t.id===tableId);
  assert.deepEqual((await load()).gameIds,ids);
  assert.equal((await load()).owner,'Owner');
  await call('table/create',{eventId,gameIds:[ids[8]]},'guest',409);
  await call('table/games',{eventId,tableId,gameIds:['test-40']},'owner',409);
  const {playerId}=await call('join',{eventId,tableId},'guest');
  await call('table/games',{eventId,tableId,gameIds:ids.slice(4)},'guest',403);
  await call('table/games',{eventId,tableId,gameIds:ids.slice(4)},'owner');
  assert.equal((await load()).gameId,ids[4]);
  await call('table/games',{eventId,tableId,gameIds:[]},'owner');
  const empty=await load();
  assert.deepEqual(empty.gameIds,[]);
  assert.equal(empty.players[0].id,playerId);
  assert.equal(empty.max,6);
  await call('table/remove',{eventId,tableId},'owner',409);
  await call('leave',{playerId},'guest');
  await call('table/remove',{eventId,tableId},'guest',403);
  await call('table/remove',{eventId,tableId},'owner');
  assert.equal(await load(),undefined);
});
test('Las expansiones seleccionadas se apilan antes de su juego base y se respeta una selección vacía',()=>{
  const game={id:'a',exps:[
    {id:'x',name:'X',image:'x.jpg',owned:true},{id:'y',owned:false},{id:'z',owned:true}
  ]};
  const next={id:'b',exps:[{id:'a',owned:true}]};
  const ids=(games,selection)=>tableBoxes(games,selection).map(g=>g.id);
  assert.deepEqual(ids([game],{a:['x','z']}),['exp:x','exp:z','a']);
  assert.deepEqual(ids([game],{a:[]}),['a']);
  assert.deepEqual(ids([game],{a:['y','z','unknown']}),['exp:z','a']);
  assert.deepEqual(ids([game,next],{a:['x'],b:['a']}),['exp:x','a','exp:a','b']);
  assert.equal(tableBoxes([game],{a:['x']})[0].image,'x.jpg');
  assert.deepEqual(ids([next,{id:'c'}]),['b','c']);
  assert.deepEqual(ids([]),[]);
});

test('Arnak y Dune conservan combinaciones distintas al cambiar el orden y al quitar juegos',async()=>{
  const gameIds=['g24','g2'];
  const {tableId}=await call('table/create',{eventId,gameIds,expByGame:{g2:['x-roi','x-blood']}},'owner');
  const load=async()=> (await tables('guest')).find(t=>t.id===tableId);
  const original=await load();
  assert.deepEqual(original.expByGame,{g24:['x-el','x-me','x-tp'],g2:['x-roi','x-blood']});
  const ref={eventId,tableId};
  await call('admin',{action:'table.save',eventId,table:{id:tableId,owner:'Owner',gameId:'g24',expIds:['x-me']}},'admin');
  assert.deepEqual((await load()).expByGame,{g24:['x-me'],g2:['x-roi','x-blood']});
  await call('table/games',{...ref,gameIds,expByGame:{g2:['x-el']}},'owner',400);
  await call('table/games',{...ref,gameIds,expByGame:{g2:[]}},'guest',403);
  await call('table/games',{...ref,gameIds,expByGame:{g24:[],g2:['x-imm']}},'owner');
  await call('table/games',{...ref,gameIds,previousExps:original.expByGame},'owner',409);
  await call('table/games',{...ref,gameIds:['g2','g24']},'owner');
  assert.deepEqual((await load()).expByGame,{g24:[],g2:['x-imm']});
  assert.deepEqual((await load()).expIds,['x-imm']);
  await call('table/games',{...ref,gameIds:['g2']},'owner');
  assert.deepEqual((await load()).expByGame,{g2:['x-imm']});
  await call('table/remove',ref,'owner');
});

test('La textura usa la imagen de Netlify o el CDN para BGG, sin conocer el ID del juego',()=>{
  const blob='/api/img/covers/portada-nueva.webp';
  assert.deepEqual(coverUrls({cover:blob,image:blob},768),[blob]);
  const src='https://cf.geekdo-images.com/nuevo/pic.jpg?version=3&size=lg';
  const [url]=coverUrls({image:src},768);
  const cdn=new URL(url,'https://ejemplo.test');
  assert.equal(cdn.pathname,'/.netlify/images');
  assert.equal(cdn.searchParams.get('url'),src);
  assert.equal(cdn.searchParams.get('w'),'768');
});

test('Si la portada no se puede decodificar se prueba la miniatura',async t=>{
  const original=globalThis.Image;
  t.after(()=>{globalThis.Image=original});
  globalThis.Image=class{
    async decode(){if(this.src.endsWith('rota.jpg'))throw Error('decode')}
  };
  const img=await coverImage({cover:'/api/img/covers/rota.jpg',image:'/api/img/covers/otra.jpg'});
  assert.equal(img.src,'/api/img/covers/otra.jpg');
});

test('El meeple acompaña a la cuenta y a su plaza aunque se cambie el apodo',async()=>{
  const meeple={style:'fiesta',tint:'#22aa44',badge:'escudo',mode:'initials',name:'',initials:'AB'};
  await call('me/meeple',{meeple},null,401);
  await call('me/meeple',{meeple:{...meeple,tint:'no'}},'owner',400);
  await call('me/meeple',{meeple},'owner');
  assert.deepEqual((await call('state',null,'owner')).me.meeple,meeple);
  const {playerId}=await call('join',{eventId,tableId:'existing'},'owner');
  await call('me/nick',{nick:'NewOwner'},'owner');
  const [tb]=await tables('guest');
  assert.equal(tb.owner,'NewOwner');
  assert.deepEqual(tb.players[0].meeple,meeple);
  await call('me/nick',{nick:'Owner'},'guest');
  assert.equal((await tables('guest'))[0].canEditGames,false);
  assert.equal((await tables('owner'))[0].canEditGames,true);
  await call('leave',{playerId},'owner');
});

test('Cara, color, accesorio y pegatina se guardan por separado y se validan en el servidor',async()=>{
  const styles=['fedora','latigo','blaster','respirador','calavera','hockey','bufanda','solar'];
  const faces=['smile','laugh','wink','proud','serious','oh','moustache','stars'];
  const base={style:'libre',face:'smile',tint:'#a123cd',badge:'comic',mode:'initials',name:'',initials:'AB'};
  for(const [i,style] of styles.entries()){
    const meeple={...base,style,face:faces[i]};
    await call('me/meeple',{meeple},'owner');
    assert.deepEqual((await call('state',null,'owner')).me.meeple,meeple);
  }
  await call('me/meeple',{meeple:{...base,face:'unknown'}},'owner',400);
  await call('me/meeple',{meeple:{...base,style:'unknown'}},'owner',400);
});

test('El campo de texto recupera los nombres e iniciales de perfiles anteriores',()=>{
  assert.equal(stickerText({mode:'initials',initials:'PG',name:'Pedro'},'Otro'),'PG');
  assert.equal(stickerText({mode:'initials',initials:''},'María del-Mar'),'MDM');
  assert.equal(stickerText({mode:'name',initials:'PG',name:'Pedro'},'Otro'),'Pedro');
  assert.equal(stickerText({text:'  P. G.  '},'Pedro'),'P. G.');
  assert.equal(stickerText({text:'',mode:'initials',initials:'PG'},'Otro'),'');
});

test('Los ocho accesorios de temporada tienen geometría válida y se guardan con texto en el perfil y la mesa',async()=>{
  const seasonal=['navidad','nochevieja','primavera','besos','calabaza','pascua','flotador','buceo'];
  assert.deepEqual(styles.slice(16),seasonal);
  const {playerId}=await call('join',{eventId,tableId:'existing'},'owner');
  for(const style of seasonal){
    const model=outfit(style);
    assert.ok(model.children.length>0,style);
    for (const mesh of model.children){
      assert.ok(mesh.geometry.index.count>0);
      for (const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),style);
    }
    const meeple={style,face:'stars',tint:'#17afa1',badge:'etiqueta',text:'Łucía 42'};
    await call('me/meeple',{meeple},'owner');
    assert.deepEqual((await call('state',null,'owner')).me.meeple,meeple);
    assert.deepEqual((await tables(null))[0].players.find(p=>p.id===playerId).meeple,meeple);
  }
  const base={style:'navidad',face:'smile',tint:'#123abc',badge:'comic'};
  await call('me/meeple',{meeple:{...base,text:[]}},'owner',400);
  await call('me/meeple',{meeple:{...base,text:'  ABCDEFGHIJKLMN  '}},'owner');
  assert.equal((await call('state',null,'owner')).me.meeple.text,'ABCDEFGHIJKL');
  await call('leave',{playerId},'owner');
});

test('El dueño propone, solo las plazas de esa mesa votan y el cierre conserva el resultado',async()=>{
  const table={eventId,tableId:'existing'};
  const proposal={...table,gameIds:['test-3','test-1','test-2']};
  const poll=async who=>(await tables(who))[0].poll;
  const totals=async()=> (await poll()).options.map(g=>g.votes);
  await call('poll/start',proposal,null,403);
  await call('poll/start',proposal,'guest',403);
  for(const gameIds of [['test-0'],['test-0','test-0'],['test-0','unknown']])
    await call('poll/start',{...table,gameIds},'owner',400);
  await call('poll/start',{...proposal,multiple:'false'},'owner',400);
  const {id:pollId}=await call('poll/start',proposal,'owner');
  assert.equal((await poll()).multiple,false);
  await call('poll/start',proposal,'owner',409);
  const ref={...table,pollId};
  await call('poll/vote',{...ref,gameId:'test-1'},'owner',403);
  const member=await call('join',table,'guest');
  const visitor=await call('join',{...table,name:'Visitor'},null);
  const elsewhere=await call('join',{eventId,tableId:'unowned'},'owner');
  const vote={...ref,gameId:'test-1',playerId:member.playerId};
  await call('poll/vote',{...vote,playerId:elsewhere.playerId},'owner',403);
  await call('poll/vote',vote,'admin',403);
  await call('poll/vote',{...vote,token:member.token},null,403);
  await call('poll/vote',{...vote,gameId:'test-0'},'guest',400);
  await call('poll/vote',vote,'guest');
  await call('poll/vote',vote,'guest');
  assert.deepEqual(await totals(),[0,1,0]);
  assert.equal((await poll('guest')).mine,'test-1');
  assert.equal((await poll('owner')).mine,null);
  await call('poll/vote',{...ref,...member,gameIds:['test-1','test-2'],multiple:true},'guest',400);
  assert.deepEqual((await poll('guest')).myChoices,['test-1']);
  await call('poll/vote',{...ref,...member,gameIds:['test-2']},'guest');
  assert.deepEqual(await totals(),[0,0,1]);
  await call('poll/vote',{...vote,gameId:null},'guest');
  assert.deepEqual(await totals(),[0,0,0]);
  const guestVote={...vote,...visitor};
  await call('poll/vote',{...guestVote,token:'incorrect'},null,403);
  await call('poll/vote',guestVote,null);
  assert.deepEqual(await totals(),[0,1,0]);
  await call('leave',visitor,null);
  assert.deepEqual(await totals(),[0,0,0]);
  await call('poll/vote',guestVote,null,403);
  await call('poll/vote',vote,'guest');
  await call('poll/close',ref,'guest',403);
  await call('poll/close',ref,'owner');
  await call('poll/vote',vote,'guest',409);
  await call('leave',member,'guest');
  await call('leave',elsewhere,'owner');
  assert.equal((await poll()).closed,true);
  assert.deepEqual(await totals(),[0,1,0]);
  assert.deepEqual((await tables())[0].gameIds,['test-0']);
  const next=await call('poll/start',proposal,'admin');
  assert.equal((await poll()).id,next.id);
  await call('poll/close',ref,'owner',409);
  await call('poll/close',{...ref,pollId:next.id},'owner');
  assert.deepEqual(await totals(),[0,0,0]);
  assert.equal((await poll()).voters,0);
});

test('El voto múltiple cuenta una vez cada plaza y cada juego seleccionado, incluso tras el cierre',async()=>{
  const gameIds=['test-1','test-2','test-3'];
  const {id:pollId,tableId}=await call('poll/start',{eventId,newTable:true,seats:6,gameIds,multiple:true},'owner');
  const table={eventId,tableId};
  const ref={...table,pollId};
  const poll=async who=>(await tables(who)).find(t=>t.id===tableId).poll;
  const check=async (voters,totals)=>{
    const result=await poll();
    assert.equal(result.voters,voters);
    assert.deepEqual(result.options.map(g=>g.votes),totals);
    assert.deepEqual(result.myChoices,[]);
  };
  assert.equal((await poll()).multiple,true);
  const member=await call('join',table,'guest');
  const visitor=await call('join',{...table,name:'Visitor'},null);
  const vote=ids=>call('poll/vote',{...ref,...member,gameIds:ids},'guest');
  const first=gameIds.slice(0,2);
  await vote(first);
  await vote(first);
  await check(1,[1,1,0]);
  assert.deepEqual((await poll('guest')).myChoices.sort(),first);
  assert.deepEqual((await poll('owner')).myChoices,[]);
  for(const ids of [[...first,'unknown'],['test-1','test-1'],null,'test-1'])
    await call('poll/vote',{...ref,...member,gameIds:ids},'guest',400);
  await call('poll/vote',{...ref,...member,gameIds:first,gameId:null},'guest',400);
  await call('poll/vote',{...ref,...visitor,gameIds:first,token:'incorrect'},null,403);
  await check(1,[1,1,0]);
  await call('poll/vote',{...ref,...visitor,gameIds:gameIds.slice(1)},null);
  await check(2,[1,2,1]);
  await vote(['test-2']);
  await check(2,[0,2,1]);
  await vote([]);
  await check(1,[0,1,1]);
  await call('leave',visitor,null);
  await check(0,[0,0,0]);
  await vote(gameIds);
  await call('poll/close',ref,'owner');
  await call('poll/vote',{...ref,...member,gameIds:[]},'guest',409);
  await call('leave',member,'guest');
  await check(1,[1,1,1]);
  await call('table/remove',table,'owner');
});

const destinations=ids=>ids.map(tableId=>({eventId,tableId}));
test('La misma propuesta puede abrirse en todas las mesas con permisos, recuentos y cierres independientes',async()=>{
  const gameIds=['test-1','test-3','test-4'];
  const proposal={eventId,gameIds};
  const tableIds=['existing','unowned'];
  const get=async id=>(await tables('owner')).find(t=>t.id===id);
  const previous=(await get('existing')).poll.id;
  const targets=destinations(tableIds);
  for(const ids of [[],['existing','existing']])await call('poll/start',{...proposal,targets:destinations(ids)},'admin',400);
  await call('poll/start',{...proposal,targets:destinations(['existing','missing'])},'admin',404);
  await call('poll/start',{...proposal,targets},'owner',403);
  assert.equal((await get('existing')).poll.id,previous);
  assert.equal((await get('unowned')).poll,null);
  const result=await call('poll/start',{...proposal,targets,multiple:true},'org');
  assert.deepEqual(result.tableIds,tableIds);
  const [a,b]=await tables('owner');
  assert.notEqual(a.poll.id,b.poll.id);
  assert.equal(a.poll.multiple,true);
  assert.equal(b.poll.multiple,true);
  assert.deepEqual(a.poll.options,b.poll.options);
  const member=await call('join',{eventId,tableId:a.id},'guest');
  const visitor=await call('join',{eventId,tableId:b.id,name:'Visitor'},null);
  const refA={eventId,tableId:a.id,pollId:a.poll.id};
  const refB={eventId,tableId:b.id,pollId:b.poll.id};
  await call('poll/vote',{...refA,...member,gameId:gameIds[0]},'guest');
  await call('poll/vote',{...refB,...member,gameId:gameIds[1]},'guest',403);
  await call('poll/vote',{...refB,...visitor,pollId:a.poll.id,gameId:gameIds[1]},null,409);
  await call('poll/close',refA,'owner');
  await call('poll/start',{...proposal,targets},'admin',409);
  await call('poll/vote',{...refB,...visitor,gameId:gameIds[1]},null);
  const [afterA,afterB]=await tables('owner');
  assert.equal(afterA.poll.closed,true);
  assert.equal(afterB.poll.closed,false);
  assert.deepEqual(afterA.poll.options.map(g=>g.votes),[1,0,0]);
  assert.deepEqual(afterB.poll.options.map(g=>g.votes),[0,1,0]);
  await call('poll/close',refB,'admin');
  await call('leave',member,'guest');
  await call('leave',visitor,null);
});

test('Dos mesas con el mismo número en fechas distintas respetan la privacidad de cada evento',async()=>{
  await db.exec(`
    INSERT INTO events (id,date,organizer,max_tables,pass_hash,created_at,updated_at)
      VALUES ('other-night','2099-12-02','Organizer',8,'test-locked',0,0);
    INSERT INTO event_tables (id,event_id,n,owner_user_id) VALUES ('other-table','other-night',1,'owner');
  `);
  const target={eventId:'other-night',tableId:'other-table'};
  const proposal={eventId,gameIds:['test-1','test-3'],targets:[...destinations(['existing']),target]};
  await call('poll/start',proposal,'owner',403);
  assert.equal((await tables('owner'))[0].poll.closed,true);
  await db.exec("UPDATE events SET pass_hash=NULL WHERE id='other-night'");
  await call('poll/start',{...proposal,targets:[{eventId,tableId:target.tableId}]},'owner',404);
  const result=await call('poll/start',proposal,'owner');
  const state=await call('state',null,'owner');
  const one=state.events.find(e=>e.id===eventId).tables[0];
  const two=state.events.find(e=>e.id===target.eventId).tables[0];
  assert.deepEqual(result.tableIds,[one.id,two.id]);
  assert.notEqual(one.poll.id,two.poll.id);
  assert.equal(one.n,two.n);
  await call('poll/close',{eventId,tableId:one.id,pollId:one.poll.id},'owner');
  await db.exec("DELETE FROM events WHERE id='other-night'");
});

test('Montar una mesa con votación reserva las plazas y permite al dueño proponer en varias mesas',async()=>{
  const proposal={eventId,gameIds:['test-1','test-2']};
  const create={...proposal,newTable:true,seats:7};
  const count=(await tables()).length;
  await call('poll/start',create,null,401);
  await call('poll/start',{...create,seats:14},'owner',400);
  await call('poll/start',{...create,gameIds:['test-1','unknown']},'owner',400);
  assert.equal((await tables()).length,count);
  const {id:pollId,tableId}=await call('poll/start',create,'owner');
  const tb=(await tables('owner')).find(t=>t.id===tableId);
  assert.equal(tb.canEditGames,true);
  assert.equal(tb.max,7);
  assert.deepEqual(tb.gameIds,[]);
  assert.equal(tb.poll.id,pollId);
  await call('poll/close',{eventId,tableId,pollId},'owner');
  await call('poll/start',{...proposal,targets:destinations(['existing',tableId])},'owner');
  assert.equal((await tables('owner')).filter(t=>t.poll&&!t.poll.closed).length,2);
  await call('table/remove',{eventId,tableId},'owner');
});

test('Un apunte provisional no da una victoria y un empate comparte el puesto',()=>{
  const score=values=>classify({scoring:'points',provisional:true,
    entries:values.map((points,i)=>({playerId:String(i),points}))}).entries.map(v=>v.place);
  assert.deepEqual(score([8]),[null]);
  assert.deepEqual(score([7,null]),[null,null]);
  assert.deepEqual(score([2,0,2]),[1,3,1]);
});

const finished={eventId:'scores',tableId:'played'};
const roundData={...finished,gameId:'test-7',entries:[{playerId:'ax',points:0},{playerId:'bx',points:-3.5},{playerId:'cx',points:0}]};
const history=async()=> (await call('state',null,'owner')).events.find(e=>e.id===finished.eventId).tables.find(t=>t.id===finished.tableId);
test('El sistema de puntuación pertenece a la ficha y las sugerencias BGG admiten casos ambiguos',async()=>{
  assert.deepEqual(suggestion(['Cooperative Game']),{scoring:'coop'});
  assert.deepEqual(suggestion(['Team-Based Game']),{teams:true});
  assert.equal(suggestion(['Cooperative Game','Traitor Game']),null);
  for(const [id,scoring,teams,lowScore] of [
    ['test-7','points',false,true],['test-8','rank',true,false],['test-9','coop',false,false],
    ['test-10','play',false,false],['test-11','points',true,true],['test-12','rank',false,false]
  ]){
    const game={id,name:'Game '+id,min:1,max:10,teams,scoring,lowScore};
    await call('admin',{action:'game.save',game},'admin');
    const saved=(await call('state')).games.find(g=>g.id===id);
    assert.deepEqual([saved.scoring,saved.teams,saved.lowScore],[scoring,teams,lowScore]);
  }
  await call('admin',{action:'game.save',game:{name:'Example',scoring:'unsupported'}},'admin',400);
  await db.exec(`
    INSERT INTO events (id,date,organizer,max_tables,created_at,updated_at) VALUES ('scores','2020-02-20','Owner',8,0,0);
    INSERT INTO event_tables (id,event_id,n,game_id,extra_game_ids,owner_user_id) VALUES
      ('played','scores',1,'test-7',ARRAY['test-8','test-9','test-10','test-11','test-12'],'owner'),
      ('elsewhere','scores',2,'test-1','{}','org');
    INSERT INTO players(id,table_id,event_id,name,name_key,user_id,guest,created_at) VALUES
      ('ax','played','scores','Owner','owner','owner',false,0),
      ('bx','played','scores','Other','other','guest',false,1),
      ('cx','played','scores','Visitor','visitor',null,true,2),
      ('else','elsewhere','scores','Organizer','organizer','org',false,2);`);
  await db.query("UPDATE players SET token_hash=$1 WHERE id='cx'",[createHash('sha256').update('reservation').digest('hex')]);
});
test('Solo se puede valorar después de la hora de cierre en Polonia y con una plaza propia',async()=>{
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw'}).format(new Date());
  const request={...finished,playerId:'ax',stars:4,note:'Nice'};
  await db.query("UPDATE events SET date=$1,end_t='23:59' WHERE id='scores'",[today]);
  const late=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())==='23:59';
  if(!late)await call('table/result',request,'owner',409);
  await db.exec("UPDATE events SET date='2099-12-01' WHERE id='scores'");
  await call('table/result',request,'owner',409);
  await call('table/round',roundData,'owner',409);
  await call('review',{...request,gameId:'test-7'},'owner',409);
  await call('me/result',request,'owner',409);
  await db.exec("UPDATE events SET date='2020-02-20' WHERE id='scores'");
  for(const who of ['admin','guest','org',null])await call('table/result',request,who,403);
  await call('table/result',{...request,stars:6},'owner',400);
  await call('table/result',{...request,playerId:'else'},'org',403);
  await call('table/result',request,'owner');
  await call('table/result',{...request,stars:5},'owner');
  const tb=await history();
  assert.equal(tb.players[0].rating,5);
  assert.equal(tb.players[0].noteStatus,'pending');
  assert.equal(tb.rounds.length,0);
  assert.equal((await call('state')).events.find(e=>e.id==='scores').tables[0].players[0].note,'');
  await call('table/result',{...request,playerId:'cx',token:'bad'},null,403);
  await call('table/result',{...request,playerId:'cx',token:'reservation'},null);
});
test('Puntuaciones negativas y empates, participantes por partida, desempate manual y reglas históricas',async()=>{
  await call('table/round',roundData,'guest',403);
  await call('table/round',{...roundData,gameId:'test-0'},'owner',400);
  for(const entries of [[],[{playerId:'else'}],[{playerId:'ax'},{playerId:'ax'}],[{playerId:'ax',points:'abc'}]])
    await call('table/round',{...roundData,entries},'owner',400);
  const {id}=await call('table/round',{...roundData,scoring:'coop',lowScore:false},'owner');
  const first=(await history()).rounds[0];
  assert.equal(first.scoring,'points');
  assert.equal(first.lowScore,true);
  assert.deepEqual(first.entries.map(v=>v.place),[2,1,2]);
  const edit={...roundData,id,version:first.version,entries:[{playerId:'ax',points:0,pos:3},...roundData.entries.slice(1)]};
  await call('table/round',edit,'owner');
  await call('table/round',edit,'owner',409);
  assert.deepEqual((await history()).rounds[0].entries.map(v=>v.place),[3,1,2]);
  await db.exec("UPDATE games SET low_score=false WHERE id='test-7'");
  await call('table/round',{...roundData,previous:1,entries:roundData.entries.slice(1)},'admin');
  const [a,b]= (await history()).rounds;
  assert.equal(a.lowScore,true);
  assert.equal(b.lowScore,false);
  assert.deepEqual(b.entries.map(e=>e.place),[2,1]);
  await call('table/round',{...roundData,previous:1},'owner',409);
});
test('Equipos, ganador sin puntos, cooperativo y participación sin clasificación',async()=>{
  const team=[{playerId:'ax',team:1,pos:1},{playerId:'bx',team:2},{playerId:'cx',team:1,pos:1}];
  await call('table/round',{...finished,gameId:'test-8',entries:[...team.slice(0,2),{...team[2],pos:2}]},'owner',400);
  await call('table/round',{...finished,gameId:'test-8',entries:team},'owner');
  await call('table/round',{...finished,gameId:'test-11',entries:team.map(v=>({...v,pos:null,points:v.team===1?10:4}))},'owner');
  for(const gameId of ['test-9','test-10']){
    await call('table/round',{...roundData,gameId,outcome:gameId==='test-9'?'win':'',score:40},'owner');
  }
  const byGame=Object.fromEntries((await history()).rounds.map(r=>[r.gameId,r]));
  assert.equal((await history()).rounds.at(-1).gameId,'test-10');
  assert.deepEqual(byGame['test-8'].entries.map(v=>v.place),[1,null,1]);
  assert.deepEqual(byGame['test-11'].entries.map(v=>v.place),[2,1,2]);
  assert.equal(byGame['test-9'].score,40);
  assert.equal(byGame['test-9'].outcome,'win');
  assert.equal(byGame['test-10'].score,null);
  assert.ok(byGame['test-10'].entries.every(e=>e.points===null&&e.place===null));
  const result=await call('table/round',{...finished,gameId:'test-12',entries:[{playerId:'ax',pos:1},{playerId:'bx'}]},'owner');
  const one=(await history()).rounds.find(r=>r.id===result.id);
  assert.deepEqual(one.entries.map(e=>e.place),[1,null]);
  await call('table/result',{...finished,playerId:'cx',token:'reservation',games:[{gameId:one.gameId,stars:3}]},null,403);
  await call('table/round',{...finished,gameId:one.gameId,id:one.id,version:one.version,remove:true},'admin');
  assert.ok(!(await history()).rounds.find(r=>r.id===one.id));
});
test('Una reseña por juego y plaza incluso con varias partidas, sin tocar las estrellas generales',async()=>{
  const mine={...finished,playerId:'ax'};
  await call('review',{...mine,gameId:'test-7',stars:3,text:'Great!'},'owner');
  const r=(await history()).rounds.filter(v=>v.gameId==='test-7');
  await call('table/result',{...mine,games:[{gameId:'test-7',stars:4,results:[{id:r[0].id,version:r[0].version,points:9}]},{gameId:'test-9',stars:2}]},'owner');
  await call('table/result',{...mine,stars:1,games:[{gameId:'test-7',stars:1,results:[{id:r[1].id,version:r[1].version,points:31}]}]},'owner',403);
  const data=await call('table/result',{...mine,read:true},'owner');
  assert.equal(data.stars,5);
  assert.equal(data.games.length,2);
  assert.deepEqual(data.games.find(g=>g.gameId==='test-7'),{gameId:'test-7',stars:4,body:'Great!'});
  const guest={...finished,playerId:'cx',token:'reservation'};
  await call('table/result',{...guest,games:[{gameId:'test-7',stars:5}]},null);
  await call('table/result',{...guest,games:[{gameId:'test-7',stars:1}]},null);
  assert.equal((await call('table/result',{...guest,read:true},null)).games.length,1);
  assert.equal((await history()).rounds.find(v=>v.id===r[0].id).entries[0].points,9);
});

test('El anonimato solicitado protege votos pasados y futuros por separado para cada juego y mesa',async()=>{
  const member={...finished,playerId:'ax'};
  const guest={...finished,playerId:'cx',token:'reservation'};
  const protect={...guest,privacy:['test-7']};
  await call('table/result',{...protect,token:'incorrect'},null,403);
  await call('table/result',{...protect,privacy:['test-9','test-30']},null,400);
  await call('table/result',protect,null);
  const votes=async who=>(await call('state',null,who)).reviews.filter(r=>r.eventId===finished.eventId);
  const first=(await votes('owner')).filter(v=>v.gameId==='test-7');
  assert.equal(first.length,2);
  assert.ok(first.every(v=>v.anonymous&&!v.author&&!v.avatar&&!v.text&&!v.id&&!v.mine&&!v.createdAt));
  assert.equal((await votes('guest')).find(v=>v.gameId==='test-9').author,'Owner');
  assert.deepEqual((await history()).privateRatings,['test-7']);
  assert.equal((await history()).players[0].rating,5);
  await call('table/result',{...finished,playerId:'bx',games:[{gameId:'test-7',stars:2,anonymous:false}]},'guest');
  assert.ok((await votes('admin')).filter(v=>v.gameId==='test-7').every(v=>v.anonymous));
  await call('table/result',{...member,anonymous:true,stars:4,note:'do not identify me'},'owner');
  await call('table/result',{...guest,anonymous:false,stars:2},null);
  for(const who of [null,'admin','owner']){
    const tb=(await call('state',null,who)).events.find(e=>e.id===finished.eventId).tables.find(t=>t.id===finished.tableId);
    assert.ok(tb.players.every(p=>!p.rating&&!p.note&&!p.noteStatus));
    assert.deepEqual(tb.tableVotes,[{stars:4},{stars:2}]);
    assert.deepEqual(tb.gameRatings['test-7'],{total:3,votes:[{stars:4},{stars:2},{stars:1}]});
    assert.ok(tb.privateRatings.includes(''));
  }
  assert.equal((await call('table/result',{...member,read:true},'owner')).stars,4);
});

test('Un juego en dos mesas cuenta sus propios participantes y conserva la reseña al pulsar otra estrella',async()=>{
  const eventId='stars',gameId='test-7';
  await db.exec(`
    INSERT INTO events(id,date,organizer,max_tables,created_at,updated_at)
      VALUES ('stars','2020-03-01','Owner',2,0,0);
    INSERT INTO event_tables(id,event_id,n,game_id,owner_user_id) VALUES
      ('red','stars',1,'test-7','owner'),('blue','stars',2,'test-7','org');
    INSERT INTO players(id,table_id,event_id,name,name_key,user_id,guest,created_at) VALUES
      ('r1','red','stars','Owner','owner','owner',false,0),
      ('r2','red','stars','Other','other','guest',false,1),
      ('b1','blue','stars','Organizer','organizer','org',false,2);`);
  const red={eventId,tableId:'red',playerId:'r1'};
  const blue={eventId,tableId:'blue',playerId:'b1'};
  const state=async()=>Object.fromEntries((await call('state')).events.find(e=>e.id===eventId).tables.map(t=>[t.id,t]));
  await call('table/result',{...red,stars:5,games:[{gameId,stars:2,text:'A keeper'}]},'owner');
  await call('table/result',{...blue,games:[{gameId,stars:1}]},'org');
  const first=await state();
  assert.equal(first.red.gameRatings[gameId].total,2);
  assert.deepEqual(first.red.gameRatings[gameId].votes.map(v=>v.stars),[2]);
  assert.deepEqual(first.blue.gameRatings[gameId].votes.map(v=>v.stars),[1]);
  const r=first.red.rounds[0];
  await call('table/round',{...red,gameId,id:r.id,version:r.version,entries:[{playerId:'r1',points:10}]},'owner');
  await call('table/result',{...red,games:[{gameId,stars:4}]},'owner');
  const later=await state();
  assert.equal(later.red.gameRatings[gameId].total,1);
  assert.deepEqual(later.red.gameRatings[gameId].votes.map(v=>v.stars),[4]);
  assert.equal(later.red.tableVotes[0].stars,5);
  const data=await call('table/result',{...red,read:true},'owner');
  assert.equal(data.games[0].body,'A keeper');
  assert.equal(later.red.rounds[0].entries[0].points,10);
});

test('La privacidad puede pedirse con antelación pero no adelanta el voto',async()=>{
  const seat=await call('join',{eventId,tableId:'existing'},'guest');
  const req={eventId,tableId:'existing',playerId:seat.playerId};
  await call('table/result',{...req,privacy:[''],stars:5},'guest');
  assert.equal((await tables())[0].tableVotes.length,0);
  await call('table/result',{...req,stars:5},'guest',409);
  await call('leave',seat,'guest');
});

test('Solo Main Admin puede guardar imágenes de lugares y se sirven desde Blobs',async t=>{
  const data = new Map();
  globalThis.__IBG_BLOBS__={
    set:async(key,bytes,options)=>data.set(key,{data:bytes,...options}),
    getWithMetadata:async key=>data.get(key)
  };
  t.after(()=>{delete globalThis.__IBG_BLOBS__});
  const place={name:'Club',kind:'logo',picture:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='};
  await call('admin',{action:'place.save',place},'org',403);
  const {id}=await call('admin',{action:'place.save',place},'admin');
  const saved=(await call('state')).places.find(p=>p.id===id);
  assert.equal(saved.kind,'logo');
  assert.ok(saved.picture.startsWith('/api/img/places/'));
  const r=await api(new Request(origin+saved.picture));
  assert.equal(r.headers.get('content-type'),'image/png');
  await call('admin',{action:'place.save',place:{...place,id,picture:''}},'admin');
  assert.equal((await call('state')).places.find(p=>p.id===id).picture,'');
});

test('El quiz y el índice tienen las mismas respuestas en los tres idiomas',()=>{
  for(const lang of ['es','en','pl']){
    const questions=new Set();
    for(const card of cards){
      const [question,options,answer]=card[lang];
      assert.ok(question && answer && options[card.correct]);
      assert.equal(new Set(options).size,3);
      questions.add(question);
    }
    assert.equal(questions.size,cards.length);
  }
});

test('Ejemplo de la FAQ: los 42 puntos y los puestos de ayer sobreviven al borrado sin atribuirse al jugador',async()=>{
  await db.exec(`
    INSERT INTO users (id,nick,nick_key,created_at,updated_at)
      VALUES ('quiz-a','Ada','ada',0,0),('quiz-b','Bea','bea',0,0);
    INSERT INTO events (id,date,organizer,max_tables,created_at,updated_at)
      VALUES ('quiz-night','2022-01-03','Host',2,0,0);
    INSERT INTO event_tables (id,event_id,n,game_id) VALUES ('quiz-table','quiz-night',1,'test-39');
    INSERT INTO players (id,table_id,event_id,name,name_key,user_id,guest,rating,created_at) VALUES
      ('quiz-1','quiz-table','quiz-night','Ada','ada','quiz-a',false,5,0),
      ('quiz-2','quiz-table','quiz-night','Bea','bea','quiz-b',false,4,0);
    INSERT INTO table_rounds (id,table_id,game_id,game_name,n,scoring)
      VALUES ('quiz-round','quiz-table','test-39','Test',1,'points');
    INSERT INTO round_entries (round_id,player_id,points) VALUES ('quiz-round','quiz-1',42),('quiz-round','quiz-2',27);
    INSERT INTO reviews (id,event_id,game_id,player_id,user_id,stars,author,body,created_at)
      VALUES ('quiz-review','quiz-night','test-39','quiz-1','quiz-a',5,'Ada','Great!',0);
  `);
  const night=data=>data.events.find(e=>e.id==='quiz-night');
  const before=night(await call('state'));
  assert.equal(stats([before])[0].name,'Ada');
  await call('me/stats-delete',{},'quiz-a');
  const data=await call('state',null,'quiz-a'),event=night(data),tb=event.tables[0];
  assert.equal(data.me.nick,'Ada');
  assert.equal(tb.players.find(p=>p.id==='quiz-1').anon,true);
  assert.equal(tb.players.find(p=>p.id==='quiz-1').name,'');
  assert.deepEqual(tb.rounds[0].entries.map(v=>[v.points,v.place]),[[42,1],[27,2]]);
  assert.deepEqual(tb.tableVotes.find(v=>v.stars===5),{stars:5});
  const review=data.reviews.find(r=>r.id==='quiz-review');
  assert.equal(review.author,'Guest');
  assert.equal(review.text,'Great!');
  assert.deepEqual(Array.from(stats([event]),p=>p.name),['Bea']);
  await call('me/delete',{},'quiz-b');
  const after=night(await call('state'));
  assert.ok(after.tables[0].players.every(p=>p.anon&&!p.name));
  assert.deepEqual(after.tables[0].rounds,tb.rounds);
  assert.equal(stats([after]).length,0);
});
