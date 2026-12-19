// Los puestos compartidos tienen una sola tarima. El resto de la mesa
// acompaña a los ganadores desde los dos lados, sin asignarles un puesto.
export function lineup(players,{league=false}={}){
  const winners=players.filter(p=>p.won)
  const ranked=winners.some(p=>p.place===1)
  const groups=ranked?[2,1,3].map(n=>players.filter(p=>p.place===n)):[winners]
  const others=players.filter(p=>ranked?![1,2,3].includes(p.place):!p.won)
  const mid=Math.floor(others.length/2)
  // En la liga las cajas dejan sitio para el público a ambos lados.
  const audience=league&&winners.length?[others.slice(0,mid),others.slice(mid)]:null
  if(winners.length&&!league){
    groups.unshift(others.slice(0,mid))
    groups.push(others.slice(mid))
  }else if(!winners.length)groups.push(others)
  // La caja de pie ocupa el lado izquierdo hasta x = -1.68.
  const [left,right]=audience?audience.map(row=>Math.min(3.35,row.length*2.15)):[0,0]
  const middle=league?(left-right)/2:2.4
  const count=players.length-(audience?others.length:0)
  const span=league?13-left-right:7.9
  const stride=Math.min(league?2.82:2.62,span/Math.max(1,count))
  const slots=new Map(),stands=[],benches=[]
  const start=middle-count*stride/2
  let x=start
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
  // Con grupos grandes, varias filas escalonadas mantienen legibles los puestos.
  if(audience)audience.forEach((side,i)=>{
    if(!side.length)return
    const sign=i?1:-1,edge=i?x:start
    const columns=Math.ceil(Math.sqrt(side.length)),rows=Math.ceil(side.length/columns)
    const step=(i?right:left)/columns
    const scale=Math.min(.78,step/2.21,1.51/rows)
    const depth=Math.min(1.05,3.55/rows)
    for(let j=0;j<rows;j++){
      const row=side.slice(j*columns,(j+1)*columns)
      const height=j*2.24*scale,z=((rows-1)/2-j)*depth
      const cx=edge+sign*(.12+step*columns/2)
      if(height)benches.push({x:cx,z,height,depth,width:step*columns})
      row.forEach((p,k)=>slots.set(p.id,{
        x:cx+sign*step*(k-(row.length-1)/2),z,height,scale,won:false
      }))
    }
  })
  return {slots,stands,benches,stride,center,win:winners.length>0}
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
