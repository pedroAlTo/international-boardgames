import * as T from './three.module.js';
import {beech,walnut,room,expression,visorEyes,paper,shadow} from './texturas.js';
import {outfit,whiskers} from './vestuario.js';
import {styles,restingFace} from './opciones.js';
import {stickerCanvas} from './pegatinas.js';
import {coverImage} from './portadas.js';

export {styles};
export const colors=['#ef4e42','#ffc335','#ff9424','#27baa7','#ff6391','#4cacff','#bf7ef2','#94c53d'];
const mesh=(g,m)=>new T.Mesh(g,m);
const mat=params=>new T.MeshStandardMaterial(params);
const wardrobe=new Map();
const faceGeo=new T.PlaneGeometry(1,1);
const patchGeo=new T.PlaneGeometry(.985,.575,20,12);
// El adhesivo se levanta ligeramente junto al borde, de modo que el reflejo
// del barniz responde al giro de la pieza.
const patchVertices=patchGeo.attributes.position;
for(let i=0;i<patchVertices.count;i++){
  const x=patchVertices.getX(i),y=patchVertices.getY(i);
  patchVertices.setZ(i,.006*Math.sin(10*x+4*y)**2+.017*Math.max(0,2*x-3*y-.94)**2);
}
patchGeo.computeVertexNormals();

// El brazo es una pieza rígida. Ambas tallas comparten el dibujo de la veta en reposo.
const shoulder=new T.Vector3(.435,1.175,0);
function carving(arm=false,twoArms=false){
  const profile=new T.Shape();
  const half=[
    [ .346,2.175,.542,1.805,.337,1.51 ],
    [ .307,1.467,.321,1.434,.393,1.412 ],
    [ .633,1.329,.872,1.21,.96,1.035 ],
    [1.046,.863,.854,.778,.706,.833 ],
    [ .516,.903,.445,.959,.437,.892 ],
    [ .403,.595,.701,.347,.758,.178 ],
    [ .785,.098,.744,.065,.692,.065 ],
    [ .593,.065,.409,.065,.341,.065 ],
    [ .174,.065,.152,.432,0,.432 ]
  ];
  if(arm){
    profile.moveTo(.393,1.412);
    for(const p of half.slice(2,4))profile.bezierCurveTo(...p);
    profile.bezierCurveTo(.54,.895,.392,.927,.314,.99);
    profile.bezierCurveTo(.165,1.108,.198,1.37,.393,1.412);
  }else{
    profile.moveTo(0,2.175);
    const body=[...half.slice(0,2),[.49,1.374,.526,1.294,.519,1.19],
      [.51,1.03,.447,.973,.437,.892],...half.slice(5)];
    for(const p of body)profile.bezierCurveTo(...p);
    const left=twoArms?body:half;
    for(let i=left.length-1;i>=0;i--){
      const [a,b,c,d]=left[i];
      const prev=left[i-1];
      profile.bezierCurveTo(-c,d,-a,b,prev?-prev[4]:0,prev?prev[5]:2.175);
    }
  }
  profile.closePath();
  const depth=arm?(twoArms ? .39 : .542):.55;
  const g=new T.ExtrudeGeometry(profile,{depth,bevelSegments:6,bevelSize:.065,bevelThickness:.065,curveSegments:11});
  g.translate(0,0,-depth/2);
  const {position:p,uv,normal}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i),z=p.getZ(i);
    uv.setXY(i,.5+.354*x+.28*(z-.34),.05+.392*y+.147*(z-.34));
  }
  // Promediar las normales compartidas en el canto biselado.
  const normals=new Map(),tmp=new T.Vector3(),keys=[];
  for(let i=0;i<p.count;i++){
    const k=[p.getX(i),p.getY(i),p.getZ(i)].map(n=>n.toFixed(5)).join(',');
    keys.push(k);
    if(!normals.has(k))normals.set(k,new T.Vector3());
    normals.get(k).add(tmp.fromBufferAttribute(normal,i));
  }
  keys.forEach((k,i)=>{const n=normals.get(k).normalize();normal.setXYZ(i,n.x,n.y,n.z)});
  if(arm)return g.translate(-shoulder.x,-shoulder.y,0);
  // Solo se animan los pies al correr para dejar hueco.
  const ramp=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
  g.morphAttributes.position=[];
  g.morphAttributes.normal=[];
  for(const side of [-1,1]){
    const pose=p.clone(),normalsPose=normal.clone();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const weight=ramp(.01,.26,side*x)*(1-ramp(.075,.68,y));
      pose.setXYZ(i,x+side*.096*weight,y+.165*weight,z+.1*weight);
    }
    g.morphAttributes.position.push(pose);
    g.morphAttributes.normal.push(normalsPose);
  }
  return g;
}
const slab=carving(),armShape=carving(true);
let podiumBody,podiumArm;
export function figure(style,tint,sticker,faceId,twoArms=false){
  const i=Math.max(0,styles.indexOf(style))%colors.length;
  const resting=restingFace(style,faceId);
  if(!wardrobe.has(style)){
    const o=new T.Group();
    o.add(mesh(slab,mat({map:beech,color:colors[i],bumpMap:beech,bumpScale:.005,roughness:.36})),outfit(style));
    o.traverse(m=>{
      if(!m.isMesh)return;
      m.castShadow=!m.material.transparent;m.receiveShadow=true;
      // La lente transparente queda por delante de la expresión impresa.
      if(m.material.transparent)m.renderOrder=2;
    });
    wardrobe.set(style,o);
  }
  const pumpkin=style==='calabaza',visor=style==='solar'||pumpkin;
  const printFace=visor?m=>visorEyes(m,pumpkin?'#ffdc62':undefined):expression;
  const obj=wardrobe.get(style).clone(),face=mesh(faceGeo,printFace(resting));
  face.position.set(0,pumpkin?1.84:1.755,pumpkin?.509:visor?.593:.343);obj.add(face);
  if(visor)face.scale.set(pumpkin?1.27:1.15,.62,1);
  if(!visor&&resting==='moustache')obj.add(whiskers());
  if(tint){
    obj.children[0].material=obj.children[0].material.clone();
    obj.children[0].material.color.set(tint);
  }
  const arm=mesh(twoArms?(podiumArm??=carving(true,true)):armShape,obj.children[0].material);
  arm.position.copy(shoulder);arm.castShadow=arm.receiveShadow=true;obj.add(arm);
  const left=twoArms?arm.clone():null;
  if(left){
    obj.children[0].geometry=podiumBody??=carving(false,true);
    left.scale.x=-1;left.position.x=-shoulder.x;obj.add(left);
  }
  const shade=shadow(2.78,1.66,.94);
  let badge;
  if(sticker){
    const map=canvasMap(stickerCanvas(sticker.shape,sticker.text));
    const finish=mat({map,transparent:true,depthWrite:false,roughness:.32,bumpMap:paper,bumpScale:.0012,
      alphaTest:.02,polygonOffset:true,polygonOffsetFactor:-1});
    badge=mesh(patchGeo,finish);
    badge.position.set(0,1.015,.346);badge.rotation.z=.064;badge.receiveShadow=true;obj.add(badge);
  }
  const joints=obj.children[0].morphTargetInfluences;
  return {obj,shade,color:tint||colors[i],
    mood(m){face.material=printFace(m||resting)},
    release(){
      shade.geometry.dispose();shade.material.dispose();
      if(tint)obj.children[0].material.dispose();
      if(badge){badge.material.map.dispose();badge.material.dispose()}
    },
    pose(wave=0,stride=0){
      arm.rotation.z=wave*1.04;
      if(left)left.rotation.z=-arm.rotation.z;
      joints[0]=Math.max(0,-stride);
      joints[1]=Math.max(0,stride);
    },
    // Los brazos giran desde los hombros y se encuentran delante del pecho.
    clap(raise,contact){
      if(!left)return;
      const yaw=raise*(.86+1.09*contact),tilt=raise*.44;
      arm.position.z=left.position.z=.29*raise;
      arm.rotation.set(0,-yaw,tilt,'YZX');
      left.rotation.set(0,yaw,-tilt,'YZX');
    }};
}

function roundBox(w,h,d,r){
  const g=new T.BoxGeometry(w,h,d,6,6,6);
  const {position:p,normal:n,uv}=g.attributes;
  const inner=new T.Vector3(w/2-r,h/2-r,d/2-r);
  const v=new T.Vector3(),q=new T.Vector3(),a=new T.Vector3(),lo=inner.clone().negate();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    // Muestrear sólo el borde; la superficie plana mantiene sus proporciones.
    for(const k of ['x','y','z']){
      const f=v[k]/(inner[k]+r);
      if(Math.abs(f)>.01)v[k]=Math.sign(f)*(inner[k]+(Math.abs(f)*1.5-.5)*r);
    }
    q.copy(v).clamp(lo,inner);a.subVectors(v,q).normalize();v.copy(q).addScaledVector(a,r);
    if(Math.abs(n.getZ(i))>.5)uv.setXY(i,.5+v.x/w,.5+v.y/h);
    else if(Math.abs(n.getX(i))>.5)uv.setXY(i,.5-v.z/d*n.getX(i),.5+v.y/h);
    else uv.setXY(i,.5+v.x/w,.5-v.z/d*n.getY(i));
    p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,a.x,a.y,a.z);
  }
  return g;
}
export function block(w,h,d,r,m,x,y,z){
  const o=mesh(roundBox(w,h,d,r),m);
  o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;
  return o;
}
const catalog=new Map();
function canvasMap(canvas){
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function titleArt(cover,title){
  const label=document.createElement('canvas');
  label.width=900;label.height=180;
  const ink=label.getContext('2d');
  ink.drawImage(cover,0,0,cover.width,cover.height*.28,0,0,900,180);
  const wash=ink.createLinearGradient(0,0,900,0);
  wash.addColorStop(0,'#1c102476');wash.addColorStop(.24,'#180f22d8');wash.addColorStop(1,'#180f22bc');
  ink.fillStyle=wash;ink.fillRect(0,0,900,180);
  ink.strokeStyle='#ffdf9777';ink.lineWidth=3;ink.strokeRect(12,10,876,160);
  ink.drawImage(cover,26,22,136,136);
  ink.textAlign='center';ink.textBaseline='middle';
  ink.font='bold 80px Georgia';ink.fillStyle='#ffedc5';ink.shadowColor='#080210';ink.shadowBlur=6;
  const words=title.trim().split(/\s+/);
  if(ink.measureText(title).width>810&&words.length>1){
    let cut=1,best=Infinity;
    for(let i=1;i<words.length;i++){
      const width=Math.max(...[words.slice(0,i),words.slice(i)].map(part=>ink.measureText(part.join(' ')).width));
      if(width<best){best=width;cut=i}
    }
    ink.font='bold 67px Georgia';
    ink.fillText(words.slice(0,cut).join(' '),503,59,645);
    ink.fillText(words.slice(cut).join(' '),503,126,645);
  }else ink.fillText(title,503,94,645);
  const vertical=document.createElement('canvas');vertical.width=180;vertical.height=900;
  const side=vertical.getContext('2d');side.translate(0,900);side.rotate(-Math.PI/2);side.drawImage(label,0,0);
  return {edge:canvasMap(vertical),bottom:canvasMap(label)};
}
function boxArt(game){
  const key=JSON.stringify([game.id,game.cover,game.image,game.name]);
  if(catalog.has(key))return catalog.get(key);
  const request=(async()=>{
    let retry=false;
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    try{
      const img=await coverImage(game);
      const f=Math.min(1,1024/Math.max(img.width,img.height));
      canvas.width=Math.round(img.width*f);canvas.height=Math.round(img.height*f);
      c.fillStyle='#242032';c.fillRect(0,0,canvas.width,canvas.height);
      c.drawImage(img,0,0,canvas.width,canvas.height);
    }catch{
      retry=!!(game.cover||game.image);
      if(retry)catalog.delete(key);
      canvas.width=canvas.height=512;c.fillStyle='#4b307d';c.fillRect(0,0,512,512);
      c.fillStyle='#fff4bd';c.font='bold 34px sans-serif';c.textAlign='center';c.fillText(game.name,256,266,456);
    }
    return {map:canvasMap(canvas),...titleArt(canvas,game.name),ratio:canvas.width/canvas.height,retry};
  })();
  catalog.set(key,request);return request;
}
export async function boxes(games){
  const arts=await Promise.all(games.map(boxArt));
  const group=new T.Group();
  group.userData.retry=arts.some(art=>art.retry);
  arts.forEach(({map,edge,bottom,ratio},i)=>{
    const h=Math.min(4.05,4.2/ratio),w=h*ratio,d=Math.max(w,h)*.245;
    const o=new T.Group();
    const lid=mat({map,bumpMap:paper,bumpScale:.0026,roughness:.61});
    const side=mat({map:edge,bumpMap:paper,bumpScale:.002,roughness:.65});
    const title=mat({map:bottom,bumpMap:paper,bumpScale:.002,roughness:.65});
    const base=block(w-.04,h-.03,d*.17,.018,mat({color:0x493343}),0,0,-d*.415);
    const front=block(w,h,d*.83,.032,[side,side,title,title,lid,side],0,0,d*.085);
    o.add(base,front);
    const rig=new T.Group();
    rig.userData={id:games[i].id,w,h,d};
    const shade=shadow(w*1.6,d*2,.95);shade.position.z=.084;
    rig.add(o,shade);group.add(rig);
  });
  return group;
}
export function disposeGroup(group){
  const ms=new Set();
  group.traverse(o=>{if(o.isMesh){o.geometry.dispose();[o.material].flat().forEach(m=>ms.add(m))}});
  ms.forEach(m=>m.dispose());
}
export function environment(table=true){
  const s=new T.Scene();if(table)s.background=room;
  s.add(new T.HemisphereLight(0xfff1fb,0xffbb95,.96));
  function sun(x,y,z,c,strength){
    const l=new T.DirectionalLight(c,strength);l.position.set(x,y,z);s.add(l);return l;
  }
  const main=sun(-6,7,5,0xffe6c6,2.45);
  main.castShadow=true;main.shadow.mapSize.set(1024,512);
  Object.assign(main.shadow.camera,{left:-8,right:8,bottom:-5,top:6,near:.1,far:24});
  main.shadow.normalBias=.018;main.shadow.bias=-.0002;main.shadow.radius=3;
  sun(6,3,-4,0xb992ff,3.85);
  sun(-5,3,-5,0xffbb70,4.5);
  sun(2,2,6,0xfff4ff,1.04);
  if(!table)return s;
  const wood=mat({map:walnut,bumpMap:walnut,bumpScale:.003,roughness:.31});
  const edge=mat({map:walnut,color:0xdbac9f,bumpMap:walnut,bumpScale:.002,roughness:.4});
  const top=block(15.85,.435,4.3,.18,[edge,edge,wood,edge,edge,edge],0,-.2175,0);
  const {uv,normal}=top.geometry.attributes;
  for(let i=0;i<uv.count;i++){
    if(Math.abs(normal.getZ(i))>.08)uv.setY(i,.61+uv.getY(i)*.143);
  }
  top.castShadow=false;s.add(top);
  const lower=mat({color:0x8e5e5a,map:walnut,roughness:.6});
  s.add(block(14.55,.29,3.5,.07,lower,0,-.567,0));
  s.add(block(14.55,.021,3.513,.006,mat({color:0xf9bd65,metalness:.3}),0,-.58,0));
  for(let x of [-5.83,5.83]){
    s.add(block(.82,2,1.17,.145,lower,x,-1.69,1.01));
  }
  return s;
}
export function camera(){
  const cam=new T.PerspectiveCamera(14.24,2.5,.1,80);
  cam.position.set(0,4.08,23);cam.lookAt(0,1.51,0);return cam;
}
