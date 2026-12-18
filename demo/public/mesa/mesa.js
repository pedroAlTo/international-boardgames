import {Stage,portrait} from './escena.js';
import {readLook,outfitData,customize} from './personalizar.js';
import {styles} from './modelos.js';

const strings={
  es:{bye:'¡Adiós!',hi:'¡Hola!',close:'Cerrar',error:'Usa un navegador con WebGL 2 para ver los meeples.',styles:['Chistera','Gafas','Corona','Aventura','Fiesta','Ciencia ficción','Halloween','Clásico']},
  en:{bye:'Bye!',hi:'Hi!',close:'Close',error:'Use a browser with WebGL 2 to see the meeples.',styles:['Top hat','Glasses','Crown','Adventure','Party','Sci-fi','Halloween','Classic']},
  pl:{bye:'Pa!',hi:'Cześć!',close:'Zamknij',error:'Aby zobaczyć pionki, użyj przeglądarki z WebGL 2.',styles:['Cylinder','Okulary','Korona','Przygoda','Impreza','Sci-fi','Halloween','Klasyczny']}
};
const stages=new Map(),seen=new Map();
let current=readLook(),live=[],s=strings.es;
let firstVisit=true;
function el(tag,css,label){
  const n=document.createElement(tag);n.className=css;if(label)n.textContent=label;return n;
}
function present(row,animate=false){
  const {n,players,scene,view,roster,games}=row;
  const figures=players.map((p,i)=>({...p,...(p.mine?outfitData(current,p.name):{style:styles[(i+(n===1?0:4))%styles.length]})}));
  const lineup=figures.filter(p=>!p.guest);
  for(const guest of figures.filter(p=>p.guest))lineup.splice(Math.ceil(lineup.length/2),0,guest);
  if(!scene){view.textContent=s.error;return}
  scene.canvas.setAttribute('aria-label',games.map(g=>g.name).join(' · ')+' — '+players.map(p=>p.name).join(', '));
  scene.greeting=s.hi;
  scene.update(lineup,s.bye);scene.games(games,animate);
  roster.replaceChildren();
  scene.people.forEach(p=>{
    const b=el('button','player3d',p.name);
    b.type='button';
    b.onclick=()=>scene.highlight(scene.lit===p.id?null:p.id);
    b.style.setProperty('--chip',p.color);
    b.onpointerenter=e=>{if(e.pointerType==='mouse')scene.highlight(p.id)};
    b.onpointerleave=()=>scene.highlight(null);
    b.onblur=()=>scene.highlight(null);roster.append(b);
  });
}
export function profilePicture(nick){
  const {style,tint,sticker}=outfitData(current,nick);
  return portrait(style,tint,sticker);
}
export function editMeeple(opener,lang,nick,onSave){
  customize({look:current,lang,nick,labels:strings[lang]||strings.es,opener,onSave:draft=>{
    current=draft;
    live.forEach(item=>present(item));
    onSave();
  }});
}
function mount(row){
  const {id,el:host}=row;
  const view=row.view=el('div','view3d');
  const roster=row.roster=el('div','foot3d names3d');
  host.replaceChildren(view,roster);
  if(!stages.has(id)){
    try{stages.set(id,new Stage())}catch(err){console.warn(err)}
  }
  row.scene=stages.get(id);
  row.scene?.attach(view);
  const ids=row.games.map(g=>g.id).join();
  const changed=seen.has(id)&&seen.get(id)!==ids;
  present(row,changed||(!firstVisit&&row.created&&!seen.has(id)));
  seen.set(id,ids);
}
export function display(rows,language){
  s=strings[language]||strings.es;live=rows;
  for(const [id,scene] of stages)if(!rows.some(row=>row.id===id)){scene.close();stages.delete(id)}
  rows.forEach(mount);
  if(firstVisit&&rows.length){
    firstVisit=false;
    if(location.hash==='#mesas')requestAnimationFrame(()=>{
      rows[0].el.closest('.set3d').scrollIntoView({block:'center',behavior:'instant'});
    });
  }
}
