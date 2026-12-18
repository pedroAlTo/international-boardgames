// El editor y la función de Netlify validan el mismo catálogo.
export const styles=['galera','gafas','corona','aventura','fiesta','cosmos','bruja','libre',
  'fedora','latigo','blaster','respirador','calavera','hockey','bufanda','solar']
export const faces=['smile','laugh','wink','proud','serious','oh','moustache','stars']

// Los diseños guardados antes del selector conservan su expresión original.
const legacy=['moustache','smile','proud','wink','laugh','serious','wink','laugh']
export function restingFace(style,face){
  return faces.includes(face)?face:legacy[styles.indexOf(style)]||'smile'
}
