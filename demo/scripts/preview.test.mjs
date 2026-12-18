import {test} from 'node:test';
import {webcrypto} from 'node:crypto';
import assert from 'node:assert/strict';
import {coverImage,coverUrls} from '../public/mesa/portadas.js';
import {request} from './web-preview.js';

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

test('El catálogo se actualiza y las pruebas se mantienen separadas de las reservas reales',async t=>{
  if(!globalThis.crypto){
    globalThis.crypto=webcrypto;
    t.after(()=>{delete globalThis.crypto});
  }
  const portal={events:[{id:'e',tables:[{id:'t',n:1,gameId:'a',players:[],max:2}]}],games:[{id:'a'}],places:[]};
  const get=t.mock.method(globalThis,'fetch',async(path,options)=>{
    assert.equal(path,'/api/state');
    assert.equal(options.method||'GET','GET');
    return Response.json(portal);
  });
  const first=await request('state');
  assert.deepEqual(first,portal);
  portal.games.push({id:'b',cover:'https://cf.geekdo-images.com/b.jpg'});
  assert.equal((await request('state')).games[1].cover,portal.games[1].cover);
  const table={eventId:'e',tableId:'t'};
  await request('table/append',{...table,gameIds:['b']});
  const guest=await request('join',{...table,name:'Test'});
  await request('state');
  portal.events[0].tables[0].players.push({id:'p',name:'Real'});
  const next=await request('state');
  const view=next.events[0].tables[0];
  assert.deepEqual(view.gameIds,['a','b']);
  assert.deepEqual(view.players.map(p=>p.id),['p',guest.playerId]);
  await assert.rejects(request('leave',{playerId:'p',token:guest.token}),{status:403});
  await request('leave',guest);
  await assert.rejects(request('admin',{action:'place.save'}),{status:403});
  assert.equal((await request('state')).events[0].tables[0].players.length,1);
  assert.equal(portal.events[0].tables[0].gameIds,undefined);
  assert.equal(get.mock.calls.length,3);
});
