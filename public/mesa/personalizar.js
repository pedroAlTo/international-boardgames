import {Stage,portrait} from './escena.js';
import {styles,colors} from './modelos.js';
import {faces,restingFace} from './opciones.js';
import {expression} from './texturas.js';
import {stickerCanvas} from './pegatinas.js';

const palette=[colors[0],colors[2],colors[1],colors[7],colors[3],colors[5],'#5256dd',colors[6],colors[4],'#fae2ba','#354155'];
const badges=['none','etiqueta','escudo','comic','neon','corazon'];
const storageKey=id=>id?'ibg.meeple.v1.'+id:'ibg.meeple.v1';
const hex=v=>/^#[0-9a-f]{6}$/i.test(v);
const copy={
  es:['Personaliza tu meeple','Color de la madera','Otro color','Accesorio','Pegatina','Sin pegatina','Etiqueta','Escudo','Cómic','Neón','Corazón','Iniciales','Nombre','Guardar mi meeple','Arrastra para girar','Se guarda en este navegador.','Se usará tu apodo si lo dejas vacío.','No se ha podido guardar. Comprueba el almacenamiento del navegador.','Tú','Probar animación','Nombre corto','Tu meeple','Guardado','Volver al frente'],
  en:['Customize your meeple','Wood color','Custom color','Accessory','Sticker','No sticker','Label','Shield','Comic','Neon','Heart','Initials','Name','Save my meeple','Drag to rotate','Saved in this browser.','Leave blank to use your nickname.','Unable to save. Check browser storage.','You','Try animation','Short name','Your meeple','Saved','Face forward'],
  pl:['Dostosuj pionek','Kolor drewna','Inny kolor','Dodatek','Naklejka','Bez naklejki','Etykieta','Tarcza','Komiks','Neon','Serce','Inicjały','Imię','Zapisz mój pionek','Przeciągnij, aby obrócić','Zapis w tej przeglądarce.','Zostaw puste, aby użyć pseudonimu.','Zapis nie powiódł się. Sprawdź pamięć przeglądarki.','Ty','Sprawdź animację','Krótkie imię','Twój pionek','Zapisano','Obróć do przodu']
};
function clean(v,max){
  return Array.from(String(v||'').normalize('NFC').replace(/[\x00-\x1f]/g,'').trim()).slice(0,max).join('');
}
export function readLook(account){
  let data={},style='fiesta';
  try{
    const old=!account&&localStorage.getItem('ibg.wood');
    if(styles.includes(old))style=old;
    data=JSON.parse(localStorage.getItem(storageKey(account)))||{};
  }catch{}
  if(styles.includes(data.style))style=data.style;
  return {style,face:restingFace(style,data.face),tint:hex(data.tint)?data.tint:colors[styles.indexOf(style)%colors.length],
    badge:badges.includes(data.badge)?data.badge:'none',mode:data.mode==='name'?'name':'initials',
    name:clean(data.name,12),initials:clean(data.initials,3)};
}
function automatic(mode,nick){
  if(mode==='name')return clean(nick,12);
  return nick.trim().split(/[\s._-]+/u).filter(Boolean).map(w=>Array.from(w)[0]).slice(0,3).join('').toUpperCase();
}
export function outfitData(look,nick){
  const text=look[look.mode]||automatic(look.mode,nick);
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
  const draft={...look,face:restingFace(look.style,look.face)},t=copy[lang]||copy.es;
  const name=nick||t[18];
  const d=tag('dialog','closet3d'),top=tag('header',''),columns=tag('div','atelier3d');
  d.setAttribute('aria-labelledby','studioTitle');
  const title=tag('h3','',t[0]);title.id='studioTitle';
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
    c.setAttribute('aria-label',[t[21],labels.faces[faces.indexOf(draft.face)],labels.styles[styles.indexOf(draft.style)],figure().sticker?.text].filter(Boolean).join(' · '));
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
  playBar.append(btn(t[19],'btn btn-g btn-sm',play),btn('↺','ib',()=>{angle=0;rotate()}));
  playBar.lastChild.setAttribute('aria-label',t[23]);playBar.lastChild.title=t[23];
  left.append(room,tag('p','drag3d',t[14]),playBar);
  function group(label,cls){
    const header=tag('h4','',label),g=tag('div',cls);g.setAttribute('role','group');g.setAttribute('aria-label',label);
    right.append(header,g);return g;
  }
  const swatches=group(t[1],'palette3d');
  const picker=tag('input','');
  picker.type='color';picker.setAttribute('aria-label',t[2]);picker.value=draft.tint;
  function color(v){
    draft.tint=v;picker.value=v;selection(swatches,v);
    picker.parentElement.classList.toggle('customized',!palette.includes(v));
    render();clearTimeout(debounce);debounce=setTimeout(portraits,120);
  }
  for(const v of palette){
    const b=btn('','swatch3d',()=>color(v));b.value=v;b.style.setProperty('--swatch',v);
    b.setAttribute('aria-label',t[1]+' '+v);swatches.append(b);
  }
  const custom=tag('label','custom3d');custom.title=t[2];custom.append(picker);swatches.append(custom);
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
  const accessories=group(t[3],'looks3d');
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
  const decals=group(t[4],'patches3d');
  const controls=tag('div','lettering3d'),modes=tag('div','modes3d'),input=tag('input','in');
  input.autocomplete='off';input.spellcheck=false;
  controls.append(modes,input,tag('p','',t[16]));right.append(controls);
  function lettering(){
    selection(decals,draft.badge);controls.hidden=draft.badge==='none';
    selection(modes,draft.mode);
    const initials=draft.mode==='initials';
    input.maxLength=initials?3:12;
    input.setAttribute('aria-label',initials?t[11]:t[20]);
    input.placeholder=automatic(draft.mode,name);
    input.value=draft[draft.mode];
  }
  badges.forEach((v,i)=>{
    const b=btn(v==='none'?'∅':'','patch3d',()=>{
      draft.badge=v;angle=0;lettering();render();
    });
    if(i)b.append(stickerCanvas(v,'AB'));
    b.title=t[i+5];b.setAttribute('aria-label',b.title);b.value=v;decals.append(b);
  });
  for(const mode of ['initials','name']){
    const b=btn(t[mode==='name'?12:11],'',()=>{draft.mode=mode;angle=0;lettering();render()});
    b.value=mode;modes.append(b);
  }
  input.oninput=()=>{
    const initial=draft.mode==='initials';
    draft[draft.mode]=clean(initial?input.value.toUpperCase():input.value,initial?3:12);
    angle=0;render();
  };
  input.onblur=()=>input.value=draft[draft.mode];
  const hint=saveProfile?{es:'Se guarda en tu cuenta y se ve en tus mesas.',en:'Saved to your account and visible at your tables.',pl:'Zapis na koncie. Pionek będzie widoczny przy stołach.'}[lang]:t[15];
  const actions=tag('div','actions3d'),status=tag('span','',hint);status.setAttribute('role','status');
  actions.append(status,btn(t[13],'btn btn-p',async e=>{
    const save=e.currentTarget,chosen={...draft};
    save.disabled=true;
    try{
      if(saveProfile){
        if(!await saveProfile(chosen))throw Error();
      }else localStorage.setItem(storageKey(),JSON.stringify(chosen));
      if(d.open){onSave(chosen);d.close()}
    }catch{
      status.textContent=saveProfile?{es:'No se pudo guardar en tu cuenta.',en:'Could not save to your account.',pl:'Nie udało się zapisać na koncie.'}[lang]:t[17];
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
  lettering();d.showModal();render();showGroup(styles.indexOf(draft.style)>=8?1:0);
}
