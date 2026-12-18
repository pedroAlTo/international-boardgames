import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import api from '../netlify/functions/api.mjs';
import { coverImage, coverUrls, tableBoxes } from '../public/mesa/portadas.js';
import { styles, stickerText } from '../public/mesa/opciones.js';
import { outfit } from '../public/mesa/vestuario.js';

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
    await db.exec(await readFile(new URL(file,dir),'utf8'));
  }
});
after(async()=>{ await db.close(); delete globalThis.__IBG_DB__;delete globalThis.__IBG_TEST_USER__; });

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
