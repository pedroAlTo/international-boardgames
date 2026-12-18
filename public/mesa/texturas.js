import * as T from './three.module.js';

// Semilla fija: al volver a abrir la mesa se ven las mismas vetas.
let seed=7139;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const grid=Float32Array.from({length:65536},()=>rand()-.5);
const val=(x,y)=>grid[(x&255)+256*(y&255)];
function noise(x,y){
  const u=Math.floor(x),v=Math.floor(y);
  x-=u; y-=v; x*=x*(3-2*x); y*=y*(3-2*y);
  return (1-y)*((1-x)*val(u,v)+x*val(u+1,v))+y*((1-x)*val(u,v+1)+x*val(u+1,v+1));
}
function surface(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas.getContext('2d');
}
function texture(c){
  const map=new T.CanvasTexture(c.canvas);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  return map;
}
function grain(oak){
  const w=oak?1536:512,h=512,c=surface(w,h),pixels=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let u=x/w,v=y/h;
    if(!oak) [u,v]=[v,u+.23*v];
    const curve=v+.062*noise(u*2,v*4)+.011*noise(u*4,v*11)+.004*noise(9*u,33*v);
    const growth=curve*39+noise(u*2,curve*7)*4;
    const ring=Math.pow(.5+.5*Math.cos(growth*6.28),9);
    const fibers=noise(u*23,curve*305)*.15+noise(u*85,curve*420)*.15;
    const dent= Math.max(0,noise(42*u,372*curve)-.29)*1.24;
    const raw= .21*noise(u*4,curve*47)+.18*noise(u*3,curve*201)+fibers-dent-ring*.087 + (rand()-.5)*.11;
    const j=(y*w+x)*4;
    const level=oak?(.78+raw*.85+.22*noise(4*u,13*curve)):(.914+raw*.48);
    pixels.data[j]=level*(oak?166:255);
    pixels.data[j+1]=level*(oak?86:254);
    pixels.data[j+2]=level*(oak?49:250);
    pixels.data[j+3]=255;
  }
  c.putImageData(pixels,0,0);
  return texture(c);
}
export const beech=grain(false), walnut=grain(true);
const linen=surface(256,256);
for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const n=Math.floor(143+26*Math.sin(x*2)+18*Math.cos(y*2)+rand()*46);
  linen.fillStyle='rgb('+n+','+n+','+n+')'; linen.fillRect(x,y,1,1);
}
export const paper=texture(linen);
paper.wrapS=paper.wrapT=T.RepeatWrapping;
paper.repeat.set(3.2,3.2);

function cafe(){
  const c=surface(1440,540);
  const bg=c.createLinearGradient(0,0,0,540);
  bg.addColorStop(0,'#1c0c1e');bg.addColorStop(.63,'#482034');bg.addColorStop(1,'#190e19');
  c.fillStyle=bg;c.fillRect(0,0,1440,540);
  function glow(x,y,r,f){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,f);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  glow(1280,145,470,'#562e82'); glow(238,164,335,'#b34a2c');
  c.filter='blur(19px)';
  for(let x=0;x<1480;x+=210){
    c.fillStyle='#140c1c95'; c.fillRect(x,-30,42,480);
    for(let i=0;i<5;i++){
      const h=rand()*102+32;
      c.fillStyle=['#a03e3088','#281931','#8461bb55','#291729','#352048'][i];
      c.fillRect(x+42+31*i,274-h,22,h);
    }
  }
  c.fillStyle='#130b18';c.fillRect(0,264,1440,33);
  c.filter='none';
  for(const [x,y,r] of [[85,73,28],[433,135,18],[790,84,29],[1064,113,13],[1280,46,54],[1410,154,10]]){
    glow(x,y,4.7*r,'#ee6c2266');
    c.filter='blur(10px)';
    c.fillStyle='#160b15';c.fillRect(x-5,0,10,y);
    c.beginPath();c.arc(x,y,r*1.3,Math.PI,0);c.fillStyle='#c9541b';c.fill();
    c.fillStyle='#ffae48'; c.beginPath(); c.ellipse(x,y+3,r,.65*r,0,0,6.29); c.fill();
    c.fillStyle='#ffdfa0';c.beginPath();c.arc(x,y+4,r*.61,0,6.29);c.fill();c.filter='none';
  }
  for(let i=0;i<36;i++)glow(rand()*1440,125+rand()*177,rand()*21+6,rand()>.5?'#ff8b5577':'#ce65ff66');
  return texture(c);
}
export const room=cafe();
const faces=new Map();
// El visor reproduce los ojos de la expresión actual, también durante el salto.
export function visorEyes(mood,color='#8cffff'){
  const key=color+mood;
  if(faces.has(key))return faces.get(key);
  const c=surface(384,384);
  c.drawImage(expression(mood).map.image,0,0,384,216,0,0,384,216);
  c.globalCompositeOperation='source-in';
  c.fillStyle=color;c.fillRect(0,0,384,216);
  const m=new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false});
  faces.set(key,m);return m;
}
export function expression(mood){
  if(faces.has(mood))return faces.get(mood);
  const c=surface(384,384),ink='#28141d';
  c.scale(384,384);c.translate(.5,.5);c.lineCap='round';c.lineJoin='round';
  function dot(x,y,w,h,color=ink){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fill();
  }
  function line(a,b,x,y,u,v,l=.033){
    c.strokeStyle=ink;c.lineWidth=l;c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(x,y,u,v);c.stroke();
  }
  const sky=mood==='sky'||mood==='sky-right'||mood==='sky-left';
  const hello=mood==='hello'||mood==='hello-wink';
  const gaze=mood==='sky-right'?1:mood==='sky-left'?-1:0;
  for(const sign of [-1,1]){
    let x=.185*sign,y=-.055;
    if(sky){
      line(x-.061,y-.174,x,y-.245,x+.061,y-.174,.024);
      dot(x,y,.103,.119);
      dot(x,y,.085,.101,'#fff6df');
      // La esclerótica visible bajo el iris marca la dirección incluso con gafas.
      c.save();c.clip();
      const px=x+.041*gaze,py=y-(gaze?.045:.057);
      dot(px,py,.055,.061);
      dot(px-.014,py-.018,.016,.018,'#fff9e8');
      c.restore();
    }else if(mood==='stars'){
      c.beginPath();
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,r=i%2?.054:.112;
        c.lineTo(x+Math.sin(a)*r,y-Math.cos(a)*r);
      }
      c.closePath();c.strokeStyle=ink;c.lineWidth=.028;c.stroke();
      c.fillStyle='#ffdb59';c.fill();
      dot(x-.008,y-.02,.018,.018,'#fffce6');
    }else if(mood==='laugh'||mood==='joy'){
      line(x-.068,y+.026,x,y-.086,x+.068,y+.026,.041);
    }else if(mood==='proud'||mood==='impact'){
      line(x-.072,y-.014,x,y+.057,x+.072,y-.014,.041);
    }else if(mood==='serious'){
      line(x-.094,y+.018,x,y,x+.096,y-.02,.036);dot(x+.022,y+.032,.045,.052);
    }else if((mood==='wink'||mood==='bye'||mood==='hello-wink')&&sign===1){
      line(x+.054,y-.05,x-.022,y-.013,x-.055,y);
      line(x-.055,y,x+.03,y+.026,x+.066,y+.06);
    }else if(hello){
      dot(x,y,.056,.073);
      dot(x-.015,y-.026,.017,.02,'#fff4d9');
    }else{
      let a=mood==='oh';
      if(a)line(x-.055,y-.125,x,y-.187,x+.055,y-.125,.024);
      dot(x,y,a?.065:.048,a?.089:.073);
      dot(x-.014,y-.026,.013,.017,'#fff4d9');
    }
    if(hello||['joy','laugh','bye','wink'].includes(mood))dot(sign*.256,.055,.063,.029,'#e84b4266');
  }
  if(sky){
    dot(0,.181,.067,.079);
    c.save();c.clip();dot(.012,.253,.057,.032,'#ef7476');c.restore();
  }
  else if(hello)line(-.119,.129,-.01,.285,.119,.119,.039);
  else if(mood==='oh') dot(0,.154,.068,.091);
  else if(mood==='serious')line(-.072,.141,0,.118,.074,.136);
  else if(mood==='impact')line(-.046,.134,0,.15,.046,.134);
  else if(['joy','laugh','bye','stars'].includes(mood)){
    c.beginPath();c.moveTo(-.145,.077);c.quadraticCurveTo(0,.132,.146,.069);
    c.bezierCurveTo(.12,.292,-.1,.318,-.145,.077);
    c.fillStyle=ink;c.fill();c.save();c.clip();dot(.032,.246,.117,.077,'#ef7476');c.restore();
  }else if(mood!=='moustache')line(-.104,.107,-.004,.236,.11,.099,.038);
  const m=new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  faces.set(mood,m);return m;
}
export function shadow(w,d,alpha=.72){
  const s=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:soft,transparent:true,opacity:alpha,depthWrite:false}));
  s.rotation.x=-Math.PI/2;s.position.y=.006;return s;
}
const sh=surface(256,256),sg=sh.createRadialGradient(128,128,0,128,128,128);
sg.addColorStop(0,'#1d0510ff');sg.addColorStop(.48,'#190711b8');sg.addColorStop(.69,'#22091449');sg.addColorStop(1,'#22051500');
sh.fillStyle=sg;sh.fillRect(0,0,256,256);
const soft=texture(sh);
