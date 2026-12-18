import {chooseGames,thumbnail} from './selector.js'

const copy={
  es:{title:'Votación',start:'Crear votación',again:'Nueva votación',close:'Cerrar votación',
    multiple:'Permitir votar por varios juegos',multiTitle:'Voto múltiple',voter:'votante',voters:'votantes',
    multiHint:'Marca todos los juegos que te apetezcan. Pulsa de nuevo para desmarcar. Los cambios se guardan al instante.',
    confirm:'El resultado quedará guardado. Podrás cambiar los juegos de la mesa por separado.',
    join:'Apúntate a esta mesa para votar.',pick:'Elige un juego. Puedes cambiar tu voto hasta el cierre.',
    change:'Elige otro juego para cambiar tu voto o pulsa el marcado para retirarlo.',
    winner:'Juego ganador',tie:'Empate',empty:'Sin votos',votes:'votos',one:'voto',closed:'Resultado',
    games:'juegos',leading:'En cabeza',view:'Ver',vote:'Votar',edit:'Mi voto',hide:'Ocultar',
    tables:'Mesas',all:'Todas',seats:'Plazas',create:'Crear mesa y votación'},
  en:{title:'Poll',start:'Create poll',again:'New poll',close:'Close poll',
    multiple:'Allow votes for multiple games',multiTitle:'Multiple choice',voter:'voter',voters:'voters',
    multiHint:'Pick as many games as you like. Tap again to deselect. Changes are saved automatically.',
    confirm:'The result will be saved. You can change the games at this table separately.',
    join:'Join this table to vote.',pick:'Pick one game. You can change your vote until the poll closes.',
    change:'Pick another game to change your vote or select the same game to withdraw it.',
    winner:'Winning game',tie:'Tie',empty:'No votes',votes:'votes',one:'vote',closed:'Result',
    games:'games',leading:'Leading',view:'View',vote:'Vote',edit:'My vote',hide:'Hide',
    tables:'Tables',all:'All',seats:'Seats',create:'Create table & poll'},
  pl:{title:'Głosowanie',start:'Utwórz głosowanie',again:'Nowe głosowanie',close:'Zakończ głosowanie',
    multiple:'Zezwól na wybór kilku gier',multiTitle:'Wielokrotny wybór',
    multiHint:'Zaznacz wszystkie gry, w które chcesz zagrać. Kliknij ponownie, aby odznaczyć. Zmiany zapisują się automatycznie.',
    confirm:'Wynik zostanie zapisany. Gry na stole możesz zmienić osobno.',
    join:'Dołącz do tego stołu, aby zagłosować.',pick:'Wybierz jedną grę. Możesz zmienić głos do końca głosowania.',
    change:'Wybierz inną grę, aby zmienić głos, lub kliknij zaznaczoną, aby go wycofać.',
    winner:'Zwycięska gra',tie:'Remis',empty:'Brak głosów',votes:'głosów',one:'głos',closed:'Wynik',
    games:'gier',leading:'Prowadzi',view:'Zobacz',vote:'Głosuj',edit:'Mój głos',hide:'Zwiń',
    tables:'Stoły',all:'Wszystkie',seats:'Miejsca',create:'Utwórz stół'}
}

// El portal reconstruye las mesas al sincronizar. Cada votación conserva su
// propio estado de apertura mientras el usuario permanezca en la página.
const expanded=new Set()
const pending=new Map()
function element(tag,cls,label){
  const node=document.createElement(tag)
  node.className=cls
  if(label!=null)node.textContent=label
  if(tag==='button')node.type='button'
  return node
}

export function propose({games,lang,start,opener,initial=[],table,targets}){
  const t=copy[lang]||copy.en
  const controls=element('div','poll-targets')
  const multiple=element('input','')
  multiple.type='checkbox'
  const mode=element('label','poll-multiple')
  mode.append(multiple,t.multiple)
  const config={controls}
  if(!table){
    const label=element('label','',t.seats)
    const seats=element('select','')
    for(let i=2;i<=12;i++)seats.add(new Option(i,i,false,i===4))
    label.append(seats)
    controls.append(label)
    config.createLabel=t.create
    config.selection=()=>({newTable:true,seats:Number(seats.value),multiple:multiple.checked})
  }else{
    const destinations=targets()
    const label=element('b','',t.tables)
    const group=element('div','poll-tables slim')
    group.setAttribute('role','group')
    group.setAttribute('aria-label',t.tables)
    const all=element('button','poll-all',t.all)
    const checks=destinations.map(target=>{
      const item=element('label','')
      const box=element('input','')
      box.type='checkbox'
      box.value=target.id
      box.checked=target.id===table.id
      item.title=[target.date,target.title,target.label,target.name].join(' · ')
      box.setAttribute('aria-label',item.title)
      const text=element('span','')
      const sameDay=destinations.some(other=>other.eventId!==target.eventId&&other.date===target.date)
      text.append(element('b','',target.label+' · '+target.date),element('small','',sameDay?target.title+' · '+target.name:target.name))
      item.append(box,text)
      group.append(item)
      return box
    })
    function updateAll(){
      all.setAttribute('aria-pressed',String(checks.every(c=>c.checked)))
      label.textContent=t.tables+' · '+checks.filter(c=>c.checked).length+'/'+checks.length
    }
    group.onchange=updateAll
    all.onclick=()=>{
      const check=!checks.every(c=>c.checked)
      for(const box of checks)box.checked=check
      group.dispatchEvent(new Event('change',{bubbles:true}))
    }
    updateAll()
    controls.append(label,all,group)
    if(checks.length===1){label.hidden=all.hidden=true;checks[0].disabled=true}
    config.selection=()=>{
      const targets=destinations.filter((_,i)=>checks[i].checked).map(d=>({tableId:d.id,eventId:d.eventId}))
      return targets.length?{targets,multiple:multiple.checked}:null
    }
  }
  controls.append(mode)
  chooseGames(games,lang,start,opener,initial,config)
}

export function renderPoll(host,params){
  const {table,lang,manager,seat,vote,refresh,close,confirm}=params
  const t=copy[lang]||copy.en
  const {poll}=table
  function manage(container){
    if(!manager)return
    if(!poll||poll.closed){
      const create=element('button','btn btn-g btn-sm poll-start',poll?t.again:t.start)
      create.onclick=()=>propose({...params,opener:create})
      container.append(create)
    }else{
      const finish=element('button','btn btn-g btn-sm poll-close',t.close)
      finish.onclick=()=>confirm(t.close,t.confirm,()=>{expanded.delete(poll.id);close()})
      container.append(finish)
    }
  }
  if(!poll){manage(host);return}
  const key=poll.id+'/'+seat?.id
  let choices=pending.get(key)?.ids||params.choices
  const total=poll.voters??poll.options.reduce((n,g)=>n+g.votes,0)
  const max=Math.max(...poll.options.map(g=>g.votes))
  const leaders=max?poll.options.filter(g=>g.votes===max):[]
  const interactive=!!seat&&!poll.closed
  const tied=leaders.length>1
  const status=tied?t.tie:leaders.length?(poll.closed?'★ ':t.leading+' · ')+leaders[0].name:''
  const toggle=element('button','poll-toggle')
  const title=element('strong','',poll.closed?t.closed:poll.multiple?t.multiTitle:t.title)
  const seats=table.players.length
  const votes=poll.closed||!seats?total:total+'/'+seats
  const singular=(poll.closed||!seats?total:seats)===1
  const unit=poll.multiple?(singular?t.voter:t.voters):(singular?t.one:t.votes)
  const count=element('span','poll-count',lang==='pl'?(poll.multiple?'Głosujący · ':'Głosy · ')+votes:votes+' '+unit)
  const info=element('span','poll-info')
  const games=poll.options.length+' '+(lang==='pl'&&new Intl.PluralRules('pl').select(poll.options.length)==='few'?'gry':t.games)
  const detail=element('span','poll-detail',poll.closed?status||t.empty:games+(status?'  ·  '+status:''))
  detail.title=detail.textContent
  const action=element('span','poll-action')
  info.append(title,count,detail)
  toggle.append(element('span','poll-icon'),info,action)
  const panel=element('div','poll-panel')
  panel.id=(host.closest('#drawer')?'drawer-poll-':'poll-')+poll.id
  toggle.setAttribute('aria-controls',panel.id)
  host.append(toggle,panel)
  function show(open){
    toggle.setAttribute('aria-expanded',String(open))
    panel.hidden=!open
    action.textContent=open?t.hide:interactive?(choices.length?'✓ '+t.edit:t.vote):t.view
    if(open&&!panel.childElementCount){
      const message=poll.closed
        ? (max?(tied?t.tie:t.winner)+' · '+leaders.map(g=>g.name).join(' / '):t.empty)
        : !seat?t.join:poll.multiple?t.multiHint:choices.length?t.change:t.pick
      const head=element('div','poll-head')
      head.append(element('p','poll-hint',message))
      manage(head)
      const list=element('div','poll-options')
      panel.append(head,list)
      for(const game of poll.options){
        const winner=poll.closed&&leaders.includes(game)
        const option=element(interactive?'button':'div','poll-game'+(winner?' winner':''))
        const art=element('span','poll-cover',game.name.slice(0,1))
        art.append(thumbnail(game))
        const body=element('span','poll-choice')
        const bar=element('span','poll-bar')
        const fill=element('span','')
        fill.style.width=(total?100*game.votes/total:0)+'%'
        bar.append(fill)
        body.append(element('span','',game.name),bar)
        option.append(art,body,element('b','',game.votes))
        if(interactive){
          option.setAttribute('aria-pressed',String(choices.includes(game.id)))
          option.onclick=async()=>{
            // Conserva también los clics rápidos durante el guardado o la sincronización.
            const previous=pending.get(key)
            const current=previous?.ids||choices
            choices=current.includes(game.id)?current.filter(id=>id!==game.id)
              :poll.multiple?[...current,game.id]:[game.id]
            pending.set(key,{ids:choices,index:poll.options.indexOf(game)})
            poll.options.forEach((g,i)=>list.children[i].setAttribute('aria-pressed',String(choices.includes(g.id))))
            if(previous)return
            list.setAttribute('aria-busy','true')
            try{
              let sent
              do{
                sent=pending.get(key)
                if(!await vote(sent.ids)){
                  pending.delete(key)
                  await refresh()
                  return
                }
                if(sent===pending.get(key))await refresh()
              }while(sent!==pending.get(key))
              const updated=document.getElementById(panel.id)
              if(updated&&!updated.hidden&&document.activeElement===document.body){
                updated.querySelectorAll('button.poll-game')[sent.index]?.focus({preventScroll:true})
              }
            }finally{pending.delete(key);list.removeAttribute('aria-busy')}
          }
        }
        list.append(option)
      }
    }
  }
  toggle.onclick=()=>{
    if(panel.hidden)expanded.add(poll.id)
    else expanded.delete(poll.id)
    show(panel.hidden)
  }
  show(expanded.has(poll.id))
}
