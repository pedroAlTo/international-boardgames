import {Stage,portrait} from './escena.js';
import {readLook,outfitData,customize} from './personalizar.js';
import {styles} from './modelos.js';
import {tableBoxes} from './portadas.js';

const strings={
  es:{bye:'¡Adiós!',hi:'¡Hola!',close:'Cerrar',error:'Usa un navegador con WebGL 2 para ver los meeples.',
    styles:['Chistera','Gafas','Corona','Aventura','Fiesta','Ciencia ficción','Halloween','Sin accesorio','Fedora','Látigo','Bláster','Respirador','Calavera','Hockey','Bufanda','Casco solar',
      'Papá Noel','Fin de año','Primavera','Besos','Calabaza','Pascua','Flotador','Buceo'],
    face:'Cara',faces:['Sonrisa','Carcajada','Guiño','Orgullo','Seriedad','Sorpresa','Bigote','Estrellas'],groups:['Clásicos','Temáticos','Temporada']},
  en:{bye:'Bye!',hi:'Hi!',close:'Close',error:'Use a browser with WebGL 2 to see the meeples.',
    styles:['Top hat','Glasses','Crown','Adventure','Party','Sci-fi','Halloween','No accessory','Fedora','Whip','Blaster','Respirator','Skull','Hockey','Scarf','Solar helm',
      'Santa hat','New Year','Spring','Kisses','Pumpkin','Easter','Swim ring','Snorkel'],
    face:'Face',faces:['Smile','Laugh','Wink','Proud','Serious','Surprised','Moustache','Stars'],groups:['Classic','Themed','Seasonal']},
  pl:{bye:'Pa!',hi:'Cześć!',close:'Zamknij',error:'Aby zobaczyć pionki, użyj przeglądarki z WebGL 2.',
    styles:['Cylinder','Okulary','Korona','Przygoda','Impreza','Sci-fi','Halloween','Bez dodatku','Fedora','Bicz','Blaster','Respirator','Czaszka','Hokej','Szalik','Hełm słoneczny',
      'Mikołaj','Sylwester','Wiosna','Buziaki','Dynia','Pisanka','Koło','Nurkowanie'],
    face:'Twarz',faces:['Uśmiech','Śmiech','Mrugnięcie','Duma','Powaga','Zdziwienie','Wąsy','Gwiazdki'],groups:['Klasyczne','Tematyczne','Sezonowe']}
};
const stages=new Map(),seen=new Map(),pages=new Map();
const spines=5;
let account=null,current=readLook(),live=[],s=strings.es;
let firstVisit=true;
function el(tag,css,label){
  const n=document.createElement(tag);n.className=css;if(label)n.textContent=label;return n;
}
function showBoxes(row,animate){
  const {scene,games,id,nav}=row;
  const latest=games.at(-1),count=games.length-1;
  const end=count-(pages.get(id)||0)*spines, start=Math.max(0,end-spines);
  const zoomed=pages.has(id);
  const slice=zoomed&&latest?[...games.slice(start,end),latest]:games;
  nav.replaceChildren();
  if(count>spines){
    const zoom=el('button','btn btn-g btn-sm');
    const labels={es:['Ampliar lomos','Ver todas'],en:['Enlarge spines','Show all'],pl:['Powiększ grzbiety','Pokaż wszystkie']};
    zoom.textContent=(labels[document.documentElement.lang]||labels.es)[Number(zoomed)];
    zoom.type='button';zoom.classList.add('spine-zoom');
    zoom.onclick=()=>{
      if(zoomed)pages.delete(id);else pages.set(id,0);
      showBoxes(row,false);
      nav.querySelector('.spine-zoom').focus({preventScroll:true});
    };
    nav.append(zoom);
  }
  if(count>spines&&zoomed){
    const change=(text,delta,disabled)=>{
      const b=el('button','btn btn-g btn-sm',text);
      b.type='button';b.disabled=disabled;
      b.onclick=()=>{
        pages.set(id,(pages.get(id)||0)+delta);
        showBoxes(row,false);
        nav.querySelector('button:not(.spine-zoom):not(:disabled)')?.focus({preventScroll:true});
      };
      return b;
    };
    const label=el('span','',start+1+'–'+end+' / '+count);
    label.setAttribute('aria-live','polite');
    nav.append(change('‹',1,!start),label,change('›',-1,end===count));
    const names={es:['Lomos anteriores','Lomos siguientes'],en:['Previous spines','Next spines'],pl:['Poprzednie grzbiety','Następne grzbiety']};
    nav.querySelectorAll('button:not(.spine-zoom)').forEach((b,i)=>b.setAttribute('aria-label',(names[document.documentElement.lang]||names.es)[i]));
  }
  scene.games(slice,animate);
}
function present(row,animate=false){
  const {n,players,scene,view,roster,games}=row;
  const figures=players.map((p,i)=>{
    const look=p.mine?current:p.meeple;
    return {...p,...(look?outfitData(look,p.name):{style:styles[(i+(n===1?0:4))%8]})};
  });
  const lineup=figures.filter(p=>!p.guest);
  for(const guest of figures.filter(p=>p.guest))lineup.splice(Math.ceil(lineup.length/2),0,guest);
  if(!scene){view.textContent=s.error;return}
  scene.canvas.setAttribute('aria-label',games.map(g=>g.name).join(' · ')+' — '+players.map(p=>p.name).join(', '));
  scene.greeting=s.hi;
  scene.update(lineup,s.bye);showBoxes(row,animate);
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
  const {style,tint,sticker,face}=outfitData(current,nick);
  return portrait(style,tint,sticker,face);
}
export function editMeeple(opener,lang,nick,saveProfile,onSave){
  customize({look:current,lang,nick,saveProfile,labels:strings[lang]||strings.es,opener,onSave:draft=>{
    current=draft;
    live.forEach(item=>present(item));
    onSave();
  }});
}
function mount(row){
  const {id,el:host}=row;
  row.games=tableBoxes(row.games,row.expByGame);
  const view=row.view=el('div','view3d');
  const roster=row.roster=el('div','foot3d names3d');
  const nav=row.nav=el('div','spine-nav');
  host.replaceChildren(view,nav,roster);
  if(!stages.has(id)){
    try{stages.set(id,new Stage())}catch(err){console.warn(err)}
  }
  row.scene=stages.get(id);
  row.scene?.attach(view);
  const ids=row.games.map(g=>g.id),prior=seen.get(id);
  if(!prior||prior.join()!==ids.join())pages.delete(id);
  const added=prior?ids.some(id=>!prior.includes(id)):!firstVisit&&row.created;
  present(row,added);
  seen.set(id,ids);
}
export function display(rows,language,userId,saved){
  if(account!==userId){
    document.querySelectorAll('.box-picker[open],.closet3d[open]').forEach(d=>d.close());
    account=userId;current=readLook(account);seen.clear();pages.clear();
  }
  if(saved)current=saved;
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
