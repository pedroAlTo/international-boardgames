import * as T from './three.module.js'
import {figure,boxes,block,styles,camera,environment,disposeGroup} from './modelos.js'
import {paint,arrangeBoxes} from './escena.js'
import {tableBoxes} from './portadas.js'
import {outfitData,readLook} from './personalizar.js'

const metals=['#ffbf35','#c2d4eb','#e28b52']
const material=(color,metalness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness:.31})
const celebrated=new Set()

function plinth(scene,x,width,height,place){
  const rim=metals[place-1]||'#f1c179'
  const body=['#813d1b','#375277','#683025'][place-1]||'#364456'
  const stage=new T.Group()
  stage.position.x=x
  stage.add(block(width,height-.06,1.68,.072,material(body),0,height/2,0))
  for(const y of [.07,height-.05]){
    stage.add(block(width+.03,.10,1.74,.043,material(rim),0,y,0))
  }
  if(place){
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=c.height=160
    ctx.fillStyle=rim;ctx.beginPath();ctx.arc(80,80,76,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle=body;ctx.lineWidth=4;ctx.beginPath();ctx.arc(80,80,65,0,Math.PI*2);ctx.stroke()
    ctx.fillStyle=body;ctx.font='900 110px Arial';ctx.textAlign='center';ctx.fillText(place,80,119)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    const size=Math.min(height-.21,.79,width*.9)
    const medal=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map,transparent:true}))
    medal.position.set(0,height/2,.848);stage.add(medal)
  }
  scene.add(stage)
  return stage
}

export async function ceremony(host,games,expByGame,players,round,account){
  const front=games.find(g=>g.id===round?.gameId)||games.at(-1)
  const titles=front?[...games.filter(g=>g!==front),front]:[]
  const contents=tableBoxes(titles,expByGame)
  const canvas=document.createElement('canvas')
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label',[...contents.map(g=>g.name),...players.map(p=>p.name)].join(' · '))
  host.replaceChildren(canvas)
  const gift=await boxes(contents)
  if(!canvas.isConnected){disposeGroup(gift);return}
  const scene=environment(),cam=camera(),pieces=[],stands=[]
  scene.add(gift)
  if(gift.children.length>1)arrangeBoxes(gift,0)
  else if(gift.children.length){
    const rig=gift.children[0],pack=rig.children[0]
    const {w,h}=rig.userData,scale=Math.min(3.9/h,3.8/w)
    rig.position.set(-4.65,0,-.23);rig.rotation.y=.48
    pack.scale.setScalar(scale);pack.position.y=h*scale/2
  }
  const places=[2,1,3].filter(rank=>players.some(p=>p.place===rank))
  const podium=places.includes(1)
  const win=podium||round?.outcome==='win'
  const groups=podium?places.map(rank=>players.filter(p=>p.place===rank)):[players]
  const count=groups.reduce((n,g)=>n+g.length,0)
  const stride=Math.min(2.62,8.35/Math.max(count,1)),scale=Math.min(.93,stride/2.14)
  let left=2-count*stride/2
  for(const group of groups){
    if(!group.length)continue
    const rank=podium?group[0].place:0
    const height=rank?[1.38,1,.75][rank-1]:win?.54:0
    if(height)stands.push(plinth(scene,left+stride*group.length/2,group.length*stride-.08,height,rank))
    for(const player of group){
      const look=player.meeple||(player.mine&&readLook(account))
      const data=look?outfitData(look,player.name):{style:styles[player.styleIndex%8]}
      const piece=figure(data.style,data.tint,data.sticker,data.face)
      const x=left+stride/2
      piece.obj.position.set(x,height,0)
      piece.obj.scale.setScalar(scale);piece.obj.rotation.y=(2-x)*.08
      piece.shade.position.set(x,height+.008,0);piece.shade.scale.setScalar(scale)
      scene.add(piece.obj,piece.shade)
      pieces.push({piece,height,rank});left+=stride
    }
  }
  const key=round?.id+'-'+round?.version
  const animate=win&&!celebrated.has(key)&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  if(animate)celebrated.add(key)
  const ribbons=new T.Group()
  if(animate){
    const geom=new T.PlaneGeometry(.09,.18)
    const mats=['#ffdc62','#14e0db','#ff75a1','#fc9650'].map(color=>new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    for(let i=0;i<50;i++)ribbons.add(new T.Mesh(geom,mats[i%4]))
    scene.add(ribbons)
  }
  const start=performance.now()
  function release(){
    pieces.forEach(({piece})=>piece.release())
    for(const stand of stands)stand.traverse(m=>m.material?.map?.dispose())
    scene.remove(gift)
    for(const {piece} of pieces)scene.remove(piece.obj,piece.shade)
    disposeGroup(gift)
    scene.children.forEach(o=>o.shadow?.dispose())
    disposeGroup(scene)
  }
  function frame(now){
    if(!canvas.isConnected){release();return}
    const t=animate?Math.min(1,(now-start)/1900):1
    pieces.forEach(({piece,rank,height},i)=>{
      const jump=t===1?0:Math.min(1,Math.max(0,(t-.12-i*.011)*3.1))
      const wave=Math.sin(jump*Math.PI)
      piece.obj.position.y=height+wave*(rank===1?.37:.2)
      piece.pose(wave*.89)
    })
    ribbons.children.forEach((m,i)=>{
      m.visible=t<1
      m.position.set(2+4.4*Math.sin(i*9.3)+.36*Math.cos(i+t*10),5.2+Math.sin(i*7.9)*.8-7*t*t,1+Math.cos(i*3))
      m.rotation.set(i+t*17,i+t*10,i+t*8)
    })
    const w=Math.min(t<1?960:1520,Math.max(720,Math.round(host.clientWidth*devicePixelRatio)))
    try{paint(scene,cam,canvas,w,Math.round(w/2.5))}catch(err){release();throw err}
    if(t<1)requestAnimationFrame(frame)
    else release()
  }
  frame(start)
}
