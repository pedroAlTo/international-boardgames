import {Stage,portrait} from './escena.js';
import {styles,colors} from './modelos.js';
import {faces,restingFace,stickerText,cleanText} from './opciones.js';
import {expression} from './texturas.js';
import {stickerCanvas} from './pegatinas.js';

const palette=[colors[0],colors[2],colors[1],colors[7],colors[3],colors[5],'#5256dd',colors[6],colors[4],'#fae2ba','#354155'];
const badges=['none','etiqueta','escudo','comic','neon','corazon'];
const storageKey=id=>id?'ibg.meeple.v1.'+id:'ibg.meeple.v1';
const hex=v=>/^#[0-9a-f]{6}$/i.test(v);
const copy={
  es:{
    title:"Personaliza tu meeple",
    color:"Color de la madera",
    custom:"Otro color",
    accessory:"Accesorio",
    sticker:"Pegatina",
    none:"Sin pegatina",
    etiqueta:"Etiqueta",
    escudo:"Escudo",
    comic:"Cómic",
    neon:"Neón",
    corazon:"Corazón",
    text:"Texto",
    save:"Guardar mi meeple",
    drag:"Arrastra para girar",
    local:"Se guarda en este navegador.",
    fallback:"Se usará tu apodo si lo dejas vacío.",
    error:"No se ha podido guardar. Comprueba el almacenamiento del navegador.",
    you:"Tú",
    play:"Probar animación",
    yourPiece:"Tu meeple",
    front:"Volver al frente"
  },
  en:{
    title:"Customize your meeple",
    color:"Wood color",
    custom:"Custom color",
    accessory:"Accessory",
    sticker:"Sticker",
    none:"No sticker",
    etiqueta:"Label",
    escudo:"Shield",
    comic:"Comic",
    neon:"Neon",
    corazon:"Heart",
    text:"Text",
    save:"Save my meeple",
    drag:"Drag to rotate",
    local:"Saved in this browser.",
    fallback:"Leave blank to use your nickname.",
    error:"Unable to save. Check browser storage.",
    you:"You",
    play:"Try animation",
    yourPiece:"Your meeple",
    front:"Face forward"
  },
  pl:{
    title:"Dostosuj pionek",
    color:"Kolor drewna",
    custom:"Inny kolor",
    accessory:"Dodatek",
    sticker:"Naklejka",
    none:"Bez naklejki",
    etiqueta:"Etykieta",
    escudo:"Tarcza",
    comic:"Komiks",
    neon:"Neon",
    corazon:"Serce",
    text:"Tekst",
    save:"Zapisz mój pionek",
    drag:"Przeciągnij, aby obrócić",
    local:"Zapis w tej przeglądarce.",
    fallback:"Zostaw puste, aby użyć pseudonimu.",
    error:"Zapis nie powiódł się. Sprawdź pamięć przeglądarki.",
    you:"Ty",
    play:"Sprawdź animację",
    yourPiece:"Twój pionek",
    front:"Obróć do przodu"
  }
};
export function readLook(account){
  let data={},style='fiesta';
  try{
    const old=!account&&localStorage.getItem('ibg.wood');
    if(styles.includes(old))style=old;
    data=JSON.parse(localStorage.getItem(storageKey(account)))||{};
  }catch{}
  if(styles.includes(data.style))style=data.style;
  return {style,face:restingFace(style,data.face),tint:hex(data.tint)?data.tint:colors[styles.indexOf(style)%colors.length],
    badge:badges.includes(data.badge)?data.badge:'none',
    ...(typeof data.text==='string'?{text:cleanText(data.text)}:
      {mode:data.mode,name:cleanText(data.name),initials:cleanText(data.initials,3)})};
}
export function outfitData(look,nick){
  const text=stickerText(look,nick)||cleanText(nick);
  return {style:look.style,face:restingFace(look.style,look.face),tint:look.tint,sticker:look.badge!=='none'&&text?{shape:look.badge,text}:null};
}
function tag(t,cls,text){
  const item=document.createElement(t);item.className=cls;if(text)item.textContent=text;return item;
}
function btn(label,cls,click){
  const b=tag('button',cls,label);b.type='button';b.onclick=click;return b;
}
function selection(node,value){
  for(const b of node.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===value));
}
export function customize({look,lang,nick,labels,opener,onSave,saveProfile}){
  if(document.querySelector('.closet3d[open]'))return;
  const t=copy[lang]||copy.es;
  const name=nick||t.you;
  const draft={style:look.style,tint:look.tint,badge:look.badge,face:restingFace(look.style,look.face),
    text:stickerText(look,look.badge==='none'?'':name)};
  const d=tag('dialog','closet3d'),top=tag('header',''),columns=tag('div','atelier3d');
  d.setAttribute('aria-labelledby','studioTitle');
  const title=tag('h3','',t.title);title.id='studioTitle';
  const close=btn('×','x3d',()=>d.close());close.setAttribute('aria-label',labels.close);
  top.append(title,close);
  const preview=new Stage(true),room=tag('div','test3d'),left=tag('div','preview3d');
  preview.attach(room);
  const c=preview.canvas;
  const right=tag('div','options3d');
  let drag=null,angle=-.12,debounce,restore;
  function figure(){return {id:'sample',name, ...outfitData(draft,name)}}
  const rotate=()=>{
    if(!preview.people.length||preview.moving)return;
    preview.people[0].obj.rotation.y=angle;
    preview.draw();
  };
  function render(){
    clearTimeout(restore);
    preview.update([figure()],labels.bye,true);
    if(preview.moving)preview.finish();
    rotate();
    c.setAttribute('aria-label',[t.yourPiece,labels.faces[faces.indexOf(draft.face)],labels.styles[styles.indexOf(draft.style)],figure().sticker?.text].filter(Boolean).join(' · '));
  }
  function play(){
    clearTimeout(restore);
    preview.update([],labels.bye,true);
    preview.update([figure()],labels.bye);
    restore=setTimeout(()=>{if(d.open)rotate()},2020);
  }
  c.style.touchAction='pan-y';
  c.onpointerdown=e=>{
    if(preview.moving||!preview.people.length)return;
    drag={x:e.clientX,angle};c.setPointerCapture(e.pointerId);
  };
  c.onpointermove=e=>{if(drag){angle=drag.angle+(e.clientX-drag.x)*Math.PI*2/c.clientWidth;rotate()}};
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>{drag=null};
  c.onpointerleave=c.onclick=null;
  const playBar=tag('div','spin3d');
  playBar.append(btn(t.play,'btn btn-g btn-sm',play),btn('↺','ib',()=>{angle=0;rotate()}));
  playBar.lastChild.setAttribute('aria-label',t.front);playBar.lastChild.title=t.front;
  left.append(room,tag('p','drag3d',t.drag),playBar);
  function group(label,cls){
    const header=tag('h4','',label),g=tag('div',cls);g.setAttribute('role','group');g.setAttribute('aria-label',label);
    right.append(header,g);return g;
  }
  const swatches=group(t.color,'palette3d');
  const picker=tag('input','');
  picker.type='color';picker.setAttribute('aria-label',t.custom);picker.value=draft.tint;
  function color(v){
    draft.tint=v;picker.value=v;selection(swatches,v);
    picker.parentElement.classList.toggle('customized',!palette.includes(v));
    render();clearTimeout(debounce);debounce=setTimeout(portraits,120);
  }
  for(const v of palette){
    const b=btn('','swatch3d',()=>color(v));b.value=v;b.style.setProperty('--swatch',v);
    b.setAttribute('aria-label',t.color+' '+v);swatches.append(b);
  }
  const custom=tag('label','custom3d');custom.title=t.custom;custom.append(picker);swatches.append(custom);
  picker.oninput=()=>color(picker.value);
  const expressions=group(labels.face,'faces3d');
  faces.forEach((v,i)=>{
    const b=btn('','face3d',()=>{
      draft.face=v;angle=0;selection(expressions,v);render();
      clearTimeout(debounce);debounce=setTimeout(portraits,120);
    });
    const img=tag('img','');img.alt='';img.src=expression(v).map.image.toDataURL();
    b.value=v;b.title=labels.faces[i];b.setAttribute('aria-label',b.title);
    b.append(img);expressions.append(b);
  });
  selection(expressions,draft.face);
  const accessories=group(t.accessory,'looks3d');
  const groups=tag('span','modes3d');
  accessories.previousElementSibling.className='accessory-heading';
  accessories.previousElementSibling.append(groups);
  function portraits(){
    for(const b of accessories.children)b.firstChild.src=portrait(b.value,draft.tint,null,draft.face);
  }
  function showGroup(index){
    selection(groups,String(index));
    accessories.replaceChildren();
    styles.slice(index*8,index*8+8).forEach((v,i)=>{
      const b=btn(labels.styles[index*8+i],'look3d',()=>{draft.style=v;angle=-.12;selection(accessories,v);render()});
      const img=tag('img','');img.alt='';b.prepend(img);b.value=v;accessories.append(b);
    });
    selection(accessories,draft.style);
    portraits();
  }
  labels.groups.forEach((label,i)=>{
    const b=btn(label,'',()=>showGroup(i));b.value=String(i);groups.append(b);
  });
  const decals=group(t.sticker,'patches3d');
  const controls=tag('div','lettering3d'),input=tag('input','in');
  const label=tag('label','',t.text),count=tag('span','text-count3d');
  input.id=label.htmlFor='stickerText';
  input.autocomplete='off';input.spellcheck=false;input.placeholder=cleanText(name);
  input.value=draft.text;input.maxLength=12;
  controls.append(label,input,count,tag('p','',t.fallback));right.append(controls);
  function lettering(){
    selection(decals,draft.badge);controls.hidden=draft.badge==='none';
    count.textContent=Array.from(draft.text).length+' / 12';
    const text=draft.text||input.placeholder;
    for(const b of decals.children){
      if(b.value==='none'||b.dataset.text===text)continue;
      b.replaceChildren(stickerCanvas(b.value,text,168));
      b.dataset.text=text;
    }
  }
  badges.forEach(v=>{
    const b=btn(v==='none'?'∅':'','patch3d',()=>{
      draft.badge=v;angle=0;lettering();render();
    });
    b.title=t[v];b.setAttribute('aria-label',b.title);b.value=v;decals.append(b);
  });
  input.oninput=()=>{
    draft.text=cleanText(input.value);
    angle=0;lettering();render();
  };
  input.onblur=()=>input.value=draft.text;
  const hint=saveProfile?{es:'Se guarda en tu cuenta y se ve en tus mesas.',en:'Saved to your account and visible at your tables.',pl:'Zapis na koncie. Pionek będzie widoczny przy stołach.'}[lang]:t.local;
  const actions=tag('div','actions3d'),status=tag('span','',hint);status.setAttribute('role','status');
  actions.append(status,btn(t.save,'btn btn-p',async e=>{
    const save=e.currentTarget,chosen={...draft};
    save.disabled=true;
    try{
      if(saveProfile){
        if(!await saveProfile(chosen))throw Error();
      }else localStorage.setItem(storageKey(),JSON.stringify(chosen));
      if(d.open){onSave(chosen);d.close()}
    }catch{
      status.textContent=saveProfile?{es:'No se pudo guardar en tu cuenta.',en:'Could not save to your account.',pl:'Nie udało się zapisać na koncie.'}[lang]:t.error;
    }finally{save.disabled=false}
  }));
  columns.append(left,right);d.append(top,columns,actions);document.body.append(d);
  d.onclick=e=>{
    e.stopPropagation();
    const r=d.getBoundingClientRect();
    if(e.target===d&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))d.close();
  };
  d.addEventListener('keydown',e=>e.stopPropagation());
  d.onclose=()=>{
    clearTimeout(restore);clearTimeout(debounce);preview.close();d.remove();
    if(opener.isConnected)opener.focus({preventScroll:true});
  };
  selection(swatches,draft.tint);
  custom.classList.toggle('customized',!palette.includes(draft.tint));
  lettering();d.showModal();render();showGroup(Math.floor(styles.indexOf(draft.style)/8));
}
