// Selection is a draft until Apply. Only the caller decides how to present it.
const copy = {
  es: {
    title: 'Cajas sobre la mesa', label: 'Vista previa',
    note: 'Elige de una a tres cajas. Tu reserva y el aforo no cambian.',
    search: 'Buscar un juego', empty: 'No hay juegos con ese nombre.',
    remove: 'Quitar', apply: 'Aplicar', cancel: 'Cancelar', selected: 'Cajas elegidas',
    hint: 'Quita una caja para elegir otra.'
  },
  en: {
    title: 'Boxes on the table', label: 'Preview',
    note: 'Choose one to three boxes. Your booking and table capacity stay the same.',
    search: 'Search for a game', empty: 'No matching games.',
    remove: 'Remove', apply: 'Apply', cancel: 'Cancel', selected: 'Selected boxes',
    hint: 'Remove a box to choose another.'
  },
  pl: {
    title: 'Pudełka na stole', label: 'Podgląd',
    note: 'Wybierz od jednego do trzech pudełek. Rezerwacja i liczba miejsc pozostaną bez zmian.',
    search: 'Szukaj gry', empty: 'Nie znaleziono pasujących gier.',
    remove: 'Usuń', apply: 'Zastosuj', cancel: 'Anuluj', selected: 'Wybrane pudełka',
    hint: 'Usuń pudełko, aby wybrać inne.'
  }
}

function fold(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l')
}

function thumbnail(game) {
  const image = new Image()
  image.alt = ''
  image.loading = 'lazy'
  image.decoding = 'async'
  if (game.cover || game.image) image.src = game.cover || game.image
  return image
}

export function chooseGames(games, ids, lang, onApply, opener, create=false) {
  if (document.querySelector('.box-picker[open]')) return
  const t = {...(copy[lang] || copy.es)}
  const append=create==='append',limit=append?1:3;
  if(append)Object.assign(t,{
    es:{title:'Añadir juego',label:'Misma mesa',note:'La caja anterior se tumbará sobre la pila. Se conservan las plazas y las reservas.',apply:'Añadir juego'},
    en:{title:'Add game',label:'Same table',note:'The previous box will lie flat on the stack. Seats and reservations stay the same.',apply:'Add game'},
    pl:{title:'Dodaj grę',label:'Ten sam stół',note:'Poprzednie pudełko trafi na stos. Liczba miejsc i rezerwacje pozostają bez zmian.',apply:'Dodaj grę'}
  }[lang]);
  else if(create)Object.assign(t,{
    es:{title:'Montar mesa',label:'Mesa libre',note:'Elige hasta tres juegos. El primero determina el número de plazas. Podrás apuntarte después.',apply:'Montar mesa'},
    en:{title:'Set up table',label:'Free table',note:'Choose up to three games. The first sets the seat count. You can join afterwards.',apply:'Set up table'},
    pl:{title:'Przygotuj stół',label:'Wolny stół',note:'Wybierz do trzech gier. Pierwsza określa liczbę miejsc. Potem możesz dołączyć.',apply:'Przygotuj stół'}
  }[lang]);
  const catalog = new Map(games.map(game => [game.id, game]))
  const draft = [...new Set(ids)].filter(id => catalog.has(id)).slice(0, 3)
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
    <div class="bp-footer">
      <div class="bp-choices" role="group" aria-label="${t.selected}"></div>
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
    const index = draft.indexOf(id)
    if (index >= 0) draft.splice(index, 1)
    else if (append) draft.splice(0,draft.length,id)
    else if (draft.length < limit) draft.push(id)
    update()
  }

  function update() {
    apply.disabled = draft.length === 0
    $('.bp-total').textContent = draft.length + ' / ' + limit
    for (const { id, item, mark } of entries) {
      const rank = draft.indexOf(id)
      item.setAttribute('aria-pressed', String(rank >= 0))
      item.disabled = !append && rank < 0 && draft.length === limit
      item.title = item.disabled ? t.hint : ''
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
  apply.onclick = () => {
    if (!draft.length) return
    dialog.close()
    onApply([...draft])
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
