function createWelcome({lang,lsGet,lsSet,t}){
  const copy={
    en:{
      title:'Pull up a chair!',
      jokes:['I keep score. Even when I lose.','Do cookies count as points?'],
      actions:['Register or log in','Enter as guest'],
      recommended:'Recommended',
      perks:['Track your games, vote and dress up your meeple.','Pick a nickname and grab a seat. Guests can vote too!'],
      invite:'Want to keep score? Register to track your games, see your stats and vote. Just here to play? Guests can join and vote too!',
      back:'Back to joining as a guest',register:'Sign up'
    },
    es:{
      title:'¡Hay sitio en la mesa!',
      jokes:['Yo llevo la cuenta. Hasta cuando pierdo.','¿Las galletas dan puntos?'],
      actions:['Regístrate o inicia sesión','Entrar como invitado'],
      recommended:'Recomendado',
      perks:['Guarda tus partidas, vota y viste a tu meeple.','Elige un apodo y toma asiento. ¡También puedes votar!'],
      invite:'¿Quieres llevar la cuenta? Regístrate para ver tus partidas, consultar tus estadísticas y votar. Si vienes de invitado, ¡también puedes jugar y votar!',
      back:'Volver a la mesa como invitado',register:'Regístrate'
    },
    pl:{
      title:'Siadaj do stołu!',
      jokes:['Liczę punkty. Nawet jak przegrywam.','Czy za ciastka też są punkty?'],
      actions:['Załóż konto lub zaloguj się','Wejdź jako gość'],
      recommended:'Polecamy',
      perks:['Zapisuj partie, głosuj i przebieraj swój pionek.','Wybierz pseudonim i zajmij miejsce. Goście też głosują!'],
      invite:'Chcesz śledzić wyniki? Załóż konto, by mieć dostęp do historii gier, statystyk i głosowania. Jako gość też możesz grać i głosować!',
      back:'Wróć do stołu jako gość',register:'Załóż konto'
    }
  }
  const key='ibg_welcome_v1',dialog=document.querySelector('#welcome'),fab=document.querySelector('#registerFab')
  const text=()=>copy[lang()]
  let seen=lsGet(key,false),release
  function remember(){
    if(!seen)lsSet(key,true)
    seen=true
  }
  function close(){
    if(!dialog.open)return
    dialog.close()
    release?.()
    release=null
  }
  function update(ready,member){
    fab.hidden=!ready||member
    fab.querySelector('span').textContent=text().register
    if(member){remember();close()}
    if(dialog.open)translate()
  }
  function translate(){
    const c=text()
    dialog.querySelector('h2').textContent=c.title
    dialog.querySelector('#wc-recommended').textContent=c.recommended
    dialog.querySelector('.wc-close').setAttribute('aria-label',t('close'))
    dialog.querySelectorAll('[data-l]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.l===lang()))
    dialog.querySelectorAll('.wc-choice').forEach((btn,i)=>{
      btn.querySelector('.wc-joke').textContent=c.jokes[i]
      btn.querySelector('#wc-account,#wc-guest').textContent=c.actions[i]
      btn.querySelector('small').textContent=c.perks[i]
    })
  }
  function show(){
    if(seen||dialog.open||!dialog.showModal)return
    const choices=Array.from(dialog.querySelectorAll('.wc-choice'))
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
    dialog.addEventListener('click',e=>{
      if(e.target.closest('.wc-choice,.wc-close'))close()
    })
    translate()
    dialog.showModal()
    remember()
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    import('./anfitriones.js').then(({hosts})=>{
      if(dialog.open)release=hosts(dialog.querySelector('canvas'),choices)
    }).catch(()=>{/* El fondo conserva la misma escena si no hay WebGL. */})
  }
  function joinTip(){
    return '<aside class="join-invite"><img src="/mesa/anfitrion.png" alt=""><div>'+text().invite+
      ' <button type="button" data-act="auth" data-mode="register">'+t('signInUp')+'</button></div></aside>'
  }
  return {show,close,update,joinTip,back:()=>text().back}
}
