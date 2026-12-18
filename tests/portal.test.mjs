import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import api from '../netlify/functions/api.mjs';
import { coverImage, coverUrls } from '../public/mesa/portadas.js';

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
