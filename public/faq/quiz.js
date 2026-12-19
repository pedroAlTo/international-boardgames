import {cards} from './preguntas.js'

const ui={
  es:{
    title:'El quiz del meeple',faq:'Preguntas frecuentes',all:'Ver todas las respuestas',back:'Volver al quiz',home:'Volver al portal',
    search:'Buscar una pregunta o respuesta',empty:'No hay coincidencias. Prueba con otra palabra.',
    start:'¡Elige una respuesta! Yo llevo la cuenta.',wait:'¿Cuál es tu apuesta?',hit:'¡Punto para ti!',miss:'¡Por los pelos!',pass:'Te lo cuento…',end:'¡Un aplauso para ti!',
    q:'Pregunta',score:'Aciertos',reveal:'Ver respuesta',next:'Siguiente',finish:'Ver resultado',
    yes:'¡Correcto!',no:'La respuesta era',answer:'Respuesta',again:'Jugar otra vez',
    done:'¡Partida terminada!',perfect:'¡Pleno de aciertos!',tip:'¿Te ha quedado alguna duda? Puedes consultar las respuestas cuando quieras.'
  },
  en:{
    title:'The meeple quiz',faq:'Frequently asked questions',all:'See all answers',back:'Back to the quiz',home:'Back to the portal',
    search:'Search questions and answers',empty:'No matches. Try another word.',
    start:'Pick an answer! I’ll keep score.',wait:'What’s your guess?',hit:'A point for you!',miss:'So close!',pass:'Here’s the scoop…',end:'Take a bow!',
    q:'Question',score:'Correct',reveal:'Show answer',next:'Next',finish:'See results',
    yes:'Correct!',no:'The answer was',answer:'Answer',again:'Play again',
    done:'Game over!',perfect:'A perfect score!',tip:'Still curious? You can look up any answer whenever you like.'
  },
  pl:{
    title:'Quiz z pionkiem',faq:'Najczęstsze pytania',all:'Wszystkie odpowiedzi',back:'Wróć do quizu',home:'Wróć do portalu',
    search:'Szukaj w pytaniach i odpowiedziach',empty:'Brak wyników. Spróbuj innego słowa.',
    start:'Wybierz odpowiedź! Ja liczę punkty.',wait:'Co obstawiasz?',hit:'Punkt dla Ciebie!',miss:'Było blisko!',pass:'Już wyjaśniam…',end:'Brawa dla Ciebie!',
    q:'Pytanie',score:'Trafienia',reveal:'Pokaż odpowiedź',next:'Dalej',finish:'Zobacz wynik',
    yes:'Brawo!',no:'Prawidłowa odpowiedź to',answer:'Odpowiedź',again:'Zagraj ponownie',
    done:'Koniec gry!',perfect:'Komplet punktów!',tip:'Masz jeszcze jakieś pytania? W każdej chwili możesz zajrzeć do odpowiedzi.'
  }
}
const $=s=>document.querySelector(s)
const card=$('#card'),query=$('#query'),catalogue=$('#list')
const total=cards.length,letter=i=>'ABC'[i]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const indexOpen=()=>location.hash==='#respuestas'
const prefs=()=>{
  try{return JSON.parse(localStorage.getItem('ibg_prefs_v3'))||{}}catch{return {}}
}
const preferred=prefs().lang||navigator.language.slice(0,2)
let lang=Object.hasOwn(ui,preferred)?preferred:'es'
let page=0,choice=null,points=0,react

function scoreExample(item){
  if(!item.before)return ''
  return '<div class="example"><span>'+item.before[lang]+'</span><b aria-hidden="true">→</b><strong>'+
    item[lang][1][item.correct]+'</strong></div>'
}

// Las respuestas y la puntuación del concurso solo viven en esta pestaña.
function showCard(focus=false){
  const c=ui[lang],done=page===total,answered=choice!==null
  const correct=cards[page]?.correct,hit=choice===correct
  const [question,options,answer]=cards[page]?.[lang]||[]
  $('#points').textContent=points
  $('#scoreLabel').textContent=c.score
  $('#bubble').textContent=done?c.end:!answered?(page?c.wait:c.start):hit?c.hit:choice<0?c.pass:c.miss
  const marks=cards.map((_,i)=>'<i class="'+(i<page||i===page&&answered?'filled':i===page?'here':'')+'"></i>').join('')
  const heading='<div class="counter"><b>'+c.q+' '+Math.min(page+1,total)+' / '+total+'</b><span aria-hidden="true">'+marks+'</span></div>'
  const action=(id,label)=>'<button class="primary" id="'+id+'">'+label+' <span aria-hidden="true">→</span></button>'
  card.classList.toggle('done',done)
  if(done){
    card.innerHTML='<div class="medal" aria-hidden="true">★</div><h2 id="question" tabindex="-1">'+(points===total?c.perfect:c.done)+'</h2>'+
      '<strong class="result">'+points+' / '+total+'</strong><p>'+c.tip+'</p><div class="actions">'+
      '<a href="#respuestas">'+c.all+'</a>'+action('again',c.again)+'</div>'
  }else{
    const body=answered?
      '<div class="explain" role="status"><div class="solution '+(hit?'correct':choice<0?'pass':'miss')+'">'+
        '<b>'+(hit?c.yes:choice<0?c.answer:c.no)+'</b>'+(scoreExample(cards[page])||'<span>'+letter(correct)+' · '+options[correct]+'</span>')+'</div>'+
        '<p>'+answer+'</p></div><div class="actions">'+action('next',page+1===total?c.finish:c.next)+'</div>':
      '<div class="options">'+options.map((opt,i)=>'<button data-answer="'+i+'"><b>'+letter(i)+'</b><span>'+opt+'</span></button>').join('')+
      '</div><div class="actions"><button id="reveal" data-answer="-1">'+c.reveal+'</button></div>'
    card.innerHTML=heading+'<h2 id="question" tabindex="-1">'+question+'</h2>'+body
  }
  if(focus){
    $('#question').focus({preventScroll:true})
    const rect=card.getBoundingClientRect()
    if(rect.top<0||rect.bottom>innerHeight)card.scrollIntoView({block:'start'})
  }
}
function animate(mode){
  if(!reduced.matches&&react)react(mode)
}
card.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  if(btn.dataset.answer!=null&&choice===null&&page<total){
    choice=Number(btn.dataset.answer)
    if(choice===cards[page].correct){
      points++
      animate('win')
    }else animate(choice<0?'hi':'miss')
  }else if(btn.id==='next'&&choice!==null){
    page++
    choice=null
    if(page===total)animate('win')
  }else if(btn.id==='again'){
    page=points=0
    choice=null
    animate('hi')
  }else return
  showCard(true)
})

const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ł/g,'l')
function filter(){
  const words=normalize(query.value).trim().split(/\s+/)
  let matches=0
  for(const item of catalogue.children){
    const text=normalize(item.textContent)
    item.hidden=!words.every(w=>text.includes(w))
    if(!item.hidden)matches++
  }
  $('#empty').hidden=matches>0
}
function showIndex(){
  const c=ui[lang]
  query.placeholder=c.search
  query.setAttribute('aria-label',c.search)
  $('#empty').textContent=c.empty
  const open=Array.from(catalogue.children,d=>d.open)
  catalogue.innerHTML=cards.map((item,i)=>{
    const [q,,answer]=item[lang]
    return '<details'+(open[i]?' open':'')+'><summary><b aria-hidden="true">'+(i+1)+'</b>'+q+'</summary>'+scoreExample(item)+'<p>'+answer+'</p></details>'
  }).join('')
  filter()
}
function render(){
  const index=indexOpen(),c=ui[lang]
  document.documentElement.lang=lang
  document.title=c.title+' · FAQ · International BoardGames'
  $('.home').setAttribute('aria-label',c.home)
  for(const btn of document.querySelectorAll('[data-lang]'))btn.setAttribute('aria-pressed',btn.dataset.lang===lang)
  $('h1').textContent=index?c.faq:c.title
  $('#kicker').textContent=index?c.title:'FAQ · '+c.faq
  $('#switch span').textContent=index?c.back:c.all
  $('#switch').href=index?'#quiz':'#respuestas'
  $('#play').hidden=index
  $('#answers').hidden=!index
  if(index)showIndex()
  else showCard()
}
$('.langs').addEventListener('click',e=>{
  const btn=e.target.closest('[data-lang]')
  if(!btn)return
  lang=btn.dataset.lang
  try{localStorage.setItem('ibg_prefs_v3',JSON.stringify({...prefs(),lang}))}catch{}
  query.value=''
  render()
})
query.addEventListener('input',filter)
addEventListener('hashchange',()=>{
  render()
  scrollTo(0,0)
  $('h1').focus({preventScroll:true})
  if(!indexOpen())loadHost()
})
async function loadHost(){
  if(react||reduced.matches)return
  try{
    const {presenter}=await import('./presentador.js')
    react=presenter($('canvas'))
    animate('hi')
  }catch{/* La ilustración del presentador permanece visible sin WebGL. */}
}
render()
if(!indexOpen())loadHost()
