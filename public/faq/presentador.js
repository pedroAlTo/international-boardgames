import * as T from '../mesa/three.module.js'
import {figure,environment,camera,block} from '../mesa/modelos.js'
import {paint} from '../mesa/escena.js'
import {shadow} from '../mesa/texturas.js'

const metal=(color,metalness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness:.31})

function microphone(){
  const mic=new T.Group(),gold=metal(0xffbf4f),bronze=metal(0xa65230),black=metal(0x291e34,.12)
  const ring=(r,h,y,m)=>{
    const piece=new T.Mesh(new T.CylinderGeometry(r,r,h,40),m)
    piece.position.y=y
    mic.add(piece)
  }
  ring(.32,.058,.031,black)
  ring(.3,.036,.078,gold)
  ring(.226,.055,.118,bronze)
  ring(.175,.07,.17,gold)
  ring(.038,.96,.62,black)
  ring(.066,.16,1.04,gold)
  for(const s of [-1,1]){
    mic.add(block(.062,.48,.08,.026,gold,.324*s,1.306,0))
    mic.add(block(.156,.1,.115,.045,bronze,.305*s,1.527,0))
  }
  mic.add(block(.71,.079,.084,.032,gold,0,1.075,0))
  const head=new T.Group()
  head.add(block(.507,.783,.418,.191,gold,0,0,0))
  for(let n=-3;n<=3;n++){
    const w=.43-Math.abs(n)**2*.012
    head.add(block(w,.048,.045,.02,black,0,n*.081,.186))
  }
  head.add(block(.053,.62,.066,.025,gold,0,0,.19))
  head.position.y=1.53
  head.rotation.x=-.19
  mic.add(head)
  mic.rotation.y=.56
  mic.position.set(-1.25,0,.68)
  return mic
}

function bow(){
  const tie=new T.Group(),red=metal(0xdf2044,.06)
  for(const side of [-1,1]){
    const wing=block(.32,.25,.135,.064,red,side*.198,0,0)
    wing.rotation.y=-side*.24
    wing.rotation.z=side*.16
    const edge=wing.geometry.attributes.position
    for(let i=0;i<edge.count;i++)edge.setY(i,edge.getY(i)*(.86+side*edge.getX(i)*2.1))
    tie.add(wing)
  }
  tie.add(block(.182,.196,.168,.06,metal(0xff3654,.04),0,0,.065))
  tie.position.set(0,1.255,.4)
  return tie
}

export function presenter(canvas){
  const scene=environment(false),cam=camera()
  cam.aspect=1
  cam.position.set(0,3.8,15.2)
  cam.lookAt(0,1.61,0)
  cam.updateProjectionMatrix()
  const host=figure('galera','#24c6b7',null,'moustache')
  host.obj.add(bow())
  const micShade=shadow(1.02,1.05)
  micShade.position.set(-1.25,.006,.68)
  scene.add(host.obj,host.shade,microphone(),micShade)
  let frame
  return function react(mode){
    cancelAnimationFrame(frame)
    const start=performance.now(),win=mode==='win'
    function tick(now){
      const t=Math.min(1,(now-start)/1050),s=Math.sin(t*Math.PI)
      const hop=win&&t<.62 ? .32*Math.sin(Math.PI*t/.62) : 0
      host.obj.position.set(.13,hop,0)
      host.obj.rotation.set(0,.23+(mode==='miss' ? .31*Math.sin(t*13)*s : 0),-.037+s*.054)
      host.shade.position.set(.16,.01,0)
      host.shade.material.opacity=.88-hop
      host.pose(.34+(mode==='miss'?0:s*(.58+.23*Math.cos(t*18))))
      host.mood(s>.3?(win?'joy':mode==='miss'?'oh':'wink'):null)
      const w=t===1?768:Math.min(600,Math.max(300,Math.round(canvas.clientWidth*devicePixelRatio)))
      paint(scene,cam,canvas,w,w)
      canvas.classList.add('live')
      if(t<1)frame=requestAnimationFrame(tick)
    }
    tick(start)
  }
}
