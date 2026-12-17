// La previsualización no solicita credenciales ni escribe en la API del portal.
import {simulation} from './simulation.mjs';
const catalog=await fetch(new URL('./catalog.json',import.meta.url)).then(r=>r.json());
const {state,editTable,register,tokens}=simulation(catalog,()=>crypto.randomUUID());
const event=state.events[0],key='ibg.preview.tables.v1';
event.title='Noche de juegos · Demo 3D';
try{
  const saved=JSON.parse(sessionStorage.getItem(key));
  if(saved?.date===event.date){
    event.tables.splice(0,event.tables.length,...saved.tables);
    for(const [id,value] of saved.tokens)tokens.set(id,value);
  }
}catch{}
export async function request(path,data){
  if(path==='state')return structuredClone(state);
  const send=(status,result)=>{
    if(status!==200)throw Object.assign(new Error(result.error),{status,code:result.error,data:result});
    try{
      sessionStorage.setItem(key,JSON.stringify({date:event.date,tables:event.tables,tokens:[...tokens]}));
    }catch{}
    return result;
  };
  if(['table/create','table/remove','table/append'].includes(path))return editTable('/api/'+path,data,send);
  if(['join','leave'].includes(path))return register('/api/'+path,data,send);
  return send(403,{error:'forbidden'});
}
