import {chooseGames,thumbnail} from './selector.js'

const copy={
  es:{title:'¿A qué jugamos?',start:'Crear votación',again:'Nueva votación',close:'Cerrar votación',
    confirm:'El resultado quedará guardado. Podrás cambiar los juegos de la mesa por separado.',
    join:'Apúntate a esta mesa para votar.',pick:'Elige un juego. Puedes cambiar tu voto hasta el cierre.',
    change:'Elige otro juego para cambiar tu voto o pulsa el marcado para retirarlo.',
    winner:'Juego ganador',tie:'Empate',empty:'Sin votos',votes:'Votos',closed:'Votación cerrada'},
  en:{title:'What shall we play?',start:'Create poll',again:'New poll',close:'Close poll',
    confirm:'The result will be saved. You can change the games at this table separately.',
    join:'Join this table to vote.',pick:'Pick one game. You can change your vote until the poll closes.',
    change:'Pick another game to change your vote or select the same game to withdraw it.',
    winner:'Winning game',tie:'Tie',empty:'No votes',votes:'Votes',closed:'Poll closed'},
  pl:{title:'W co gramy?',start:'Utwórz głosowanie',again:'Nowe głosowanie',close:'Zakończ głosowanie',
    confirm:'Wynik zostanie zapisany. Gry na stole możesz zmienić osobno.',
    join:'Dołącz do tego stołu, aby zagłosować.',pick:'Wybierz jedną grę. Możesz zmienić głos do końca głosowania.',
    change:'Wybierz inną grę, aby zmienić głos, lub kliknij zaznaczoną, aby go wycofać.',
    winner:'Zwycięska gra',tie:'Remis',empty:'Brak głosów',votes:'Głosy',closed:'Głosowanie zakończone'}
}

function element(tag,cls,label){
  const node=document.createElement(tag)
  node.className=cls
  if(label!=null)node.textContent=label
  if(tag==='button')node.type='button'
  return node
}

export function renderPoll(host,{table,lang,manager,seat,choice,games,initial,start,vote,close,confirm}){
  const t=copy[lang]||copy.en
  const {poll}=table
  const head=element('div','poll-head')
  host.append(head)
  if(!poll||poll.closed){
    if(manager){
      const create=element('button','btn btn-g btn-sm poll-start',poll?t.again:t.start)
      create.onclick=()=>chooseGames(games,lang,start,create,initial,true)
      head.append(create)
    }
    if(!poll)return
  }else if(manager){
    const finish=element('button','btn btn-g btn-sm',t.close)
    finish.onclick=()=>confirm(t.close,t.confirm,close)
    head.append(finish)
  }
  const total=poll.options.reduce((n,g)=>n+g.votes,0)
  const max=Math.max(...poll.options.map(g=>g.votes))
  const winners=poll.closed&&max?poll.options.filter(g=>g.votes===max):[]
  const title=element('h4','',poll.closed?t.closed:t.title)
  const count=element('span','poll-count',t.votes+' · '+total+(poll.closed?'':' / '+table.players.length))
  head.prepend(title,count)
  const interactive=!!seat&&!poll.closed
  const message=poll.closed
    ? (max?(winners.length>1?t.tie:t.winner)+' · '+winners.map(g=>g.name).join(' / '):t.empty)
    : !seat?t.join:choice?t.change:t.pick
  host.append(element('p','poll-hint',message))
  const list=element('div','poll-options')
  host.append(list)
  for(const game of poll.options){
    const chosen=choice===game.id
    const option=element(interactive?'button':'div','poll-game'+(winners.includes(game)?' winner':''))
    const art=element('span','poll-cover',game.name.slice(0,1))
    art.append(thumbnail(game))
    const info=element('span','poll-choice')
    const bar=element('span','poll-bar')
    const fill=element('span','')
    fill.style.width=(total?100*game.votes/total:0)+'%'
    bar.append(fill)
    info.append(element('span','',game.name),bar)
    option.append(art,info,element('b','',game.votes))
    if(interactive){
      option.setAttribute('aria-pressed',String(chosen))
      option.onclick=async()=>{
        if(list.hasAttribute('aria-busy'))return
        list.setAttribute('aria-busy','true')
        try{await vote(chosen?null:game.id)}
        finally{list.removeAttribute('aria-busy')}
      }
    }
    list.append(option)
  }
}
