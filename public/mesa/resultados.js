// Las reglas se editan en el catálogo, las partidas solo recogen los resultados.
window.createResults=function({esc,t,lang,db,G,EV,api,reload,sync,pName,medalIcon,errMsg,toast,signIn,token,closePop,px}){
const choose=(es,en,pl)=>({es,en,pl})[lang()]||en
const $=(s,root=document)=>root.querySelector(s)
const all=(s,root=document)=>Array.from(root.querySelectorAll(s))
const mode=key=>({
  points:choose('Puntos','Points','Punkty'),rank:choose('Ganador o posición','Winner or place','Zwycięzca lub miejsce'),
  coop:choose('Cooperativo','Cooperative','Kooperacyjna'),play:choose('Sin clasificación','Participation only','Bez klasyfikacji'),
  win:choose('Victoria','Victory','Wygrana'),loss:choose('Derrota','Defeat','Przegrana'),draw:choose('Empate','Draw','Remis'),
  unfinished:choose('Sin terminar','Unfinished','Niedokończona'),team:choose('Equipo','Team','Drużyna'),
  low:choose('Gana la puntuación más baja','Lowest score wins','Wygrywa najniższy wynik'),
  round:choose('Partida','Play','Rozgrywka'),general:choose('Valorar mesa','Rate table','Oceń stół'),
  add:choose('Añadir partida','Add play','Dodaj rozgrywkę'),participants:choose('Participantes','Participants','Uczestnicy'),
  result:choose('Anotar resultados','Record results','Zapisz wyniki'),podium:choose('Ver podio','Show podium','Pokaż podium')
})[key]
const checked=b=>b?' checked':''
const selected=b=>b?' selected':''
const modes=['points','rank','coop','play']
function settings(g){
  const help=[
    choose('Sumar y ordenar las puntuaciones','Rank players by score','Kolejność według punktów'),
    choose('Marcar quién ganó o el orden de llegada','Pick winners or finishing order','Zwycięzcy lub kolejność'),
    choose('Todo el grupo gana o pierde','Win or lose together','Wspólna wygrana lub porażka'),
    choose('Solo registrar quién jugó','Just record who played','Tylko lista graczy')
  ]
  return `<fieldset class="rs-config"><legend>${choose('¿Qué modo de puntuación encaja mejor con este juego?','How is this game scored?','Jak liczyć wyniki w tej grze?')}</legend>
   <div class="rs-modes">${modes.map((k,i)=>`<label><input type="radio" name="scoring" value="${k}" required${checked(g?.scoring===k)}><span><b>${mode(k)}</b><small>${help[i]}</small></span></label>`).join('')}</div>
   <label class="rs-team"><input id="gTeams" type="checkbox"${checked(g?.teams)}>${t('isTeams')}</label>
   <label class="rs-low"><input id="gLow" type="checkbox"${checked(g?.lowScore)}>${mode('low')}</label>
   <button type="button" class="btn btn-g btn-sm" hidden data-suggest></button></fieldset>`
}
function suggest(hint){
  const btn=$('[data-suggest]')
  if(!btn)return
  btn.hidden=!hint
  if(!hint)return
  btn.textContent=choose('Sugerencia de BGG','BGG suggestion','Sugestia BGG')+' · '+(hint.teams?t('isTeams'):mode(hint.scoring))
  btn.onclick=()=>{
    if(hint.teams){
      if(!['rank','points'].includes($('[name=scoring]:checked')?.value))$('[name=scoring][value=points]').checked=true
      $('#gTeams').checked=true
    }else $('[name=scoring][value=coop]').checked=true
    btn.hidden=true
  }
}
function config(){
  const scoring=$('[name=scoring]:checked').value
  return {scoring,teams:['rank','points'].includes(scoring)&&$('#gTeams').checked,lowScore:scoring==='points'&&$('#gLow').checked}
}
function games(tb){
  const ids=new Set([...(tb.gameIds||[tb.gameId]).filter(Boolean),...tb.rounds.map(r=>r.gameId)])
  return [...ids].map(id=>G(id)||{id,name:tb.rounds.find(r=>r.gameId===id)?.name||t('table',{n:tb.n}),scoring:'points'})
}
function art(g){
  const src=g.image||g.cover
  return src?`<img src="${esc(px(src,120))}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''
}
const rounds=(tb,g)=>tb.rounds.filter(r=>r.gameId===g.id).sort((a,b)=>a.n-b.n)
const current=new Map(),expanded=new Set()
function mine(tb){return tb.players.find(p=>p.mine)||tb.players.find(p=>p.guest&&token(p.id))}
function ready(e){
  const now=new Date(),timeZone='Europe/Warsaw'
  const day=new Intl.DateTimeFormat('en-CA',{timeZone}).format(now)
  return e.date<day||(e.date===day&&new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now)>=(e.end||'23:59'))
}
function rules(r){
  return [mode(r.scoring),r.teams?t('isTeams'):'',r.lowScore?mode('low'):''].filter(Boolean).join(' · ')
}
function summary(tb,r){
  if(!r)return ''
  if(r.outcome)return mode(r.outcome)+(r.score!=null?' · '+r.score:'')
  const wins=r.entries.filter(e=>e.place===1)
  if(wins.length)return '🏆 '+wins.map(e=>esc(pName(tb.players.find(p=>p.id===e.playerId)))).join(' · ')
  return mode('participants')+' · '+r.entries.length
}
function ref(e,tb,g){return `data-ev="${esc(e.id)}" data-tb="${esc(tb.id)}" data-game="${esc(g?.id||'')}"`}
const anon=()=>choose('Anónimo','Anonymous','Anonimowo')
const privacyLabel=()=>choose('Anonimato','Anonymity','Anonimowość')
const explain=()=>choose(
  'Cada casilla oculta los nombres y comentarios de todos los votos de esa valoración, anteriores y futuros. Una vez guardado, el anonimato es permanente.',
  'Each checked rating hides names and comments for all past and future votes. Once saved, anonymity is permanent.',
  'Zaznaczenie ukrywa nazwy i komentarze wszystkich dotychczasowych i przyszłych głosów w tej ocenie. Po zapisaniu anonimowość jest trwała.')
function privacyCheck(tb,id){
  const done=tb.privateRatings.includes(id)
  return `<label class="rs-secret"><input type="checkbox" data-private="${esc(id)}"${done?' checked disabled':''}>${choose('Votos anónimos para todos','Anonymous votes for everyone','Anonimowe głosy dla wszystkich')}${done?' ✓':''}</label>`
}
function privacyButton(e,tb){
  return mine(tb)?`<button class="btn btn-g btn-sm" data-rs="privacy" ${ref(e,tb)}>${privacyLabel()}</button>`:''
}
function scopes(e,tb){
  const me=mine(tb)
  return [{id:'',name:t('table',{n:tb.n}),votes:tb.tableVotes||[],total:tb.players.length,canVote:!!me},
    ...games(tb).filter(g=>g.id).map(g=>{
      const rows=rounds(tb,g)
      const played=me&&rows.some(r=>r.entries.some(v=>v.playerId===me.id))
      const canVote=!!me&&(played||!rows.length||rows[0].provisional)
      return {...g,...(tb.gameRatings?.[g.id]||{votes:[],total:tb.players.length}),canVote,confirmPlay:canVote&&!played}
    })]
}
function average(votes){return votes.length?votes.reduce((sum,v)=>sum+v.stars,0)/votes.length:0}
const levels=[1,2,3,4,5]
function gems(value,attrs){
  return levels.map(i=>{
    const fill=Math.max(0,Math.min(1,value-i+1))*100
    const style=`class="rs-gem" style="--fill:${fill}%"`
    return attrs?`<button type="button" ${style} ${attrs(i)}></button>`:`<span ${style}></span>`
  }).join('')
}
function starStrip(value){
  return `<span class="rs-stars" aria-hidden="true">${gems(value)}</span>${value?'<b>'+value.toFixed(1)+'</b>':''}`
}
function plaque(e,tb,g){
  const avg=average(g.votes),count=g.votes.length
  const metal=!count?'pending':avg<3?'bronze':avg<5?'silver':'gold'
  const finish={pending:choose('Votación abierta','Voting in progress','Głosowanie trwa'),bronze:choose('Bronce','Bronze','Brąz'),
    silver:choose('Plata','Silver','Srebro'),gold:choose('Oro','Gold','Złoto')}[metal]
  const progress=`${count}/${g.total}`
  const label=esc(`${g.name} · ${count?avg.toFixed(1)+'/5':t('campRateNone')} · ${progress} ${choose('votos','votes','głosów')} · ${finish}`)
  const login=!g.canVote&&!db().me
  const controls=g.canVote||login?i=>`data-rs="${login?'signin':'rate'}" ${ref(e,tb,g)} data-score="${i}" aria-label="${login?t('signIn')+' · ':''}${esc(g.name)} · ${i} / 5"`:null
  const strip=`<span class="rs-stars"${controls?' role="group" aria-label="'+label+'"':' aria-hidden="true"'}>${gems(avg,controls)}</span>`
  const score=`<span class="rs-total">${count?'<b>'+avg.toFixed(1)+'</b>':'<b>–</b>'}<small>${progress}</small></span>`
  const toggle=`<button class="rs-toggle" type="button" data-rs="peek" ${ref(e,tb)} aria-expanded="false" aria-label="${choose('Ver valoraciones','View ratings','Zobacz oceny')} · ${label}">${controls?'':strip}${score}</button>`
  return `<div class="rs-plaque${g.id?'':' rs-badge'}" data-metal="${metal}" title="${label}">
    ${g.id?strip+score:(controls?strip:'')+toggle}
  </div>`
}
function badge(e,tb){
  if(!ready(e)||!tb.players.length)return ''
  const [main,...games]=scopes(e,tb)
  const hint=!main.canVote?(db().me?
    choose('Solo pueden votar quienes participaron en esta mesa.','Only participants at this table can vote.','Głosować mogą tylko uczestnicy tego stołu.'):
    choose('Inicia sesión con la cuenta con la que jugaste para votar.','Sign in with the account you played with to vote.','Aby zagłosować, zaloguj się na konto użyte do gry.')):
    games.some(g=>g.confirmPlay)?choose('Valorar un juego confirma que lo jugaste.','Rating a game confirms you played it.','Ocena gry potwierdza udział w rozgrywce.'):''
  return `<div class="rs-hover" data-tb="${esc(tb.id)}">${plaque(e,tb,main)}
    <div class="rs-peek" popover="manual" inert>
      <div class="rs-list">${hint?'<small>'+hint+'</small>':''}
      ${games.map(g=>`<div class="rs-option"><span>${art(g)}${esc(g.name)}</span>${plaque(e,tb,g)}</div>`).join('')}</div>
      <button type="button" class="rs-info" data-rs="votes" ${ref(e,tb)} aria-haspopup="dialog">+ ${choose('Información','More info','Więcej informacji')}</button>
    </div></div>`
}
// La tarjeta del calendario recorta su contenido. El desplegable se pinta
// en la capa superior y se abre hacia arriba si no hay sitio debajo.
function placePeek(box){
  const menu=$('.rs-peek',box),rect=box.getBoundingClientRect()
  const below=innerHeight-rect.bottom-10,above=rect.top-10
  if(rect.bottom<0||rect.top>innerHeight)return showPeek(box,false)
  const needed=$('.rs-list',menu).scrollHeight+$('.rs-info',menu).offsetHeight+18
  const up=below<Math.min(needed,410)&&above>below
  menu.classList.toggle('above',up)
  menu.style.maxHeight=Math.min(410,up?above:below)+'px'
  menu.style.left=Math.max(10,rect.right-menu.offsetWidth)+'px'
  menu.style.top=(up?rect.top-menu.offsetHeight:rect.bottom)+'px'
}
function movePeek(){
  for(const box of all('.rs-hover.peek'))placePeek(box)
}
window.addEventListener('resize',movePeek)
window.addEventListener('scroll',ev=>{if(!ev.target.closest?.('.rs-peek'))movePeek()},true)
function showPeek(box,open,pin=false){
  if(!box)return
  box.classList.toggle('peek',open)
  box.classList.toggle('pinned',open&&pin)
  $('.rs-toggle',box).setAttribute('aria-expanded',String(open))
  const menu=$('.rs-peek',box)
  menu.inert=!open
  if(open){
    if(menu.showPopover&&!menu.matches(':popover-open'))menu.showPopover()
    placePeek(box)
  }else if(menu.hidePopover&&menu.matches(':popover-open'))menu.hidePopover()
}
function closeOutside(ev){
  for(const box of all('.rs-hover.peek'))if(!box.contains(ev.target))showPeek(box,false)
}
document.addEventListener('pointerover',ev=>{
  const box=ev.target.closest('.rs-hover')
  if(box&&ev.pointerType==='mouse'&&!box.contains(ev.relatedTarget)&&!box.classList.contains('peek')){
    closeOutside(ev)
    showPeek(box,true)
  }
})
document.addEventListener('pointerout',ev=>{
  const box=ev.target.closest('.rs-hover.peek:not(.pinned)')
  if(box&&ev.pointerType==='mouse'&&!box.contains(ev.relatedTarget)&&!$('.rs-peek :focus-visible',box))showPeek(box,false)
})
document.addEventListener('pointerdown',closeOutside,true)
document.addEventListener('focusin',closeOutside)
document.addEventListener('keydown',ev=>{
  if(ev.key!=='Escape')return
  for(const box of all('.rs-hover.peek')){
    if(box.contains(document.activeElement))$('.rs-toggle',box).focus({preventScroll:true})
    showPeek(box,false)
  }
})

// Repintar solo las valoraciones mantiene el podio y el menú en su sitio.
function refreshRatings(e,tb){
  for(const box of all('.rs-hover').filter(el=>el.dataset.tb===tb.id)){
    const list=$('.rs-list',box),scroll=list.scrollTop
    const focus=all('button',box).indexOf(document.activeElement)
    const tmp=document.createElement('template')
    tmp.innerHTML=badge(e,tb)
    box.replaceChildren(...tmp.content.firstElementChild.children)
    showPeek(box,box.classList.contains('peek'),box.classList.contains('pinned'))
    $('.rs-list',box).scrollTop=scroll
    if(focus>=0)all('button',box)[focus]?.focus({preventScroll:true})
    const root=box.closest('.rs-history')
    if(!root)continue
    tmp.innerHTML=history(e,tb,false)
    all('details',root).forEach(el=>el.remove())
    root.append(...tmp.content.firstElementChild.children)
  }
}

const pending=new Map()
let saving=null
async function flushVotes(){
  while(pending.size){
    const changed=new Map()
    for(const [key,vote] of pending){
      pending.delete(key)
      const {body,score}=vote
      changed.set(body.tableId,body.eventId)
      try{
        await api('table/result',body)
        if(!pending.has(key))toast(choose('Tu valoración','Your rating','Twoja ocena')+' · '+score+'/5',{type:'success',dur:1600})
      }catch(err){toast(errMsg(err),{type:'warn'})}
    }
    try{await reload()}catch(err){toast(errMsg(err),{type:'warn'})}
    for(const [tid,id] of changed){
      const e=EV(id),tb=e?.tables.find(x=>x.id===tid)
      if(tb?.players.length&&ready(e))refreshRatings(e,tb)
    }
  }
}
function quickVote(e,tb,game,btn){
  const me=mine(tb),score=Number(btn.dataset.score)
  if(!me||!ready(e)||!levels.includes(score))return
  const body={eventId:e.id,tableId:tb.id,playerId:me.id,token:token(me.id),
    ...(game?{games:[{gameId:game,stars:score}]}:{stars:score})}
  const strip=btn.closest('.rs-stars')
  strip.setAttribute('aria-busy','true')
  all('button',strip).forEach(el=>el.style.setProperty('--fill',+el.dataset.score<=score?'100%':'0%'))
  pending.set([tb.id,me.id,game].join('/'),{body,score})
  if(!saving)saving=flushVotes().finally(()=>{saving=null})
  return saving
}
function report(e,tb,privacyOnly=false,selectedGame=''){
  const me=mine(tb)
  if(privacyOnly&&!me)return
  const head=privacyOnly?privacyLabel():choose('Valoraciones','Ratings','Oceny')
  const rows=scopes(e,tb).map(g=>{
    const locked=tb.privateRatings.includes(g.id)
    if(privacyOnly)return `<section class="rs-card"><b>${esc(g.name)}</b>${privacyCheck(tb,g.id)}</section>`
    return `<details class="rs-breakdown"${g.id===selectedGame?' open':''}><summary>${art(g)}<span>${esc(g.name)} <small>· ${g.votes.length}</small></span><i>${starStrip(average(g.votes))}</i></summary>
      ${locked?'<small>'+privacyLabel()+' ✓</small>':''}
      ${g.votes.map(v=>`<div class="rs-voter"><span>${esc(!locked&&v.name?v.name:anon())}</span>${starStrip(v.stars)}</div>`).join('')||'<small>'+t('campRateNone')+'</small>'}
    </details>`
  }).join('')
  const links=me&&!privacyOnly?`<div class="rs-line"><button class="btn btn-p btn-sm" data-rs="mine" ${ref(e,tb)}>${t('myRes')}</button>${privacyButton(e,tb)}</div>`:''
  dialog(head,t('table',{n:tb.n})+' · '+e.date,links+(privacyOnly?'<p>'+explain()+'</p>':'')+rows,
    privacyOnly?async root=>{
      const privacy=all('[data-private]:checked:enabled',root).map(box=>box.dataset.private)
      if(!privacy.length){root.close();return}
      return api('table/result',{eventId:e.id,tableId:tb.id,playerId:me.id,token:token(me.id),privacy})
    }:null)
}
function tools(e,tb){
  if(!ready(e)||!tb.players.length)return ''
  const attrs=ref(e,tb)
  return (mine(tb)?`<button class="btn btn-p btn-sm" data-rs="mine" ${attrs}>${t('myRes')}</button>`:'')+
    (tb.canEditGames&&games(tb).length?`<button class="btn btn-g btn-sm" data-rs="pick" ${attrs}>${mode('result')}</button>`:'')
}
function history(e,tb,scene){
  if(!ready(e)||!tb.players.length)return ''
  const list=games(tb)
  const view=scene?`<div class="rs-frame"><div class="view3d rs-view" data-ev="${e.id}" data-tb="${tb.id}"></div>${badge(e,tb)}</div>`:''
  const {round:chosen}=selectedSlide(tb)
  return `<section class="rs-history">${view}${list.map(g=>{
    const rows=rounds(tb,g), key=tb.id+'/'+g.id, last=rows.at(-1)
    if(!rows.length&&!tb.canEditGames&&!mine(tb))return ''
    const ratings=tb.gameRatings?.[g.id]?.votes||[]
    const mean=ratings.length?(ratings.reduce((s,r)=>s+r.stars,0)/ratings.length).toFixed(1):''
    return `<details data-history="${esc(key)}"${expanded.has(key)?' open':''}>
      <summary>${art(g)}<span><b>${esc(g.name)}</b><small>${last?mode('round')+' '+last.n+' · '+summary(tb,last):rules(g)}</small></span>${mean?'<b class="rs-avg">★ '+mean+'</b>':''}</summary>
      ${rows.map(r=>`<div class="rs-round"><div class="rs-line"><b>${mode('round')} ${r.n}</b>
      <span>${esc(r.outcome?mode(r.outcome):rules(r))}${r.score==null?'':' · '+r.score}</span>
      <button class="btn btn-g btn-sm" data-rs="podium" data-id="${r.id}" ${ref(e,tb,g)} aria-pressed="${chosen?.id===r.id}">${mode('podium')}</button>
      ${tb.canEditGames?`<button class="btn btn-g btn-sm" data-rs="edit" data-id="${r.id}" ${ref(e,tb,g)}>${t('edit')}</button>`:''}</div>
      <div class="rs-line">${[...r.entries].sort((a,b)=>(a.place||99)-(b.place||99)).map(v=>{
        const pl=tb.players.find(p=>p.id===v.playerId)
        if(!pl)return ''
        return `<span class="pill">${v.place?medalIcon(v.place)||v.place+'.':''} ${v.team?mode('team')+' '+v.team+' · ':''}${esc(pName(pl))}${v.points==null?'':' · '+v.points}</span>`
      }).join('')}</div></div>`).join('')}
      <div class="rs-line">${tb.canEditGames&&tb.gameIds.includes(g.id)?`<button class="btn btn-g btn-sm" data-rs="edit" ${ref(e,tb,g)}>＋ ${mode('add')}</button>`:''}
      ${mine(tb)&&g.id?`<button class="btn btn-g btn-sm" data-rs="mine" ${ref(e,tb,g)}>★ ${t('rateGame')}</button>`:''}</div>
    </details>`
  }).join('')}</section>`
}
document.addEventListener('toggle',event=>{
  const key=event.target.dataset?.history
  if(key&&event.target.isConnected)event.target.open?expanded.add(key):expanded.delete(key)
},true)
// Una pestaña por título. Con varias partidas, «Ver podio» permite elegir una anterior.
function hasResult(r){
  return !!r&&(!!r.outcome||r.entries.some(v=>v.place!=null||v.points!=null))
}
function selectedSlide(tb){
  const list=games(tb).filter(g=>g.id)
  const saved=current.get(tb.id)
  const latest=tb.rounds.findLast(hasResult)||tb.rounds.findLast(r=>!r.provisional)||tb.rounds.at(-1)
  const game=list.find(g=>g.id===saved?.gameId)||list.find(g=>g.id===latest?.gameId)||list.at(-1)
  const rows=tb.rounds.filter(r=>r.gameId===(game?.id||''))
  const round=rows.find(r=>r.id===saved?.roundId)||rows.findLast(hasResult)||rows.findLast(r=>!r.provisional)||rows.at(-1)
  return {list,game,round}
}
function scene(host){
  const e=EV(host.dataset.ev),tb=e?.tables.find(x=>x.id===host.dataset.tb)
  if(!tb||!host.isConnected)return
  const {list,game,round:r}=selectedSlide(tb)
  const recorded=hasResult(r)
  const me=mine(tb)
  const players=tb.players.map((p,i)=>{
    const entry=r?.entries.find(v=>v.playerId===p.id)
    return {...p,name:pName(p),styleIndex:i+(tb.n===1?0:4),mine:p.id===me?.id,
      place:entry?.place,won:entry?.place===1||!!entry&&r.outcome==='win'}
  })
  const frame=host.parentElement
  const label=$('.rs-caption',frame)||document.createElement('div')
  const multiple=list.length>1
  const status=recorded?mode('round')+' '+r.n+(r.outcome?' · '+mode(r.outcome):''):
    r&&!r.provisional?mode('round')+' '+r.n:choose('Sin resultados','No results','Brak wyników')
  const text=[game?.name,status].filter(Boolean).join(' · ')
  const nav=(direction,title)=>`<button type="button" class="rs-step" data-dir="${direction}" aria-label="${title}"><span></span></button>`
  if(!label.isConnected){
    label.className='rs-caption'
    label.innerHTML=(multiple?nav(-1,choose('Juego anterior','Previous game','Poprzednia gra')):'')+
      '<span class="rs-title" aria-live="polite" aria-atomic="true"></span>'+
      (multiple?'<span class="rs-count"></span>'+nav(1,choose('Juego siguiente','Next game','Następna gra')):'')
    frame.append(label)
    if(multiple)bindSlides(host,label)
  }
  $('.rs-title',label).textContent=text
  label.title=text
  if(multiple)$('.rs-count',label).textContent=(list.indexOf(game)+1)+' / '+list.length
  all('[data-rs=podium]',frame.closest('.rs-history')).forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.id===r?.id)))
  import('./podio.js').then(m=>m.ceremony(host,{games:list,front:game,expByGame:tb.expByGame,players,round:r,account:db().me?.id})).catch(()=>{
    delete host.dataset.motion
    host.textContent=players.map(p=>(medalIcon(p.place)||'')+' '+p.name).join(' · ')
  })
}
function bindSlides(host,label){
  host.classList.add('rs-swipe')
  host.tabIndex=0
  host.setAttribute('role','group')
  host.setAttribute('aria-label',choose('Desliza o usa las flechas para cambiar de juego','Swipe or use arrow keys to change games','Przesuń lub użyj strzałek, aby zmienić grę'))
  function change(dir){
    const tb=EV(host.dataset.ev)?.tables.find(t=>t.id===host.dataset.tb)
    if(!tb)return
    const {list,game}=selectedSlide(tb)
    const next=list[(list.indexOf(game)+dir+list.length)%list.length]
    if(!next)return
    current.set(tb.id,{gameId:next.id})
    scene(host)
  }
  label.onclick=ev=>{
    const btn=ev.target.closest('.rs-step')
    if(btn)change(Number(btn.dataset.dir))
  }
  label.parentElement.addEventListener('keydown',ev=>{
    if(ev.target!==host&&!ev.target.closest('.rs-step'))return
    if(!['ArrowLeft','ArrowRight'].includes(ev.key)||ev.altKey||ev.ctrlKey||ev.metaKey)return
    ev.preventDefault()
    if(!ev.repeat)change(ev.key==='ArrowRight'?1:-1)
  })
  let drag=null
  host.onpointerdown=ev=>{
    if(!ev.isPrimary||ev.button!==0)return
    drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY}
    host.setPointerCapture(ev.pointerId)
  }
  host.onpointerup=ev=>{
    if(drag?.id!==ev.pointerId)return
    const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y
    drag=null
    if(Math.abs(dx)>=Math.min(55,host.clientWidth*.12)&&Math.abs(dx)>Math.abs(dy)*1.35)change(dx<0?1:-1)
  }
  host.onlostpointercapture=host.onpointercancel=()=>{drag=null}
}
const observer=new IntersectionObserver(items=>items.forEach(it=>{if(it.isIntersecting){observer.unobserve(it.target);scene(it.target)}}),{rootMargin:'100px'})
function mount(root){
  observer.disconnect()
  all('.rs-view:empty').forEach(el=>observer.observe(el))
  all('.mesa3d[data-stage] .view3d',root).forEach(host=>{
    const row=host.parentElement,e=EV(row.dataset.event),tb=e?.tables.find(x=>x.id===row.dataset.stage)
    if(tb&&!$('.rs-badge',host))host.insertAdjacentHTML('beforeend',badge(e,tb))
  })
}

function mountLeague(root,rows,previous){
  const stage=$('.rk-stage',root)
  if(!stage)return
  const account=db().me?.id
  const players=rows.map(({name,place,league,recent})=>{
    // La última partida da el mismo color y accesorio de reserva que en la mesa.
    const {tb,p}=recent[0]
    const i=tb.players.findIndex(seat=>seat.id===p.playerId)
    const seat=tb.players[i]
    return {id:seat.id,name,place,league,won:place===1,meeple:seat.meeple,
      mine:seat.id===mine(tb)?.id,styleIndex:i+(tb.n===1?0:4)}
  })
  // Mantener la instantánea al actualizar los datos en segundo plano.
  const key=JSON.stringify([lang(),account,players])
  if(previous?.leagueKey===key){
    stage.replaceWith(previous)
    return
  }
  stage.leagueKey=key
  const view=$('.rk-view',stage),button=$('button',stage)
  button.title=choose('Repetir celebración','Replay celebration','Powtórz świętowanie')
  button.setAttribute('aria-label',button.title)
  async function play(){
    button.disabled=true
    try{
      const {ceremony}=await import('./podio.js')
      await ceremony(view,{league:true,players,account})
      button.disabled=false
    }catch(error){
      // La clasificación sigue disponible en navegadores sin WebGL.
      stage.remove()
      console.warn('Podium',error)
    }
  }
  button.onclick=play
  play()
}

function dialog(title,sub,content,save){
  closePop()
  const d=document.createElement('dialog')
  d.className='rs-dialog slim'
  d.setAttribute('aria-label',title)
  d.innerHTML=`<form><header><div><small>${esc(sub)}</small><h2>${esc(title)}</h2></div><button type="button" class="ib" data-close aria-label="${t('close')}">×</button></header>
   <div class="rs-content">${content}</div><footer><span role="alert"></span><button type="button" class="btn btn-g" data-close>${t(save?'cancel':'close')}</button>
   ${save?`<button class="btn btn-p" type="submit">${t('save')}</button>`:''}</footer></form>`
  document.body.append(d)
  all('[data-close]',d).forEach(btn=>btn.onclick=()=>d.close())
  d.onclose=()=>d.remove()
  function error(message){$('[role=alert]',d).textContent=message}
  $('form',d).onsubmit=async ev=>{
    ev.preventDefault()
    if(!save||d.hasAttribute('aria-busy'))return
    d.setAttribute('aria-busy','true');error('')
    try{
      const response=await save(d,error)
      if(!response)return
      d.close()
      await sync()
      toast(t('resSaved'),{type:'success'})
    }catch(err){error(errMsg(err))}
    finally{d.removeAttribute('aria-busy')}
  }
  d.showModal()
  return d
}
function picker(e,id){
  const tables=e.tables.filter(tb=>tb.canEditGames&&tb.players.length&&(!id||tb.id===id))
  const buttons=tables.map(tb=>`<h3>${t('table',{n:tb.n})}</h3>${games(tb).map(g=>{
    const rows=rounds(tb,g)
    return `<section class="rs-card"><div class="rs-line">${art(g)}<b>${esc(g.name)}</b></div><div class="rs-line">
      ${rows.map(r=>`<button class="btn btn-g btn-sm" data-rs="edit" data-id="${r.id}" ${ref(e,tb,g)}>${t('edit')} · ${mode('round')} ${r.n}</button>`).join('')}
      ${tb.gameIds.includes(g.id)?`<button class="btn btn-p btn-sm" data-rs="edit" ${ref(e,tb,g)}>＋ ${mode('add')}</button>`:''}</div></section>`
  }).join('')}`).join('')
  dialog(mode('result'),e.title||e.date,buttons||t('noPlayers'))
}
function scoreFields(r,v,n,labels=false){
  if(!['points','rank'].includes(r.scoring))return ''
  const pos=v?.pos
  const field=(title,control)=>labels?`<label>${title}${control}</label>`:control
  const points=`<input type="number" step="any" min="-999999" max="999999" class="in sm rs-pts" placeholder="${labels?'—':t('points')}" aria-label="${t('points')}" value="${v?.points??''}">`
  const position=`<select class="in sm rs-pos" aria-label="${t('myPos')}"><option value="">${r.scoring==='points'?'Auto':choose('Sin puesto','Unranked','Bez miejsca')}</option>
    ${Array.from({length:n},(_,i)=>`<option value="${i+1}"${selected(pos===i+1)}>${medalIcon(i+1)} ${t('posN',{n:i+1})}</option>`).join('')}</select>`
  return `<div class="rs-fields">${r.scoring==='points'?field(t('points'),points):''}${field(t('myPos'),position)}</div>`
}
const readScore=root=>({points:$('.rs-pts',root)?.value||null,pos:$('.rs-pos',root)?.value||null})
function edit(e,tb,g,round){
  const rows=rounds(tb,g),last=rows.at(-1),r=round||g,copy=round||last
  const n=tb.players.length
  const line=tb.players.map((p,i)=>{
    const old=copy?.entries.find(v=>v.playerId===p.id)
    return `<div class="rs-entry" data-player="${p.id}">
     <label><input type="checkbox" class="rs-in"${checked(!copy||old)}>${esc(pName(p))}</label>
     ${r.teams?`<select class="in sm rs-select" aria-label="${mode('team')}">${Array.from({length:n},(_,j)=>`<option value="${j+1}"${selected((old?.team||(i%2+1))===j+1)}>${mode('team')} ${j+1}</option>`).join('')}</select>`:scoreFields(r,round&&old,n)}</div>`
  }).join('')
  const teamFields=r.teams?Array.from({length:n},(_,i)=>`<div class="rs-entry" data-team="${i+1}"><b>${mode('team')} ${i+1}</b>${scoreFields(r,round?.entries.find(v=>v.team===i+1),n)}</div>`).join(''):''
  const end=r.scoring==='coop'?`<label>${t('results')}<select class="in rs-out">${['win','loss','draw','unfinished'].map(k=>`<option value="${k}"${selected(k===(round?.outcome||'unfinished'))}>${mode(k)}</option>`).join('')}</select></label>
    <input type="number" step="any" min="-999999" max="999999" class="in rs-shared" value="${round?.score??''}" placeholder="${t('points')} · ${t('optional')}" aria-label="${t('points')}">`:
    `<label class="rs-line"><input type="checkbox" class="rs-unfinished"${checked(round?.outcome==='unfinished')}>${mode('unfinished')}</label>`
  const info=r.scoring==='rank'?choose('Marca el primer puesto de quien ganó. Los demás puestos son opcionales.','Choose first place for the winner. Other places are optional.','Wybierz pierwsze miejsce zwycięzcy. Pozostałe miejsca są opcjonalne.'):
    r.scoring==='points'?choose('Puntos y posición. Usa Auto o elige un puesto para desempatar.','Enter points. Use Auto or choose a place to break ties.','Wpisz punkty. Wybierz Auto lub miejsce, aby rozstrzygnąć remis.'):''
  const base={eventId:e.id,tableId:tb.id,gameId:g.id,id:round?.id,version:round?.version,previous:last?.n||0}
  const submit=async payload=>{
    const result=await api('table/round',{...base,...payload})
    if(!round||round.provisional||payload.remove)current.delete(tb.id)
    expanded.add(tb.id+'/'+g.id)
    return result
  }
  const d=dialog(g.name,`${t('table',{n:tb.n})} · ${mode('round')} ${round?.n||(last?.n||0)+1}`,
    `<div class="rs-line">${art(g)}<b>${rules(r)}</b></div><p>${info}</p><h3>${mode('participants')}</h3>
    <section class="rs-card">${line}${teamFields}</section>${end}
    ${round?`<button type="button" class="btn btn-d btn-sm rs-remove">${t('del')} · ${mode('round')} ${round.n}</button>`:''}`,
    async (root,error)=>{
      const entries=all('[data-player]',root).filter(row=>$('.rs-in',row).checked).map(row=>{
        const team=Number($('.rs-select',row)?.value)||null
        return {playerId:row.dataset.player,team,...readScore(team?$('[data-team="'+team+'"]',root):row)}
      })
      const size=r.teams?new Set(entries.map(v=>v.team)).size:entries.length
      if(!size||r.teams&&size<2)return error(choose('Selecciona participantes y al menos dos equipos si procede.','Choose participants and at least two teams if applicable.','Wybierz uczestników i co najmniej dwie drużyny, jeśli dotyczy.'))
      if(entries.some(v=>Number(v.pos)>size))return error(choose('Revisa los puestos.','Check the places.','Sprawdź miejsca.'))
      return submit({entries,outcome:$('.rs-out',root)?.value||($('.rs-unfinished',root)?.checked?'unfinished':''),score:$('.rs-shared',root)?.value||null})
    })
  function update(){
    const used=new Set()
    for(const entry of all('[data-player]',d)){
      const on=$('.rs-in',entry).checked
      all('select,.rs-pts',entry).forEach(input=>input.disabled=!on)
      if(on&&r.teams)used.add($('.rs-select',entry).value)
    }
    for(const team of all('[data-team]',d)){
      team.hidden=!used.has(team.dataset.team)
      all('select,input',team).forEach(input=>input.disabled=team.hidden)
    }
  }
  d.onchange=update;update()
  if(round)$('.rs-remove',d).onclick=async()=>{
    if(!window.confirm(choose('¿Eliminar esta partida y sus puntuaciones?','Delete this play and its scores?','Usunąć tę rozgrywkę i wyniki?')))return
    try{await submit({remove:true});d.close();await sync()}catch(err){$('[role=alert]',d).textContent=errMsg(err)}
  }
}
function stars(value,label){
  return `<div class="rs-stars rs-rate" data-value="${value||0}" role="group" aria-label="${esc(label)}">
    ${gems(value||0,i=>`aria-label="${i} / 5" data-star="${i}" aria-pressed="${i===value}"`)}</div>`
}
function personalScore(r,me,n){
  if(r.teams||!['rank','points'].includes(r.scoring))return ''
  const v=r.entries?.find(e=>e.playerId===me.id)
  return `<div class="rs-personal" data-round="${r.n?r.id:''}" data-version="${r.version||0}"><small>${mode('round')} ${r.n||1} · ${rules(r)}</small>${scoreFields(r,v,n,true)}</div>`
}
async function personal(e,tb,gid){
  const me=mine(tb)
  if(!me)return
  const base={eventId:e.id,tableId:tb.id,playerId:me.id,token:token(me.id)}
  const data=await api('table/result',{...base,read:true})
  const cards=games(tb).filter(g=>g.id).map(g=>{
    const rows=rounds(tb,g)
    const played=rows.filter(r=>r.entries.some(v=>v.playerId===me.id))
    const old=data.games.find(v=>v.gameId===g.id)
    if(!played.length&&rows.length&&!rows[0].provisional)return ''
    return `<section class="rs-card rs-game" data-id="${g.id}"><label class="rs-line">${art(g)}<b>${esc(g.name)}</b>
      <input type="checkbox" class="rs-played"${checked(played.length||old)}${played.length?' disabled':''}>${choose('Jugué','Played','Grano')}</label>
      ${(played.length?played:[rows[0]||g]).map(r=>personalScore(r,me,tb.players.length)).join('')}
      <div class="rs-line">${t('rateGame')}${stars(old?.stars,g.name)}</div>
      ${privacyCheck(tb,g.id)}</section>`
  }).join('')
  const d=dialog(t('myResT'),t('table',{n:tb.n})+' · '+e.date,`
    ${cards?'<small>'+choose('Anotar un resultado o valorar un juego marca «Jugué».','Entering a result or rating a game selects “Played”.','Wpisanie wyniku lub oceny gry zaznacza udział.')+'</small>'+cards:''}
    <section class="rs-card"><div class="rs-line"><b>${choose('Experiencia en la mesa','Table experience','Ocena stołu')}</b>${stars(data.stars,mode('general'))}</div>
    ${privacyCheck(tb,'')}<small>${explain()}</small>
    <textarea rows="2" class="in" maxlength="200" placeholder="${esc(t('rateNote'))}">${esc(data.note||'')}</textarea>
    <small>${data.noteStatus?t('note'+data.noteStatus[0].toUpperCase()+data.noteStatus.slice(1))+' · ':''}${t('rateNoteS')}</small></section>`,async root=>{
      const changes=[]
      for(const row of all('.rs-game',root)){
        if(!$('.rs-played',row).checked||!row.dataset.changed)continue
        const score=Number($('.rs-rate',row).dataset.value)||null
        const prev=data.games.find(v=>v.gameId===row.dataset.id)
        if(!score&&prev?.body&&!window.confirm(choose('¿Retirar también tu reseña de este juego?','Remove your written review too?','Usunąć też recenzję?')))return
        const results=all('.rs-personal',row).filter(el=>el.dataset.changed).map(el=>({
          id:el.dataset.round||null,version:+el.dataset.version,...readScore(el)
        }))
        changes.push({gameId:row.dataset.id,stars:score,anonymous:!!$('[data-private]:checked',row),results})
      }
      return api('table/result',{...base,anonymous:!!$('[data-private=""]:checked',root),stars:Number($('.rs-card:not(.rs-game) .rs-rate',root).dataset.value)||null,note:$('textarea',root).value,games:changes})
    })
  function changed(target){
    const game=target.closest('.rs-game')
    if(game&&!target.matches('.rs-played'))$('.rs-played',game).checked=true
    for(const selector of ['.rs-game','.rs-personal']){
      const parent=target.closest(selector)
      if(parent)parent.dataset.changed='1'
    }
  }
  d.oninput=ev=>changed(ev.target)
  d.onclick=ev=>{
    const btn=ev.target.closest('[data-star]')
    if(!btn)return
    const parent=btn.parentElement
    const value=+parent.dataset.value===+btn.dataset.star?0:+btn.dataset.star
    parent.dataset.value=value
    all('button',parent).forEach(b=>{b.style.setProperty('--fill',+b.dataset.star<=value?'100%':'0%');b.setAttribute('aria-pressed',String(+b.dataset.star===value))})
    changed(btn)
  }
  const card=all('.rs-game',d).find(el=>el.dataset.id===gid)
  if(card)card.scrollIntoView({block:'center'})
}
document.addEventListener('click',async ev=>{
  const btn=ev.target.closest('[data-rs]')
  if(!btn)return
  const {ev:id,tb:tid,game,rs}=btn.dataset
  const box=btn.closest('.rs-hover')
  if(rs==='signin'){
    showPeek(box,false)
    signIn()
    return
  }
  if(rs==='peek'){
    showPeek(box,!box.classList.contains('pinned'),true)
    return
  }
  if(saving&&['votes','mine','pick','edit'].includes(rs))await saving
  const e=EV(id),tb=e?.tables.find(x=>x.id===tid)
  if(!tb)return
  try{
    if(rs==='rate')return await quickVote(e,tb,game,btn)
    if(rs==='votes'||rs==='privacy'||rs==='mine')btn.closest('dialog')?.close()
    if(rs==='votes'||rs==='privacy'){
      showPeek(box,false)
      report(e,tb,rs==='privacy',game)
    }
    if(rs==='pick')picker(e,tid)
    if(rs==='mine')await personal(e,tb,game)
    if(rs==='edit'){
      btn.closest('dialog')?.close()
      edit(e,tb,games(tb).find(g=>g.id===game),tb.rounds.find(r=>r.id===btn.dataset.id))
    }
    if(rs==='podium'){
      const root=btn.closest('.rs-history')
      current.set(tid,{gameId:game,roundId:btn.dataset.id})
      const host=$('.rs-view',root)
      if(host){scene(host);host.scrollIntoView({block:'center'})}
    }
  }catch(err){toast(errMsg(err),{type:'warn'})}
})

function stats(events,onlyMine=false){
  const people=new Map()
  for(const e of [...events].sort((a,b)=>b.date.localeCompare(a.date)))for(const tb of e.tables){
    for(const p of tb.players){
      if(onlyMine?!p.mine:!p.inRank||p.anon||!p.name)continue
      const key=p.name.trim().toLowerCase()
      if(!people.has(key))people.set(key,{name:p.name,avatar:p.avatar,sessions:0,wins:0,pod:0,pts:0,league:0,coop:0,coopWins:0,recent:[],rates:[],games:new Map(),mates:new Map()})
      const r=people.get(key)
      if(p.rating)r.rates.push(p.rating)
      for(const round of [...tb.rounds].reverse()){
        const v=round.entries.find(v=>v.playerId===p.id)
        if(!v)continue
        r.sessions++
        r.recent.push({e,tb,round,p:v})
        if(round.scoring==='coop'){r.coop++;if(round.outcome==='win')r.coopWins++}
        if(round.outcome!=='unfinished'&&v.place){
          if(v.place===1)r.wins++
          if(v.place<=3){r.pod++;r.league+=[3,2,1][v.place-1]}
        }
        const g=r.games.get(round.gameId)||{name:round.name,n:0,record:null}
        g.n++
        if(round.outcome!=='unfinished'&&v.points!=null&&(g.record==null||(round.lowScore?v.points<g.record:v.points>g.record)))g.record=v.points
        r.games.set(round.gameId,g)
        for(const other of tb.players)if(other!==p&&other.inRank&&other.name&&round.entries.some(v=>v.playerId===other.id)){
          r.mates.set(other.name,(r.mates.get(other.name)||0)+1)
        }
      }
    }
  }
  // Reservar una plaza no es jugar. Sí cuentan las partidas sin puntos ni podio.
  const rows=[...people.values()].filter(r=>onlyMine||r.sessions>0).map(r=>({...r,gc:r.games.size,pts:r.league,
    avg:r.rates.length?r.rates.reduce((a,b)=>a+b,0)/r.rates.length:null}))
    .sort((a,b)=>b.league-a.league||b.wins-a.wins||b.pod-a.pod)
  // Los desempates de orden visual no rompen un empate en puntos de liga.
  if(!onlyMine)rows.forEach((row,i)=>{
    row.place=i>0&&row.league===rows[i-1].league?rows[i-1].place:i+1
  })
  return rows
}
function details(r){
  if(!r?.sessions)return ''
  const mates=[...r.mates].sort((a,b)=>b[1]-a[1]).slice(0,3)
  return `<details class="rs-stats"><summary>${t('games')} · ${r.gc} · ${choose('Victorias cooperativas','Co-op wins','Wspólne wygrane')} · ${r.coopWins}/${r.coop}</summary>
    ${mates.length?`<p>${choose('Compañeros habituales','Frequent players','Często grasz z')} · ${mates.map(([n])=>esc(n)).join(', ')}</p>`:''}
    ${[...r.games.values()].map(g=>`<p>${esc(g.name)} · ×${g.n} ${g.record==null?'':' · '+choose('Récord','Best','Rekord')+' '+g.record}</p>`).join('')}</details>`
}
function exportRows(events){
  const head=[t('events'),t('table',{n:''}),t('games'),mode('round'),t('player'),mode('team'),t('points'),t('myPos'),t('results'),mode('general'),t('rateGame')]
  const rows=[]
  for(const e of events)for(const tb of e.tables)for(const r of tb.rounds)for(const entry of r.entries){
    const player=tb.players.find(p=>p.id===entry.playerId)
    if(!player)continue
    const rv=db().reviews.filter(v=>v.eventId===e.id&&v.gameId===r.gameId)
    rows.push([e.date,tb.n,r.name,r.n,pName(player),entry.team||'',entry.points??r.score??'',entry.place||'',mode(r.outcome)||'',player.rating||'',rv.length?rv.reduce((a,v)=>a+v.stars,0)/rv.length:''])
  }
  return {rows,head}
}
return {settings,config,suggest,history,tools,ready,picker,mount,mountLeague,mine,stats,details,exportRows,mode,privacyButton,anon}
}
