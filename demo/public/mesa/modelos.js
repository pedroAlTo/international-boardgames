import * as T from './three.module.js';
import {beech,walnut,room,expression,paper,shadow} from './texturas.js';
import {outfit} from './vestuario.js';
import {stickerCanvas} from './pegatinas.js';

export const styles=['galera','gafas','corona','aventura','fiesta','cosmos','bruja','libre'];
export const colors=['#ef4e42','#ffc335','#ff9424','#27baa7','#ff6391','#4cacff','#bf7ef2','#94c53d'];
const moods=['moustache','smile','proud','wink','laugh','serious','wink','joy'];
const mesh=(g,m)=>new T.Mesh(g,m);
const mat=params=>new T.MeshStandardMaterial(params);
const wardrobe=new Map();
const faceGeo=new T.PlaneGeometry(1,1);
const patchGeo=new T.PlaneGeometry(.944,.551);

// La silueta se talla simétricamente a ambos lados de la cabeza.
function carving(){
  const profile=new T.Shape();
  profile.moveTo(0,2.175);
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
  for(const p of half)profile.bezierCurveTo(...p);
  for(let i=half.length-1;i>=0;i--){
    const [a,b,c,d]=half[i];
    const prev=half[i-1];
    profile.bezierCurveTo(-c,d,-a,b,prev?-prev[4]:0,prev?prev[5]:2.175);
  }
  profile.closePath();
  const g=new T.ExtrudeGeometry(profile,{depth:.55,bevelSegments:6,bevelSize:.065,bevelThickness:.065,curveSegments:11});
  g.translate(0,0,-.275);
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
  // Tres poses de la misma talla. Conservar las UV mantiene la veta continua en movimiento.
  const ramp=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
  g.morphAttributes.position=[];
  g.morphAttributes.normal=[];
  for(const side of [0,-1,1]){
    const pose=p.clone(),normalsPose=normal.clone();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(side===0){
        const weight=ramp(.405,.906,x)*ramp(.5,.79,y);
        const a=1.38*weight,c=Math.cos(a),s=Math.sin(a);
        const u=x-.5,v=y-1.17;
        pose.setXYZ(i,.5+c*u-s*v+.065*weight,1.17+s*u+c*v+.134*weight,z);
        const nx=normal.getX(i),ny=normal.getY(i);
        normalsPose.setXY(i,c*nx-s*ny,s*nx+c*ny);
      }else{
        const weight=ramp(.01,.26,side*x)*(1-ramp(.075,.68,y));
        pose.setXYZ(i,x+side*.096*weight,y+.165*weight,z+.1*weight);
      }
    }
    g.morphAttributes.position.push(pose);
    g.morphAttributes.normal.push(normalsPose);
  }
  return g;
}
const slab=carving();
export function figure(style,tint,sticker){
  const i=Math.max(0,styles.indexOf(style));
  if(!wardrobe.has(style)){
    const o=new T.Group();
    o.add(mesh(slab,mat({map:beech,color:colors[i],bumpMap:beech,bumpScale:.005,roughness:.36})),outfit(style));
    o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});
    wardrobe.set(style,o);
  }
  const obj=wardrobe.get(style).clone(),face=mesh(faceGeo,expression(moods[i]));
  face.position.set(0,1.755,.343);obj.add(face);
  if(tint){
    obj.children[0].material=obj.children[0].material.clone();
    obj.children[0].material.color.set(tint);
  }
  const shade=shadow(2.78,1.66,.94);
  let badge;
  if(sticker){
    const map=canvasMap(stickerCanvas(sticker.shape,sticker.text));
    const finish=mat({map,transparent:true,depthWrite:false,roughness:.48,
      alphaTest:.02,polygonOffset:true,polygonOffsetFactor:-1});
    badge=mesh(patchGeo,finish);
    badge.position.set(0,1.015,.344);badge.receiveShadow=true;obj.add(badge);
  }
  const joints=obj.children[0].morphTargetInfluences;
  return {obj,shade,color:tint||colors[i],
    mood(m){face.material=expression(m||moods[i])},
    release(){
      shade.geometry.dispose();shade.material.dispose();
      if(tint)obj.children[0].material.dispose();
      if(badge){badge.material.map.dispose();badge.material.dispose()}
    },
    pose(wave=0,stride=0){
      joints[0]=wave;
      joints[1]=Math.max(0,-stride);
      joints[2]=Math.max(0,stride);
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
function block(w,h,d,r,m,x,y,z){
  const o=mesh(roundBox(w,h,d,r),m);
  o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;
  return o;
}
const catalog=new Map();
function canvasMap(canvas){
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function boxArt(game){
  const src=game.cover||game.image;
  if(catalog.has(game.id))return catalog.get(game.id);
  const request=(async()=>{
    const img=new Image();img.crossOrigin='anonymous';img.src=src||'';
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    try{
      await img.decode();
      const f=Math.min(1,1024/Math.max(img.width,img.height));
      canvas.width=Math.round(img.width*f);canvas.height=Math.round(img.height*f);
      c.fillStyle='#242032';c.fillRect(0,0,canvas.width,canvas.height);
      c.drawImage(img,0,0,canvas.width,canvas.height);
    }catch{
      canvas.width=canvas.height=512;c.fillStyle='#4b307d';c.fillRect(0,0,512,512);
      c.fillStyle='#fff4bd';c.font='bold 34px sans-serif';c.textAlign='center';c.fillText(game.name,256,266,456);
    }
    const spine=document.createElement('canvas');spine.width=180;spine.height=768;
    const edge=spine.getContext('2d');
    edge.drawImage(canvas,0,0,canvas.width*.23,canvas.height,0,0,180,768);
    edge.fillStyle='#160b2680';edge.fillRect(0,0,180,768);
    edge.translate(90,384);edge.rotate(-Math.PI/2);edge.textAlign='center';edge.textBaseline='middle';
    edge.font='bold 55px Georgia';edge.shadowColor='#000';edge.shadowBlur=9;
    edge.fillStyle='#fff0c8';edge.fillText(game.name,0,0,663);
    return {map:canvasMap(canvas),edge:canvasMap(spine),ratio:canvas.width/canvas.height};
  })();
  catalog.set(game.id,request);return request;
}
export async function boxes(games){
  const arts=await Promise.all(games.map(boxArt));
  const group=new T.Group();
  // Diferentes alturas y profundidades evitan que las cajas secundarias tapen la primera.
  const layouts=[[],[[-4.51,-.48,4.35,4.14,.57]],[[-5.28,-.48,3.02,4.1,.54],[-3.14,.58,2.65,3.4,-.17]],
    [[-5.28,-.92,2.75,4.14,.55],[-3.14,.38,2.43,2.9,-.15],[-4.84,1.31,1.53,2.1,-.17]]];
  arts.forEach(({map,edge,ratio},i)=>{
    const [x,z,maxW,maxH,yaw]=layouts[arts.length][i];
    const h=Math.min(maxH,maxW/ratio),w=h*ratio,d=Math.min(.99,Math.max(w,h)*.222);
    const o=new T.Group();
    const lid=mat({map,bumpMap:paper,bumpScale:.0026,roughness:.61});
    const side=mat({map:edge,bumpMap:paper,bumpScale:.002,roughness:.65});
    const base=block(w-.04,h-.03,d*.2,.018,mat({color:0x493343}),0,h/2,-d*.40);
    const front=block(w,h,d*.81,.032,[side,side,side,side,lid,side],0,h/2,d*.097);
    o.add(base,front);
    const rig=new T.Group();
    rig.userData={x,z,yaw,halfWidth:w/2,longEdge:Math.max(w,h)};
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
