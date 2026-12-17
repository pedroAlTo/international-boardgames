// Netlify sirve los datos públicos. Solo las acciones de prueba viven en la pestaña.
// En cada sincronización se vuelven a aplicar sobre los datos nuevos del portal.
import {tableActions} from './table-actions.mjs';

let state, edits=[], revision=0, changed=false;
const tokens=new Map();
const paths=new Set(['join','leave','table/create','table/remove','table/append']);

function fail(status,error){
  throw Object.assign(new Error(error),{status,code:error,data:{error}});
}
function apply({path,data,ids}){
  const event=state.events.find(e=>e.id===data.eventId&&!e.locked);
  if(!event||!Array.isArray(event.tables))return fail(404,'notfound');
  let i=0;
  const uuid=()=>ids[i++]??=crypto.randomUUID();
  const actions=tableActions(event,state.games,tokens,uuid);
  const handle=path.startsWith('table/')?actions.editTable:actions.register;
  return handle('/api/'+path,data,(status,result)=>{
    if(status!==200)return fail(status,result.error);
    return result;
  });
}

async function refresh(){
  // Un cambio local ya ha modificado la copia que necesita el siguiente repintado.
  if(changed){changed=false;return structuredClone(state)}
  const current=++revision;
  const response=await fetch('/api/state',{cache:'no-store',credentials:'omit'});
  if(!response.ok)return fail(response.status,'server');
  const next=await response.json();
  if(!Array.isArray(next.games)||!Array.isArray(next.events)||!Array.isArray(next.places))
    return fail(502,'server');
  if(current<revision&&state)return structuredClone(state);
  state=next;
  tokens.clear();
  edits=edits.filter(edit=>{
    try{apply(edit);return true}
    catch(error){
      if(!error.status)throw error;
      // Una plaza ocupada o una mesa eliminada en el portal tienen preferencia.
      return false;
    }
  });
  return structuredClone(state);
}
export async function request(path,data){
  if(path==='state')return refresh();
  if(!state||!paths.has(path))return fail(403,'forbidden');
  if(path==='leave'){
    const event=state.events.find(e=>e.tables?.some(t=>t.players.some(p=>p.id===data.playerId)));
    data={...data,eventId:event?.id};
  }
  const edit={path,data,ids:[]};
  const result=apply(edit);
  edits.push(edit);
  changed=true;
  return result;
}
