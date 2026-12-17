import * as T from './three.module.js';
import {figure,boxes,disposeGroup,environment,camera} from './modelos.js';

const clamp=v=>Math.min(1,Math.max(0,v));
const smooth=v=>(v=clamp(v),v*v*(3-2*v));
const mix=(a,b,t)=>a+(b-a)*t;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let gl;
export function renderer(){
  if(!gl){
    gl=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
    gl.setClearColor(0,0);
  }
  return gl;
}
// Una sola superficie WebGL compartida. Las fichas inactivas conservan una instantánea.
function paint(scene,cam,canvas,w,h){
  const r=renderer();
  if(r.domElement.width!==w||r.domElement.height!==h)r.setSize(w,h,false);
  r.render(scene,cam);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,w,h);ctx.drawImage(r.domElement,0,0);
}
const portraits=new Map();
export function portrait(style,tint){
  if(portraits.get(style)?.tint!==tint||!portraits.has(style)){
    const s=environment(false),cam=camera(),c=document.createElement('canvas'),p=figure(style,tint);
    cam.aspect=1;cam.position.set(1.72,2.77,13.4);cam.lookAt(0,1.46,0);cam.updateProjectionMatrix();
    s.children.forEach(o=>o.castShadow=false);
    s.add(p.obj);paint(s,cam,c,156,156);portraits.set(style,{tint,url:c.toDataURL()});
    p.release();
  }
  return portraits.get(style).url;
}
function slot(i,n){
  if(n===1)return {x:1.75,z:0,yaw:-.31,size:1.23};
  const scale=Math.min(1.11,4.22/Math.max(3,n));
  const step=Math.min(2.42,8.48/Math.max(n,1));
  return {x:2.33+(i-(n-1)*.5)*step,z:[.23,-.27,.42,-.22,.28,-.38][i%6],
    yaw:[.47,.165,-.37,-.56,-.44,-.49][i%6],size:scale};
}
function anchor(p){
  return {x:p.obj.position.x,z:p.obj.position.z,size:p.obj.scale.x,yaw:p.obj.rotation.y};
}
function position(p,spot,y=0,tilt=0,turn=0,pitch=0){
  const {x,z,size,yaw}=spot;
  p.obj.scale.setScalar(size);
  p.obj.position.set(x,y+(Math.abs(Math.sin(tilt))*.69+Math.abs(Math.sin(pitch))*.29)*size,z);
  p.obj.rotation.set(pitch,yaw+turn,tilt,'YXZ');
  p.shade.position.set(x+.053,.005,z);
  p.shade.scale.setScalar(size*(1+Math.max(0,y)*.3));
  p.shade.material.opacity=.95*clamp(1-y*.68);p.shade.visible=z>-1.9;
}
function acclimate(p,to,t){
  const at={};
  for(const key in to)at[key]=mix(p.from[key],to[key],t);
  return at;
}
// Primero siguen la trayectoria con la mirada, luego dan varios pasos rápidos.
// Los vecinos del aterrizaje reaccionan antes que los extremos de la fila.
function makeRoom(p,to,target,t){
  const dx=target.x-to.x,side=Math.sign(dx),distance=Math.abs(dx);
  const delay=Math.min(.07,distance*.012);
  const alert=smooth((t-delay)/.13);
  const run=clamp((t-.18-delay)/.33);
  const step=Math.PI*4*run;
  const energy=Math.sin(Math.PI*run);
  const stride=Math.sin(step)*energy;
  const point=acclimate(p,to,smooth(run));
  const away=Math.sign(to.x-p.from.x)||-side;
  point.x+=side*.085*alert*(1-run)+away*.1*energy*run;
  point.z+=.12*energy;
  const follow=alert*(1-smooth((t-.55)/.18));
  const turn=alert*(1-smooth((t-.74)/.22));
  const yaw=Math.atan2(dx,Math.max(1.6,target.z-point.z+2.25))*.69;
  const lean=side*.073*follow-away*.16*energy+.062*stride;
  const hop=.125*energy*Math.abs(Math.sin(step))+.071*Math.sin(Math.PI*clamp((t-.72)/.1));
  const pitch=-Math.atan2(4.5,Math.max(distance,1.3))*.45*follow;
  p.pose(0,stride);
  p.mood(alert<.38?null:t<.695?(distance<.45?'sky':side>0?'sky-right':'sky-left'):t<.77?'impact':t<.93?'hello':null);
  position(p,point,hop,lean,(yaw-point.yaw)*turn,pitch);
}
export class Stage{
  constructor(studio=false){
    this.studio=studio;
    renderer();this.scene=environment();this.cam=camera();this.canvas=document.createElement('canvas');
    this.people=[];this.lit=null;this.note=document.createElement('span');this.note.className='say3d';
    this.note.setAttribute('role','status');this.note.hidden=true;
    this.canvas.setAttribute('role','img');
    if(studio){
      this.cam.position.set(1.75,3.8,20);
      this.cam.lookAt(1.75,1.69,0);
      this.scene.background=this.scene.background.clone();
    }
    this.resize=new ResizeObserver(()=>this.draw());
    this.resize.observe(this.canvas);
    this.canvas.onpointermove=e=>{if(e.pointerType==='mouse')this.hover(e)};
    this.canvas.onpointerleave=e=>{if(e.pointerType==='mouse')this.highlight(null)};
    this.canvas.onclick=e=>this.hover(e,true);
  }
  attach(el){
    this.host=el;el.append(this.canvas,this.note);
  }
  async games(list,drop=false){
    const key=list.map(g=>g.id).join();
    if(key===this.key){
      if(drop&&this.box&&this.boxKey===key)this.dropBoxes();
      return;
    }
    this.key=key;
    const set=await boxes(list);
    if(this.closed||key!==this.key){disposeGroup(set);return}
    this.finishBoxes?.();
    if(this.box){this.scene.remove(this.box);disposeGroup(this.box)}
    this.box=set;this.boxKey=key;this.scene.add(set);
    this.spreadBoxes(this.people.length?0:1);
    if(drop)this.dropBoxes();else this.draw();
  }
  spreadBoxes(open){
    if(!this.box)return;
    const count=this.box.children.length;
    this.box.children.forEach((rig,i)=>{
      const {x,z,yaw,longEdge}=rig.userData;
      const center=(i-(count-1)*.5)*(count===3?4.06:4.48);
      const size=count===1?1:(count===3?3.29:3.74)/longEdge;
      rig.scale.setScalar(mix(1,size,open));
      const front=i===2?.35*Math.sin(Math.PI*open):0;
      rig.position.set(mix(x,center,open),0,mix(z,z*.65,open)+front);
      rig.rotation.y=mix(yaw,i%2?-.31:.34,open);
    });
  }
  dropBoxes(){
    if(!this.box||this.moving)return;
    this.finishBoxes?.();this.resetGreeting();
    const bounds=this.host.getBoundingClientRect();
    if(bounds.top<115||bounds.bottom>innerHeight-20)this.host.scrollIntoView({block:'center',behavior:'instant'});
    if(reduced.matches){this.draw();return}
    this.host.dataset.motion='boxes';
    const start=performance.now()+120;
    // Pivotar sobre la esquina que toca la mesa. La sombra permanece sobre la madera.
    const step=elapsed=>{
      this.box.children.forEach((rig,i)=>{
        const [pack,shade]=rig.children;
        const t=elapsed-i*385;
        const f=clamp(t/875),b=clamp((t-875)/615);
        const sign=i%2?1:-1;
        const angle=sign*(f<1?.155*(1-f)*Math.cos(3.2*f):.096*Math.sin(4*Math.PI*b)*(1-b)**2);
        const height=f<1?5.15*(1-f*f):.5*Math.abs(Math.sin(2.5*Math.PI*b))*(1-b)**2;
        pack.rotation.set(0,sign*.31*(1-f),angle,'YXZ');
        pack.position.y=height+rig.userData.halfWidth*Math.abs(Math.sin(angle));
        shade.scale.setScalar(1+height*.18);
        shade.material.opacity=.95*clamp(1-height*.48);
      });
    };
    const duration=1490+(this.box.children.length-1)*385;
    this.finishBoxes=()=>{
      cancelAnimationFrame(this.boxFrame);this.finishBoxes=null;
      this.host.removeAttribute('data-motion');
      step(duration);this.draw();
    };
    const frame=now=>{
      if(now-start>=duration){this.finishBoxes();return}
      step(now-start);this.draw(true);
      this.boxFrame=requestAnimationFrame(frame);
    };
    frame(start);
  }
  draw(motion=false){
    if(!this.host?.isConnected||!this.canvas.clientWidth||(!this.box&&!this.studio))return;
    if(this.studio){
      this.cam.aspect=this.canvas.clientWidth/Math.max(this.canvas.clientHeight,1);
      const crop=Math.min(1,this.cam.aspect/(1440/540));
      this.scene.background.repeat.x=crop;
      this.scene.background.offset.x=.5*(1-crop);
      this.cam.fov=2*Math.atan(Math.max(4.53,3.4/this.cam.aspect)/40)*180/Math.PI;
      this.cam.updateProjectionMatrix();
    }
    const width=Math.round(Math.min(motion?1000:1540,this.canvas.clientWidth*Math.max(1.45,devicePixelRatio)));
    paint(this.scene,this.cam,this.canvas,width,Math.round(width/this.cam.aspect));
    this.host.dataset.loaded='1';
  }
  add(data){
    const p={...data,...figure(data.style,data.tint,data.sticker)};
    this.scene.add(p.obj,p.shade);return p;
  }
  remove(p){
    this.scene.remove(p.obj,p.shade);p.release();
  }
  locate(p){
    const v=new T.Vector3(0,3.12,0).applyMatrix4(p.obj.matrixWorld).project(this.cam);
    const side=this.note.offsetWidth/2+5,w=this.host.clientWidth;
    this.note.style.left=Math.max(side,Math.min(w-side,(v.x+1)*w/2))+'px';
    this.note.style.top=Math.max(this.note.offsetHeight+4,(1-v.y)*this.host.clientHeight/2)+'px';
  }
  hover(e,tap=false){
    if(this.moving)return;
    const rect=this.canvas.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.x)/rect.width*2-1,1-2*(e.clientY-rect.y)/rect.height),this.cam);
    let p,nearest=Infinity;
    for(const piece of this.people){
      const hit=ray.intersectObject(piece.obj,true)[0];
      if(hit&&hit.distance<nearest){nearest=hit.distance;p=piece}
    }
    this.canvas.style.cursor=p?'pointer':'default';
    this.highlight(tap&&p?.id===this.lit?null:p?.id??null);
  }
  resetGreeting(){
    cancelAnimationFrame(this.greetFrame);
    this.lit=null;this.note.hidden=true;
    this.people.forEach((p,i)=>{
      p.pose();p.mood();p.gaze=0;p.hand=0;p.raised=0;
      position(p,slot(i,this.people.length));
    });
  }
  highlight(id){
    if(this.moving||this.finishBoxes||this.lit===id)return;
    cancelAnimationFrame(this.greetFrame);
    this.lit=id;
    const active=this.people.find(p=>p.id===id);
    this.note.hidden=!active;
    if(active)this.note.textContent=this.greeting+' · '+active.name;
    const start=performance.now();
    const poses=this.people.map((p,i)=>({
      p,home:slot(i,this.people.length),gaze:p.gaze||0,hand:p.hand||0,
      tilt:p.obj.rotation.z,raised:p.raised||0
    }));
    const frame=now=>{
      const ms=reduced.matches?1500:Math.max(0,now-start);
      const done=ms>=(active?1420:360);
      for(const {p,home,gaze,hand,tilt,raised} of poses){
        const selected=p===active;
        const ease=smooth(ms/(selected?425:360));
        p.gaze=mix(gaze,selected?1:0,ease);
        const cycle=clamp((ms-245)/1120);
        const lift=smooth(cycle*4)*(1-smooth((cycle-.74)/.26));
        const swing=Math.sin(4*Math.PI*cycle);
        p.hand=hand*(1-ease)+(selected?lift*(.82+.18*swing):0);
        p.raised=raised*(1-ease)+(selected?.075*Math.sin(Math.PI*clamp(ms/560))**2:0);
        const rock=tilt*(1-ease)+(selected?lift*(.039+.046*swing):0);
        const front=Math.atan2(-home.x,this.cam.position.z-home.z);
        p.pose(p.hand);
        p.mood(p.gaze>.46?(selected&&ms>555&&ms<755?'hello-wink':'hello'):null);
        position(p,home,p.raised,rock,(front-home.yaw)*p.gaze,-.084*p.gaze);
      }
      this.draw();
      if(active)this.locate(active);
      if(!done)this.greetFrame=requestAnimationFrame(frame);
    };
    frame(start);
  }
  // Las altas y bajas se deducen de las identidades confirmadas, nunca de un clic pendiente.
  update(list,bye,instant=false){
    const key=JSON.stringify(list);
    if(key===this.peopleKey)return;
    this.finishBoxes?.();this.finish?.();this.resetGreeting();
    const first=this.peopleKey===undefined,old=this.people;
    this.peopleKey=key;
    const next=list.map(d=>old.find(p=>p.id===d.id&&p.style===d.style&&p.tint===d.tint&&
      p.sticker?.shape===d.sticker?.shape&&p.sticker?.text===d.sticker?.text)||this.add(d));
    const gone=old.filter(p=>!next.includes(p));
    gone.forEach(p=>{if(next.some(n=>n.id===p.id)){p.obj.visible=false;p.shade.visible=false}});
    const added=next.filter(p=>!old.includes(p));
    const departing=gone.find(p=>!next.some(n=>n.id===p.id));
    const arriving=added.find(p=>!old.some(o=>o.id===p.id))||added[0];
    const actor=departing||arriving;
    next.forEach((p,i)=>{
      p.name=list[i].name;
      p.from=old.includes(p)?anchor(p):slot(i,next.length);
    });
    if(departing)departing.from=anchor(departing);
    this.people=next;
    const settle=()=>{
      cancelAnimationFrame(this.raf);this.moving=false;this.finish=null;
      this.note.hidden=true;this.host.removeAttribute('data-motion');
      this.spreadBoxes(next.length?0:1);
      gone.forEach(p=>this.remove(p));
      next.forEach((p,i)=>{p.mood();p.pose();position(p,slot(i,next.length))});this.draw();
    };
    if(instant||first||!actor||reduced.matches||(!departing&&old.some(p=>p.id===actor.id))){settle();return}
    this.finish=settle;this.moving=true;
    if(actor.mine){
      const bounds=this.host.getBoundingClientRect();
      if(bounds.top<110||bounds.bottom>innerHeight-30)this.host.scrollIntoView({block:'center',behavior:'instant'});
    }
    const welcome=!departing&&old.length>0&&!old.some(p=>p.id===arriving.id);
    const landing=welcome?slot(next.indexOf(arriving),next.length):null;
    const duration=departing?2180:welcome?2370:1860;
    this.host.dataset.motion=departing?'leave':'join';
    const start=performance.now()+85;
    const frame=now=>{
      const t=clamp((now-start)/duration);
      if(t>=1){settle();return}
      if(!old.length)this.spreadBoxes(1-smooth(t/.35));
      if(!next.length)this.spreadBoxes(smooth((t-.65)/.35));
      next.forEach((p,i)=>{
        const to=slot(i,next.length);
        if(welcome&&p!==arriving){makeRoom(p,to,landing,t);return}
        const point=acclimate(p,to,smooth(departing?(t-.61)/.39:t*2.35));
        if(p!==arriving||departing){position(p,point);return}
        // Entrada acelerada con balanceo y dos rebotes de energía decreciente.
        const fall=welcome?clamp((t-.24)/.48):clamp(t/.62);
        const b=welcome?clamp((t-.72)/.28):clamp((t-.62)/.38);
        const y=fall<1?4.7*(1-fall*fall):.65*Math.abs(Math.sin(2.5*Math.PI*b))*(1-b)**2;
        const roll=fall<1?.52*(1-fall)*Math.cos(4*fall):.125*Math.sin(5*Math.PI*b)*(1-b)**2;
        p.mood(fall<1?(['bruja','galera','corona','libre'].includes(p.style)?'joy':'oh'):b<.19?'impact':b<.73?'laugh':null);
        position(p,point,y,roll,fall<1?-.61*(1-fall):0);
      });
      if(departing){
        const p=departing,u=clamp((t-.48)/.52);
        p.mood('bye');
        const point={...p.from,z:mix(p.from.z,-4.95,u)};
        // El salto cruza el borde posterior antes de caer por debajo del tablero.
        const y=6.9*u-10.85*u*u;
        position(p,point,y,t<.48?.155*Math.sin(t*8.33*Math.PI):-.26*Math.sin(Math.PI*u),Math.PI*smooth(u*1.52));
        this.note.textContent=bye;this.note.hidden=t>.48;
      }
      this.draw(true);
      if(departing&&!this.note.hidden)this.locate(departing);
      this.raf=requestAnimationFrame(frame);
    };
    frame(start);
  }
  close(){
    this.finishBoxes?.();this.finish?.();cancelAnimationFrame(this.greetFrame);this.closed=true;this.resize.disconnect();this.people.forEach(p=>this.remove(p));
    if(this.box){this.scene.remove(this.box);disposeGroup(this.box)}
    if(this.studio)this.scene.background.dispose();
    this.scene.children.forEach(o=>o.shadow?.dispose());disposeGroup(this.scene);
  }
}
