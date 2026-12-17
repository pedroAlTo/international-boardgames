import {Stage} from './escena.js';
import {readLook,outfitData,customize} from './personalizar.js';
import {styles} from './modelos.js';
import {chooseGames} from './selector.js';
const strings={
  es:['Previsualizar cajas','Mi meeple','¡Adiós!','Cerrar','Elige tu meeple','Elige una figura para tu próxima partida.','Aplicar','Vista local','Chistera','Gafas','Corona','Aventura','Fiesta','Ciencia ficción','Halloween','Clásico','Mostrar a tamaño completo','Reducir','Prueba la animación','Repetir','Usa un navegador con WebGL 2 para ver los meeples.'],
  en:['Preview boxes','My meeple','Bye!','Close','Choose your meeple','Choose a piece for your next game.','Apply','Local preview','Top hat','Glasses','Crown','Adventure','Party','Sci-fi','Halloween','Classic','Enlarge','Reduce','Try the animation','Replay','Use a browser with WebGL 2 to see the meeples.'],
  pl:['Podgląd pudełek','Mój pionek','Pa!','Zamknij','Wybierz pionek','Wybierz pionek do następnej gry.','Zastosuj','Podgląd lokalny','Cylinder','Okulary','Korona','Przygoda','Impreza','Sci-fi','Halloween','Klasyczny','Powiększ','Zmniejsz','Wypróbuj animację','Powtórz','Aby zobaczyć pionki, użyj przeglądarki z WebGL 2.']
};
const stages=new Map(), drafts=new Map(), seen=new Set();
let current=readLook(),nickname='',live=[],all=[],lang='es',s=strings.es;
let firstVisit=true;
function el(tag,css,label){
  const n=document.createElement(tag);n.className=css;if(label)n.textContent=label;return n;
}
function button(label,css,fn){
  const b=el('button',css,label);b.type='button';b.onclick=fn;return b;
}
function present(row,animate=false){
  const {id,n,players,scene,view,roster}=row;
  const games=drafts.get(id)||row.games;
  const figures=players.map((p,i)=>({...p,...(p.mine?outfitData(current,p.name):{style:styles[(i+(n===1?0:4))%styles.length]})}));
  // Reservar el centro para quien se incorpora, incluso al recargar la vista.
  const lineup=figures.filter(p=>!p.guest);
  for(const guest of figures.filter(p=>p.guest))lineup.splice(Math.ceil(lineup.length/2),0,guest);
  const labels=games.map(g=>g.name).join(' · ');
  row.caption.textContent=drafts.has(id)?s[7]+' · '+labels:'';
  row.caption.hidden=!drafts.has(id);
  if(!scene){view.textContent=s[20];return}
  scene.canvas.setAttribute('aria-label',labels+' — '+players.map(p=>p.name).join(', '));
  scene.greeting={es:'¡Hola!',en:'Hi!',pl:'Cześć!'}[lang];
  scene.update(lineup,s[2]);scene.games(games,animate===true);
  roster.replaceChildren();
  scene.people.forEach(p=>{
    const b=button(p.name,'player3d',()=>scene.highlight(scene.lit===p.id?null:p.id));
    b.style.setProperty('--chip',p.color);
    b.onpointerenter=e=>{if(e.pointerType==='mouse')scene.highlight(p.id)};
    b.onpointerleave=()=>scene.highlight(null);
    b.onblur=()=>scene.highlight(null);roster.append(b);
  });
  row.pick.textContent=s[1]+' · '+s[8+styles.indexOf(current.style)];
  row.pick.style.setProperty('--swatch',current.tint);
}
function fitting(row){
  customize({look:current,lang,nick:nickname,labels:s,opener:row.pick,onSave:draft=>{
    current=draft;
    live.forEach(item=>present(item));
    const saved=row.pick.textContent;
    row.pick.textContent={es:'Meeple guardado',en:'Meeple saved',pl:'Pionek zapisany'}[lang];
    setTimeout(()=>{
      if(row.pick.isConnected&&current===draft){
        row.pick.textContent=saved;
      }
    },1700);
  }});
}
function mount(row){
  const {id,el:host}=row;
  host.replaceChildren();
  const view=row.view=el('div','view3d');
  const footer=el('div','foot3d');
  const roster=row.roster=el('div','names3d');
  const pick=row.pick=button(s[1],'btn btn-g btn-sm myPiece3d',()=>fitting(row));
  pick.setAttribute('aria-live','polite');
  const choose=button(s[0],'btn btn-g btn-sm',()=>chooseGames(all,(drafts.get(id)||row.games).map(g=>g.id),lang,ids=>{
    drafts.set(id,ids.map(key=>all.find(g=>g.id===key)).filter(Boolean));present(row,true);
  },choose));
  const caption=row.caption=el('div','caption3d');
  const buttons=el('div','tools3d');
  buttons.append(choose,pick);
  footer.append(roster,buttons);
  host.append(view,caption,footer);
  if(!stages.has(id)){
    try{stages.set(id,new Stage())}catch(err){console.warn(err);pick.disabled=true}
  }
  row.scene=stages.get(id);
  row.scene?.attach(view);
  present(row,!firstVisit&&row.created&&!seen.has(id));
  seen.add(id);
}
export function display(rows,items,language,nick){
  all=items;nickname=nick;lang=language;s=strings[lang]||strings.es;live=rows;
  for(const [id,scene] of stages)if(!rows.some(row=>row.id===id)){scene.close();stages.delete(id)}
  rows.forEach(mount);
  if(firstVisit&&rows.length){
    firstVisit=false;
    if(location.hash==='#mesas')requestAnimationFrame(()=>{
      rows[0].el.closest('.set3d').scrollIntoView({block:'center',behavior:'instant'});
    });
  }
}
