import * as T from './three.module.js'
import {figure,boxes,block,styles,camera,environment,disposeGroup} from './modelos.js'
import {paint,arrangeBoxes} from './escena.js'
import {tableBoxes} from './portadas.js'
import {lineup,boxOrder,crossingLanes} from './reparto.js'
import {outfitData,readLook} from './personalizar.js'

const metals=['#ffbf35','#c2d4eb','#e28b52']
const material=(color,metalness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness:.31})
const celebrated=new Set()

function plinth(scene,{x,width,height,rank:place}){
  const rim=metals[place-1]||'#f1c179'
  const body=['#813d1b','#375277','#683025'][place-1]||'#364456'
  const stage=new T.Group()
  stage.position.x=x
  const support=block(width,height-.06,1.68,.072,material(body),0,height/2,0)
  const base=block(width+.03,.10,1.74,.043,material(rim),0,.07,0)
  const lid=block(width+.03,.10,1.74,.043,material(rim),0,height-.05,0)
  stage.add(support,base,lid)
  let medal
  if(place){
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=c.height=160
    ctx.fillStyle=rim;ctx.beginPath();ctx.arc(80,80,76,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle=body;ctx.lineWidth=4;ctx.beginPath();ctx.arc(80,80,65,0,Math.PI*2);ctx.stroke()
    ctx.fillStyle=body;ctx.font='900 110px Arial';ctx.textAlign='center';ctx.fillText(place,80,119)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    const size=Math.min(height-.21,.79,width*.9)
    medal=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map,transparent:true}))
    medal.position.set(0,height/2,.848);stage.add(medal)
  }
  scene.add(stage)
  return {stage,lift(f){
    stage.visible=f>.001
    const h=height*f
    support.scale.y=f
    support.position.y=h/2
    lid.scale.y=base.scale.y=Math.min(1,h/.18)
    base.position.y=Math.min(.07,h*.32)
    lid.position.y=h-.05*lid.scale.y
    if(medal){
      medal.position.y=h/2
      medal.scale.setScalar(Math.max(.001,(f-.15)/.85))
    }
  }}
}

// Las posiciones de origen y destino se calculan con la misma geometría
// de la mesa activa. Cada caja se mueve una sola vez, incluida la de pie.
const clamp=v=>Math.max(0,Math.min(1,v))
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const mix=T.MathUtils.lerp
function boxPoses(rigs){
  arrangeBoxes({children:rigs},0)
  return new Map(rigs.map(rig=>{
    const [pack,shade]=rig.children
    return [rig,{
      x:rig.position.x,z:rig.position.z,yaw:rig.rotation.y,
      scale:pack.scale.clone(),rotation:pack.quaternion.clone(),
      floor:shade.position.y-.006,shadow:shade.scale.clone()
    }]
  }))
}
function prepareBoxes(group,previous){
  const rigs=group.children
  if(rigs.length===1){
    const rig=rigs[0],pack=rig.children[0]
    const {w,h}=rig.userData,scale=Math.min(3.9/h,3.8/w)
    rig.position.set(-4.65,0,-.23);rig.rotation.y=.48
    pack.scale.setScalar(scale);pack.position.y=h*scale/2
    return
  }
  const byId=new Map(rigs.map(rig=>[rig.userData.id,rig]))
  const old=previous?.map(id=>byId.get(id)).filter(Boolean)
  if(!old||old.length!==rigs.length||old.at(-1)===rigs.at(-1)){
    arrangeBoxes(group,0)
    return
  }
  const from=boxPoses(old),to=boxPoses(rigs)
  const matrix=new T.Matrix4()
  return t=>{
    const slide=ease(t,0,.4),settle=ease(t,.3,.56)
    for(const rig of rigs){
      const a=from.get(rig),b=to.get(rig)
      const [pack,shade]=rig.children
      const {w,h,d}=rig.userData
      const returning=rig===old.at(-1),emerging=rig===rigs.at(-1)
      const turn=returning?ease(t,.02,.5):emerging?ease(t,.39,.94):settle
      const move=returning?ease(t,.36,.91):emerging?ease(t,.31,.9):settle
      const depth=returning?ease(t,0,.36):emerging?slide:settle
      const arc=returning?.46*Math.sin(Math.PI*ease(t,.05,.97)):emerging?.42*Math.sin(Math.PI*move):0
      const floor=mix(a.floor,b.floor,returning?ease(t,0,.45):emerging?move:settle)
      const pull=emerging?.42*slide*(1-move):0
      rig.position.set(mix(a.x,b.x,move)+pull,0,mix(a.z,b.z,depth))
      rig.rotation.y=mix(a.yaw,b.yaw,turn)
      pack.scale.lerpVectors(a.scale,b.scale,turn)
      pack.quaternion.slerpQuaternions(a.rotation,b.rotation,turn)
      const m=matrix.makeRotationFromQuaternion(pack.quaternion).scale(pack.scale).elements
      pack.position.y=floor+arc+(Math.abs(m[1])*w+Math.abs(m[5])*h+Math.abs(m[9])*d)/2
      shade.position.y=floor+.006
      shade.scale.lerpVectors(a.shadow,b.shadow,turn)
      shade.material.opacity=.95*clamp(1-arc*2)
    }
  }
}

function leagueDetails(scene,cam,host,players,layout){
  if(layout.benches.length){
    const wood=material('#6d3427',.1),rim=material('#c78c52')
    for(const {x,z,height,depth,width} of layout.benches){
      scene.add(block(width,height,depth,.035,wood,x,height/2,z),
        block(width,.048,depth+.025,.018,rim,x,height-.03,z))
    }
  }
  if(host.querySelector('.rk-plate'))return
  // Las placas se colocan bajo cada ficha, incluso con varios nombres por puesto.
  cam.updateMatrixWorld()
  const project=x=>(new T.Vector3(x,0,0).project(cam).x+1)*50
  const width=(project(layout.stride)-project(0))*.92
  for(const p of players){
    if(p.place>3)continue
    const slot=layout.slots.get(p.id)
    const holder=document.createElement('span'),label=document.createElement('span')
    holder.className='rk-name'
    holder.setAttribute('aria-hidden','true')
    holder.style.left=project(slot.x)+'%'
    holder.style.width=width+'%'
    label.className='rk-plate'
    label.style.setProperty('--metal',metals[p.place-1])
    label.title=label.textContent=p.name
    label.dataset.short=Array.from(p.name)[0].toUpperCase()
    holder.append(label)
    host.append(holder)
  }
}

function confetti(scene,center=2){
  const group=new T.Group()
  const geom=new T.PlaneGeometry(.085,.17)
  const mats=['#ffdc62','#14e0db','#ff75a1','#fc9650'].map(color=>new T.MeshBasicMaterial({color,side:T.DoubleSide}))
  for(let i=0;i<42;i++)group.add(new T.Mesh(geom,mats[i%4]))
  scene.add(group)
  return t=>{
    group.visible=t>0&&t<1
    if(!group.visible)return
    group.children.forEach((m,i)=>{
      m.position.set(center+4.4*Math.sin(i*9.3)+.36*Math.cos(i+t*10),5.2+Math.sin(i*7.9)*.8-7*t*t,1+Math.cos(i*3))
      m.rotation.set(i+t*17,i+t*10,i+t*8)
    })
  }
}

// Cuando se detiene el render 3D, la lluvia sigue sobre la última imagen.
// Cada podio es dueño de sus papeles, sin temporizadores ni bucles WebGL.
function paperRain(host){
  const rain=document.createElement('span')
  rain.className='pod-rain'
  rain.setAttribute('aria-hidden','true')
  for(let i=0;i<34;i++){
    const paper=document.createElement('i')
    paper.style.left=(i*61.8%100)+'%'
    paper.style.setProperty('--drift',((i*37%18)-9)+'cqw')
    paper.style.animationDuration=(3.1+(i*17%20)*.1)+'s'
    paper.style.animationDelay=(i*.107-.25)+'s'
    rain.append(paper)
  }
  host.append(rain)
}

// Un solo lienzo por mesa. Si llegan varios gestos seguidos, el siguiente
// movimiento parte de la última postura completa y no deja dos escenas activas.
const states=new WeakMap()
export async function ceremony(host,slide){
  if(!host.isConnected)return
  let state=states.get(host)
  if(!state){
    const canvas=document.createElement('canvas')
    canvas.setAttribute('role','img')
    host.replaceChildren(canvas)
    state={canvas}
    states.set(host,state)
  }
  state.next=slide
  if(state.playing)return
  state.playing=true
  host.dataset.motion='podium'
  try{
    while(state.next&&host.isConnected){
      const next=state.next
      state.next=null
      await showSlide(host,state,next)
    }
  }catch(err){
    states.delete(host)
    throw err
  }finally{
    state.playing=false
    delete host.dataset.motion
  }
}

async function showSlide(host,state,{games=[],front,expByGame,players,round,account,league=false}){
  const {canvas}=state
  const last=league?null:state.last
  const titles=front?[...games.filter(g=>g!==front),front]:games
  const contents=boxOrder(tableBoxes(titles,expByGame),front?.id,last?.order)
  const key=[host.dataset.tb,front?.id,round?.id,round?.version].join('/')
  if(last?.key===key)return
  host.querySelector('.pod-rain')?.remove()
  const gift=await boxes(contents)
  if(!canvas.isConnected){disposeGroup(gift);return}
  const names=players.map(p=>league?p.place+'. '+p.name:p.name)
  canvas.setAttribute('aria-label',[front?.name,...contents.slice(0,-1).map(g=>g.name),...names].filter(Boolean).join(' · '))
  const scene=environment(),cam=camera()
  scene.add(gift)
  const slideBoxes=prepareBoxes(gift,last?.order)
  const layout=lineup(players,{league})
  if(league)leagueDetails(scene,cam,host,players,layout)
  const paths=crossingLanes(last?.layout.slots,layout.slots)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const animate=!reduced&&(league||!!last||layout.win&&!celebrated.has(key))
  if(layout.win&&!league)celebrated.add(key)
  const oldStands=last?.layout.stands.map(s=>plinth(scene,s))||[]
  const stands=layout.stands.map(s=>plinth(scene,s))
  const shower=layout.win&&animate?confetti(scene,league?layout.center:2):null
  const pieces=players.map((player,i)=>{
    const look=player.meeple||(player.mine&&readLook(account))
    const data=look?outfitData(look,player.name):{style:styles[player.styleIndex%8]}
    const piece=figure(data.style,data.tint,data.sticker,data.face,true)
    const to=layout.slots.get(player.id),from=last?.layout.slots.get(player.id)||to
    scene.add(piece.obj,piece.shade)
    return {piece,from,to,lane:paths.get(player.id),delay:(i%4)*.012}
  })
  const cameraY=cam.position.y
  const duration=last?(layout.win?2250:1360):(league?1960:1350)
  const clapStart=duration*(last ? .59 : (.59-.54)/.46)
  const clapDuration=5200
  const clapEnd=layout.win&&players.some(p=>!p.won)?clapStart+clapDuration:0
  function pose(t,clapTime){
    const down=last?1-ease(t,0,.25):0
    const walk=last?ease(t,.245,.54):1
    const rise=ease(t,.54,.755)
    const clap=ease(clapTime,0,240)*(1-ease(clapTime,clapDuration-400,clapDuration))
    const jump=clamp((t-.735)/.2)
    const leap=layout.win?4*jump*(1-jump):0
    cam.position.y=cameraY+leap*.3
    slideBoxes?.(clamp(t/.73))
    oldStands.forEach(s=>s.lift(down))
    stands.forEach(s=>s.lift(rise))
    for(const {piece,from,to,delay,lane} of pieces){
      const x=mix(from.x,to.x,walk)
      const moving=Math.abs(from.x-to.x)>.05
      const run=moving?Math.sin(walk*Math.PI):0
      const stride=Math.sin(walk*Math.PI*5)*run
      const z=to.z??lane*ease(t,.215,.33)*(1-ease(t,.455,.56))
      const height=to.z!=null?to.height:from.height*down+to.height*rise
      const hop=(to.won?leap*.46:0)+Math.abs(stride)*.115
      const size=mix(from.scale,to.scale,walk)
      const face=mix(last?.layout.center??layout.center,layout.center,walk)
      const yaw=T.MathUtils.clamp((face-x)*(.075+.054*clap),-.52,.52)
      const beat=(clapTime-170-delay*3200)*Math.PI/(305+delay*920)
      const contact=clap?Math.sin(Math.max(0,beat))**2:0
      const applause=layout.win&&!to.won?clap:0
      piece.obj.position.set(x,height+hop,z)
      piece.obj.scale.setScalar(size)
      piece.obj.rotation.set(-.05*contact*applause,yaw+run*Math.sign(to.x-from.x)*.42,
        stride*.075+(to.won?leap*.09:0),'YXZ')
      piece.shade.position.set(x,height+.008,z)
      piece.shade.scale.setScalar(size*(1-hop*.34))
      piece.shade.material.opacity=.93-hop
      piece.mood(to.won&&leap>.02?'joy':null)
      if(applause)piece.clap(applause,contact)
      else{
        piece.clap(0,0)
        piece.pose(to.won?leap*.94:0,stride)
      }
    }
    shower?.(t===1?1:clamp((t-.68)/.32))
  }
  try{
    await new Promise((resolve,reject)=>{
      let start,elapsed=0,raining=false
      function frame(now){
        if(!canvas.isConnected)return resolve()
        if(!state.next&&elapsed>=duration&&now-start<32){
          requestAnimationFrame(frame)
          return
        }
        if(start!==undefined)elapsed+=Math.max(0,now-start)*(state.next?3:1)
        start=now
        const progress=animate?clamp(elapsed/duration):1
        const t=last?progress:.54+.46*progress
        const done=progress===1&&(!animate||state.next||elapsed>=clapEnd)
        const w=Math.min(done?1520:960,Math.max(640,Math.round(host.clientWidth*devicePixelRatio)))
        try{
          pose(t,done?clapDuration:elapsed-clapStart)
          paint(scene,cam,canvas,w,Math.round(w/2.5))
          if(!raining&&layout.win&&!reduced&&!state.next&&t>=.71){
            paperRain(host)
            raining=true
          }
        }catch(error){reject(error);return}
        if(done)return resolve()
        requestAnimationFrame(frame)
      }
      frame(performance.now())
    })
    state.last={key,order:contents.map(g=>g.id),layout}
  }finally{
    for(const {piece} of pieces){
      scene.remove(piece.obj,piece.shade)
      piece.release()
    }
    for(const {stage} of [...oldStands,...stands])stage.traverse(m=>m.material?.map?.dispose())
    scene.children.forEach(o=>o.shadow?.dispose())
    disposeGroup(scene)
  }
}
