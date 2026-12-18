// El editor y la función de Netlify validan el mismo catálogo.
export const styles=['galera','gafas','corona','aventura','fiesta','cosmos','bruja','libre',
  'fedora','latigo','blaster','respirador','calavera','hockey','bufanda','solar',
  'navidad','nochevieja','primavera','besos','calabaza','pascua','flotador','buceo']
export const faces=['smile','laugh','wink','proud','serious','oh','moustache','stars']

// Los diseños guardados antes del selector conservan su expresión original.
const legacy=['moustache','smile','proud','wink','laugh','serious','wink','laugh']
export function restingFace(style,face){
  return faces.includes(face)?face:legacy[styles.indexOf(style)]||'smile'
}

export function cleanText(value,max=12){
  return Array.from(String(value||'').normalize('NFC').replace(/[\x00-\x1f]/g,'').trim()).slice(0,max).join('')
}

// Los perfiles anteriores podían mostrar iniciales calculadas a partir del apodo.
export function stickerText(look,nick){
  if(typeof look.text==='string')return cleanText(look.text)
  if(look.mode==='name')return cleanText(look.name)
  if(look.mode==='initials'){
    const initials=String(nick||'').trim().split(/[\s._-]+/u).filter(Boolean).map(w=>Array.from(w)[0]).join('').toUpperCase()
    return cleanText(look.initials||initials,3)
  }
  return ''
}
