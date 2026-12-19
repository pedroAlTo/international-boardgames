// Los puestos compartidos tienen una sola tarima. El resto de la mesa
// acompaña a los ganadores desde los dos lados, sin asignarles un puesto.
export function lineup(players){
  const winners=players.filter(p=>p.won)
  const ranked=winners.some(p=>p.place===1)
  const groups=ranked?[2,1,3].map(n=>players.filter(p=>p.place===n)):[winners]
  const others=players.filter(p=>!groups.some(group=>group.includes(p)))
  const mid=Math.floor(others.length/2)
  if(winners.length){
    groups.unshift(others.slice(0,mid))
    groups.push(others.slice(mid))
  }else groups.push(others)
  // La caja de pie ocupa el lado izquierdo hasta x = -1.68.
  const middle=2.4
  const stride=Math.min(2.62,7.9/Math.max(1,players.length))
  const slots=new Map(),stands=[]
  let x=middle-players.length*stride/2
  for(const group of groups){
    if(!group.length)continue
    const rank=ranked&&[1,2,3].includes(group[0].place)?group[0].place:0
    const height=rank?[0,1.38,1,.75][rank]:group[0].won ? .54 : 0
    const width=group.length*stride
    if(height)stands.push({rank,height,x:x+width/2,width:width-.08})
    for(const player of group){
      const scale=Math.min(.88,stride/2.16)*(height||!winners.length?1:.86)
      slots.set(player.id,{x:x+stride/2,height,scale,won:player.won})
      x+=stride
    }
  }
  const center=stands.find(s=>s.rank===1||!s.rank)?.x??middle
  return {slots,stands,center,win:winners.length>0}
}

// Dos fichas que intercambian el orden pasan por lados distintos.
export function crossingLanes(before,after){
  const lanes=[]
  for(const [id,to] of after){
    const from=before?.get(id)||to
    const slot={id,start:from.x,end:to.x}
    let lane=lanes.find(items=>items.every(v=>(v.start-slot.start)*(v.end-slot.end)>0))
    if(!lane){lane=[];lanes.push(lane)}
    lane.push(slot)
  }
  const step=Math.min(1.34,3/Math.max(1,lanes.length-1))
  const paths=new Map()
  lanes.forEach((lane,i)=>lane.forEach(({id})=>paths.set(id,(i-(lanes.length-1)/2)*step)))
  return paths
}

// Se extrae una caja del montón y la que estaba delante pasa a ser la de arriba.
export function boxOrder(contents,frontId,previous=[]){
  const available=new Map(contents.map(g=>[g.id,g]))
  const order=new Set([...previous,...available.keys()])
  order.delete(frontId)
  if(frontId)order.add(frontId)
  return [...order].map(id=>available.get(id)).filter(Boolean)
}
