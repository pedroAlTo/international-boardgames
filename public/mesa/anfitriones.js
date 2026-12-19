import * as T from './three.module.js'
import {figure,environment,camera,block,disposeGroup} from './modelos.js'
import {shadow} from './texturas.js'
import {paint} from './escena.js'

// Un dado para quien lleva la cuenta y galletas para quien viene a jugar.
function props(scene){
  const mat=color=>new T.MeshStandardMaterial({color,roughness:.5})
  const ivory=mat(0xffecc4),ink=mat(0x331633),dough=mat(0xde8438),chocolate=mat(0x552116)
  const dot=new T.SphereGeometry(.052,12,8)
  function die(x,z,turn){
    const cube=block(.62,.62,.62,.108,ivory,x,.31,z)
    cube.rotation.y=turn
    for(const a of [-.135,.135])for(const b of [-.135,.135]){
      for(const pos of [[a,b,.302],[a,.302,b]]){
        const pip=new T.Mesh(dot,ink)
        pip.position.set(...pos)
        cube.add(pip)
      }
    }
    for(const pos of [[0,0,.302],[-.302,0,0],[-.302,-.12,-.12],[-.302,.12,.12],[.302,0,0]]){
      const pip=new T.Mesh(dot,ink)
      pip.position.set(...pos)
      cube.add(pip)
    }
    const shade=shadow(1.05,1)
    shade.position.set(x,.004,z)
    scene.add(cube,shade)
  }
  die(-4.06,.88,.44)
  die(-1.28,1.31,-.34)
  const biscuit=new T.LatheGeometry([
    [0,0],[.38,0],[.43,.017],[.45,.05],[.44,.095],[.405,.128],[.33,.142],[0,.148]
  ].map(p=>new T.Vector2(...p)),32)
  function cookie(x,y,z,turn){
    const base=new T.Mesh(biscuit,dough)
    base.position.set(x,y,z)
    base.rotation.y=turn
    base.receiveShadow=base.castShadow=true
    for(let i=0;i<15;i++){
      const chip=new T.Mesh(dot,chocolate)
      const r=.114*Math.sqrt(i)
      chip.position.set(r*Math.cos(i*2.4),i>=12?.098:.133,r*Math.sin(i*2.4))
      chip.scale.y=.7
      base.add(chip)
    }
    scene.add(base)
    if(!y){
      const shade=shadow(1.36,1.34)
      shade.position.set(x,.004,z)
      scene.add(shade)
    }
  }
  for(let i=0;i<4;i++)cookie(4.01+i%2*.06,.161*i,.73,i)
  cookie(3.43,0,1.49,.7)
  cookie(1.25,0,1.33,.2)
}

export function hosts(canvas,choices){
  const scene=environment(),cam=camera()
  cam.position.set(0,4.14,16.3)
  cam.lookAt(0,1.33,0)
  props(scene)
  const pieces=[figure('corona','#f35455',null,'laugh'),figure('aventura','#20c4ad',null,'wink')]
  pieces.forEach(({obj,shade},i)=>{
    obj.position.x=i?2.45:-2.45
    shade.position.set(obj.position.x,.006,0)
    scene.add(obj,shade)
  })
  const start=performance.now(),waves=[start,start+360]
  let frame
  function draw(now){
    let active=false
    pieces.forEach(({obj,pose,shade},i)=>{
      const t=(now-waves[i])/1280
      active ||= t<1
      const wave=t>0&&t<1?Math.sin(Math.PI*t)**.8:0
      const hop=t>0&&t<.36 ? .165*Math.sin(Math.PI*t/.36) : 0
      obj.position.y=hop
      obj.rotation.y=(i?-1:1)*(.21-.2*wave)
      obj.rotation.z=.046*wave
      shade.material.opacity=.88-hop
      pose(wave*(.93+.26*Math.cos(t*18)))
    })
    const w=active?Math.min(1040,Math.ceil(canvas.clientWidth*devicePixelRatio)):1440
    paint(scene,cam,canvas,w,Math.round(w/2.5))
    frame=active?requestAnimationFrame(draw):0
  }
  function wave(ev){
    const i=choices.indexOf(ev.currentTarget),now=performance.now()
    if(now-waves[i]<1280)return
    waves[i]=now
    if(!frame)frame=requestAnimationFrame(draw)
  }
  function release(){
    cancelAnimationFrame(frame)
    for(const btn of choices){
      btn.removeEventListener('pointerenter',wave)
      btn.removeEventListener('focus',wave)
    }
    for(const piece of pieces){
      scene.remove(piece.obj,piece.shade)
      piece.release()
    }
    scene.children.forEach(o=>o.shadow?.dispose())
    disposeGroup(scene)
  }
  try{draw(start)}catch(e){release();throw e}
  for(const btn of choices){
    btn.addEventListener('pointerenter',wave)
    btn.addEventListener('focus',wave)
  }
  return release
}
