import {coverUrls} from './portadas.js'
const copy = {
  es: {
    search: 'Buscar un juego', empty: 'No hay juegos con ese nombre.',
    remove: 'Quitar', apply: 'Guardar', cancel: 'Cancelar', selected: 'Juegos elegidos',
    clear: 'La mesa quedará sin juegos y conservará sus reservas.', error: 'No se pudo guardar. Comprueba tu sesión y vuelve a intentarlo.'
  },
  en: {
    search: 'Search for a game', empty: 'No matching games.',
    remove: 'Remove', apply: 'Save', cancel: 'Cancel', selected: 'Selected games',
    clear: 'The table will have no games and will keep its bookings.', error: 'Unable to save. Check your session and try again.'
  },
  pl: {
    search: 'Szukaj gry', empty: 'Nie znaleziono pasujących gier.',
    remove: 'Usuń', apply: 'Zapisz', cancel: 'Anuluj', selected: 'Wybrane gry',
    clear: 'Stół pozostanie bez gier i zachowa rezerwacje.', error: 'Nie udało się zapisać. Sprawdź sesję i spróbuj ponownie.'
  }
}

function fold(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l')
}

export function thumbnail(game) {
  const image = new Image()
  image.alt = ''
  image.loading = 'lazy'
  image.decoding = 'async'
  const urls = coverUrls(game,160)
  image.onerror = () => { if (urls.length) image.src = urls.shift(); else image.hidden = true }
  if (urls.length) image.src = urls.shift()
  else image.hidden = true
  return image
}

export function chooseGames(games, lang, onApply, opener, initial=null, poll=false, expansions=null) {
  if (document.querySelector('.box-picker[open]')) return
  const t = {...(copy[lang] || copy.es)}
  const editing=Array.isArray(initial)
  if(poll)Object.assign(t,{
    es:{title:'¿A qué jugamos?',label:'Votación',note:'Elige al menos dos juegos. Cada mesa tendrá su propia votación.',apply:'Abrir votación'},
    en:{title:'What shall we play?',label:'Poll',note:'Choose at least two games. Each table gets its own poll.',apply:'Start poll'},
    pl:{title:'W co gramy?',label:'Głosowanie',note:'Wybierz co najmniej dwie gry. Każdy stół głosuje osobno.',apply:'Rozpocznij'}
  }[lang]);
  else if(editing)Object.assign(t,{
    es:{title:'Añadir o quitar juegos',label:'Tu mesa',note:'Pulsa un juego para añadirlo o quitarlo. Se mantienen las plazas y las reservas.'},
    en:{title:'Add or remove games',label:'Your table',note:'Select a game to add or remove it. Seats and bookings stay the same.'},
    pl:{title:'Dodaj lub usuń gry',label:'Twój stół',note:'Kliknij grę, aby ją dodać lub usunąć. Liczba miejsc i rezerwacje pozostaną bez zmian.'}
  }[lang]);
  else Object.assign(t,{
    es:{title:'Montar mesa',label:'Mesa libre',note:'Elige uno o varios juegos. El primero determina el número de plazas.',apply:'Montar mesa'},
    en:{title:'Set up table',label:'Free table',note:'Choose one or more games. The first sets the seat count.',apply:'Set up table'},
    pl:{title:'Przygotuj stół',label:'Wolny stół',note:'Wybierz jedną lub więcej gier. Pierwsza określa liczbę miejsc.',apply:'Przygotuj stół'}
  }[lang]);
  const catalog = new Map(games.map(game => [game.id, game]))
  const draft = [...(initial||[])]
  const selections = new Map(Object.entries(expansions?.initial||{}))
  const dialog = document.createElement('dialog')
  dialog.className = 'box-picker'
  dialog.setAttribute('aria-labelledby', 'box-picker-title')
  dialog.setAttribute('aria-describedby', 'box-picker-note')
  dialog.innerHTML = `
    <div class="bp-header">
      <div class="bp-label">${t.label}</div>
      <h2 id="box-picker-title">${t.title}</h2>
      <p id="box-picker-note">${t.note}</p>
      <button type="button" class="ib bp-close" aria-label="${t.cancel}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
      <input type="search" class="in" placeholder="${t.search}" aria-label="${t.search}">
    </div>
    <div class="bp-games slim"></div>
    <div class="bp-exps slim" hidden></div>
    <div class="bp-footer">
      <div class="bp-choices" role="group" aria-label="${t.selected}"></div>
      <button type="button" class="btn btn-g btn-sm bp-toggle" hidden></button>
      <div class="bp-actions">
        <span class="bp-total" role="status" aria-atomic="true"></span>
        <button type="button" class="btn btn-g bp-cancel">${t.cancel}</button>
        <button type="button" class="btn btn-p bp-apply">${t.apply}</button>
      </div>
    </div>`
  const $ = selector => dialog.querySelector(selector)
  const list = $('.bp-games')
  const choices = $('.bp-choices')
  const apply = $('.bp-apply')
  const search = $('input')
  const xp = $('.bp-exps')
  const toggleXp = $('.bp-toggle')
  if(poll){
    search.before(poll.controls)
    poll.controls.onchange=updateActions
    if(poll.createLabel)apply.textContent=poll.createLabel
  }
  function expansionGames(){
    return expansions ? draft.map(id=>catalog.get(id)).filter(g=>g.exps?.length) : []
  }
  function selected(game){
    return selections.get(game.id) ?? game.exps.filter(x=>x.owned).map(x=>x.id)
  }
  function updateActions(){
    const same=editing && draft.length===initial.length && draft.every((id,i)=>initial[i]===id)
    const expandable=expansionGames()
    const changed=expandable.some(g=>JSON.stringify(selected(g))!==JSON.stringify(expansions.initial[g.id]))
    apply.disabled=dialog.hasAttribute('aria-busy') || (poll?draft.length<2||!poll.selection():editing?same&&!changed:!draft.length)
    toggleXp.hidden=!expandable.length
    if(expandable.length){
      const count=expandable.reduce((n,g)=>n+selected(g).length,0)
      toggleXp.textContent=xp.hidden?expansions.title+' · '+count+' ›':({es:'‹ Volver a juegos',en:'‹ Back to games',pl:'‹ Wróć do gier'})[lang]
    }
  }
  toggleXp.onclick=()=>{
    xp.hidden=!xp.hidden
    dialog.classList.toggle('show-expansions',!xp.hidden)
    $('#box-picker-title').textContent=xp.hidden?t.title:expansions.title
    if(!xp.hidden){
      xp.replaceChildren()
      for(const game of expansionGames()){
        const group=document.createElement('section')
        group.innerHTML=expansions.render(game,selected(game))
        const heading=document.createElement('h3')
        heading.textContent=game.name
        group.prepend(heading)
        const box=group.querySelector('.xpick')
        const button=box.querySelector('.xpick-h')
        button.onclick=()=>{
          const content=button.nextElementSibling
          content.hidden=!content.hidden
          button.setAttribute('aria-expanded',String(!content.hidden))
          button.classList.toggle('on',!content.hidden)
        }
        button.click()
        box.onchange=()=>{
          expansions.count(box)
          selections.set(game.id,expansions.read(box))
          updateActions()
        }
        xp.append(group)
      }
      xp.scrollTop=0
    }
    updateActions()
  }
  const empty = document.createElement('p')
  empty.textContent = t.empty
  empty.hidden = true
  const entries = [...catalog.values()].sort((a, b) => a.name.localeCompare(b.name, lang))
    .map(game => {
      const item = document.createElement('button')
      item.type = 'button'
      const label = document.createElement('span')
      label.textContent = game.name
      const mark = document.createElement('b')
      mark.setAttribute('aria-hidden', 'true')
      item.append(thumbnail(game), label, mark)
      item.onclick = () => toggle(game.id)
      list.append(item)
      return { id: game.id, item, mark, name: fold(game.name) }
    })
  list.append(empty)

  function toggle(id) {
    if(dialog.hasAttribute('aria-busy'))return
    const index = draft.indexOf(id)
    if (index >= 0) draft.splice(index, 1)
    else draft.push(id)
    update()
    if(index<0)choices.scrollTop=choices.scrollHeight
  }

  function update() {
    updateActions()
    $('#box-picker-note').textContent=!poll&&editing&&!draft.length?t.clear:t.note
    $('.bp-total').textContent = t.selected+' · '+draft.length
    for (const { id, item, mark } of entries) {
      const rank = draft.indexOf(id)
      item.setAttribute('aria-pressed', String(rank >= 0))
      item.title = rank < 0 ? '' : t.remove+' '+catalog.get(id).name
      mark.textContent = rank < 0 ? '+' : String(rank + 1)
    }
    choices.replaceChildren()
    draft.forEach((id, index) => {
      const game = catalog.get(id)
      const button = document.createElement('button')
      button.type = 'button'
      button.title = t.remove + ' ' + game.name
      button.setAttribute('aria-label', button.title)
      const name = document.createElement('span')
      name.textContent = game.name
      button.append(index + 1, thumbnail(game), name, '×')
      button.onclick = () => {
        toggle(id)
        const next = choices.children[index] || choices.lastElementChild || search
        next.focus({ preventScroll: true })
      }
      choices.append(button)
    })
  }

  search.oninput = () => {
    const query = fold(search.value.trim())
    let matches = 0
    for (const entry of entries) {
      entry.item.hidden = !entry.name.includes(query)
      if (!entry.item.hidden) matches++
    }
    empty.hidden = matches > 0
    list.scrollTop = 0
  }
  dialog.addEventListener('keydown', event => event.stopPropagation())
  dialog.addEventListener('click', event => {
    event.stopPropagation()
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  })
  $('.bp-close').onclick = $('.bp-cancel').onclick = () => dialog.close()
  apply.onclick = async () => {
    if (apply.disabled) return
    apply.disabled=true
    dialog.setAttribute('aria-busy','true')
    try {
      const expByGame=Object.fromEntries(expansionGames().map(g=>[g.id,selected(g)]))
      if(await onApply([...draft],poll?poll.selection():expByGame)){dialog.close();return}
      if(!xp.hidden)toggleXp.click()
      $('#box-picker-note').textContent=t.error
    } finally {
      dialog.removeAttribute('aria-busy')
      updateActions()
    }
  }
  dialog.addEventListener('close', () => {
    dialog.remove()
    if (opener?.isConnected) opener.focus({ preventScroll: true })
  }, { once: true })
  update()
  if (matchMedia('(pointer: fine)').matches) search.autofocus = true
  document.body.append(dialog)
  dialog.showModal()
}
