// Arte impreso a doce veces el tamaño habitual en pantalla.
const W=768, H=448, cx=W/2;

function tint(c,...colors){
  const g=c.createLinearGradient(0,20,0,H-20);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
  return g;
}

function stroke(c,path,color,width){
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke(path);
}

function fill(c,path,color){
  c.fillStyle=color;
  c.fill(path);
}

function star(x,y,r){
  const p=new Path2D();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, k=i%2?r*.46:r;
    p[i?'lineTo':'moveTo'](x+k*Math.sin(a),y-k*Math.cos(a));
  }
  p.closePath();
  return p;
}

// Ajustar a los límites reales de la tinta también centra tildes y descendentes.
function title(c,text,y,w,h,ink,shadow){
  if(!text)return;
  c.save();
  c.font='800 240px Bricolage, "Arial Black", Arial, sans-serif';
  c.textAlign='center';
  c.textBaseline='alphabetic';
  const m=c.measureText(text);
  // Algunos motores solo dan la caja del primer tramo si hay glifos
  // de otra fuente, por ejemplo al combinar los dos juegos latinos.
  const inkWidth=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
  const partial=!(inkWidth>=m.width*.82);
  const bw=partial?m.width:inkWidth;
  const bh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
  const sx=w/(bw+10), sy=h/(bh+10);
  // Mantener el cuerpo de la letra alto también en nombres de más de 6 letras.
  c.translate(cx,y);
  c.scale(Math.min(sx,sy*1.07),Math.min(sy,sx*1.3));
  const dx=partial?0:(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2;
  const dy=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  c.lineWidth=9;
  c.strokeStyle=shadow;c.strokeText(text,dx,dy+7);
  c.lineWidth=4;
  c.strokeStyle=c.fillStyle=ink;
  c.strokeText(text,dx,dy);c.fillText(text,dx,dy);
  c.restore();
}

function etiqueta(c,text){
  const ink='#192e4e';
  const card=new Path2D();
  card.moveTo(123,55);card.lineTo(645,55);card.arcTo(717,55,717,126,69);
  card.lineTo(717,298);card.lineTo(621,393);card.lineTo(123,393);
  card.arcTo(51,393,51,321,72);card.lineTo(51,127);card.arcTo(51,55,123,55,72);card.closePath();
  stroke(c,card,ink,26);
  stroke(c,card,'#fff5ce',13);
  fill(c,card,'#f26423');
  c.save();c.clip(card);
  const paper=new Path2D();
  paper.roundRect(74,78,620,292,56);
  stroke(c,paper,'#b73515',8);
  fill(c,paper,tint(c,'#fffef3','#fff4d8','#ffdb9a'));
  c.save();
  c.setLineDash([17,14]);
  const seam=new Path2D();
  seam.roundRect(90,94,588,260,40);
  stroke(c,seam,'#ae653a',5);
  c.restore();
  stroke(c,new Path2D('M137 64H631 M100 71 Q76 82 66 105'),'#ffb457',6);
  title(c,text,216,537,195,ink,'#ed9963');
  c.restore();
  return card;
}

function escudo(c,text){
  const shield=new Path2D('M384 21 Q555 84 716 55 L705 195 C690 327 521 368 384 424 C247 368 78 327 63 195 L52 55 Q213 84 384 21Z');
  const gold=tint(c,'#fff1a8','#ffba41','#ffdb75','#e88528');
  stroke(c,shield,'#141b37',34);
  stroke(c,shield,gold,23);
  fill(c,shield,tint(c,'#284875','#192754','#0b1331'));
  c.save();
  c.clip(shield);
  fill(c,new Path2D('M0 0 H384 V448 H0Z'),'#91dcff0f');
  c.translate(cx,221);c.scale(.952,.91);c.translate(-cx,-221);
  stroke(c,shield,gold,5);
  c.restore();
  for(const x of [307,461])fill(c,star(x,313,34),gold);
  fill(c,new Path2D('M359 314 L384 305 409 314 384 323Z'),gold);
  title(c,text,180,519,165,'#fff2bf','#090c26');
  return shield;
}

function comic(c,text){
  const blast=new Path2D('M32 137 L150 115 105 53 237 97 282 22 367 82 453 25 484 92 646 44 620 110 725 108 677 197 738 253 666 277 699 356 542 336 533 408 415 359 335 422 298 347 157 399 173 329 53 342 97 257 30 221 98 184Z');
  stroke(c,blast,'#fff7dd',33);
  stroke(c,blast,'#191232',22);
  fill(c,blast,tint(c,'#ffe94f','#ffec29','#ffa018'));
  c.save();
  c.clip(blast);
  c.fillStyle='#ff7220';
  for(let j=0;j<20;j++)for(let i=0;i<32;i++){
    const x=i*24+(j%2)*12,y=j*24;
    const r=Math.min(9,Math.hypot((x-cx)*.44,y-221)*.095-7);
    if(r>0){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
  }
  c.restore();
  stroke(c,blast,'#191232',10);
  title(c,text,223,523,185,'#20122d','#ff5e39');
  return blast;
}

function neon(c,text){
  const outer=new Path2D('M131 48 H637 L720 131 V317 L637 400 H131 L48 317 V131Z');
  const inner=new Path2D('M144 78 H624 L690 144 V304 L624 370 H144 L78 304 V144Z');
  const lights=new Path2D('M48 193 V131 L131 48 H273 M495 400 H637 L720 317 V255');
  stroke(c,outer,'#150c39',32);
  stroke(c,outer,'#d872ff',18);
  fill(c,outer,tint(c,'#6628ab','#2e115b','#1d0c56','#5e2a99'));
  stroke(c,inner,'#9755fb',6);
  c.save();
  c.shadowColor='#12efff';c.shadowBlur=15;
  stroke(c,lights,'#00e9ff',20);
  stroke(c,lights,'#c4ffff',8);
  for(let i=0;i<3;i++){
    const x=i*35;
    stroke(c,new Path2D(`M${516+x} 61 l-18 29 M${200+x} 357 l-18 29`),'#52ffff',13);
  }
  c.restore();
  title(c,text,221,548,205,'#edffff','#2875de');
  return outer;
}

function corazon(c,text){
  const heart=new Path2D('M384 421 C330 384 44 284 54 151 C62 25 236 -36 384 86 C532 -36 706 25 714 151 C724 284 438 384 384 421Z');
  stroke(c,heart,'#74182d',41);
  stroke(c,heart,'#fff9ee',33);
  fill(c,heart,tint(c,'#ff424e','#eb1241','#a4083d'));
  stroke(c,new Path2D('M112 92 Q148 41 231 53'),'#ffbdb6',16);
  stroke(c,new Path2D('M510 67 Q573 33 622 67'),'#ff7b82',9);
  stroke(c,new Path2D('M308 357L384 393 451 361'),'#ff6377',8);
  title(c,text,188,510,166,'#fff9e9','#940836');
  return heart;
}

// Un canto de papel troquelado detrás de la tinta y una sombra corta de contacto.
function backing(c,outline,scale){
  c.save();
  c.globalCompositeOperation='destination-over';
  stroke(c,outline,tint(c,'#fffefa','#fffdf4','#efe5cf'),63);
  c.translate(0,7);
  stroke(c,outline,'#b19b83',64);
  c.translate(4,4);
  c.shadowColor='#210d1ae6';c.shadowBlur=12*scale;c.shadowOffsetY=6*scale;
  stroke(c,outline,'#250f204d',65);
  c.restore();
}

function laminate(c,outline){
  c.save();
  c.clip(outline);
  const reflection=c.createLinearGradient(98,72,546,442);
  for(const [offset,color] of [[0,'#ffffff3e'],[.237,'#ffffff0e'],[.24,'#ffffff51'],
    [.333,'#ffffff0a'],[.347,'#ffffff2e'],[.373,'#ffffff0c'],[.375,'#ffffff00'],
    [.8,'#ffffff00'],[.96,'#fffde92a'],[1,'#ffffff12']])reflection.addColorStop(offset,color);
  c.fillStyle=reflection;c.fillRect(0,0,W,H);
  stroke(c,outline,tint(c,'#ffffffce','#ffffff19','#110a232b'),10);
  c.restore();
}

function corner(c,scale){
  const fold=new Path2D('M738 306 Q665 300 635 331 Q617 352 625 419 Q686 380 738 306Z');
  const paper=c.createLinearGradient(644,328,694,380);
  paper.addColorStop(0,'#c7b498');paper.addColorStop(.4,'#fffef9');
  paper.addColorStop(.72,'#f6eddc');paper.addColorStop(1,'#cdba9d');
  c.save();
  c.shadowBlur=16*scale;c.shadowColor='#27152a80';c.shadowOffsetX=-5*scale;c.shadowOffsetY=-4*scale;
  fill(c,fold,paper);c.restore();
  stroke(c,fold,'#fffef3',5);
}

const designs={etiqueta,escudo,comic,neon,corazon};
export function stickerCanvas(shape,text,width=W){
  const canvas=document.createElement('canvas');
  const scale=width/W;
  canvas.width=width;canvas.height=Math.round(H*scale);
  const c=canvas.getContext('2d');
  c.scale(scale,scale);
  const fit=shape==='etiqueta'?.954:.865;
  c.translate(cx,H/2-5);c.scale(fit,fit);c.translate(-cx,-H/2);
  c.lineJoin=c.lineCap='round';
  const label=String(text??'').trim().normalize('NFC');
  const paint=Object.hasOwn(designs,shape)?designs[shape]:etiqueta;
  const outline=paint(c,label);
  backing(c,outline,scale);
  laminate(c,outline);
  if(shape==='etiqueta')corner(c,scale);
  return canvas;
}
