// La última caja queda de pie. Las expansiones no ocupan plazas de juego.
// Solo se muestran las casillas seleccionadas para cada juego de esta mesa.
export function tableBoxes(games,expByGame){
  return games.flatMap(game=>{
    const ids=expByGame?.[game.id] || [];
    const selected=(game.exps||[]).filter(x=>x.owned && ids.includes(x.id));
    return [...selected.map(x=>({id:'exp:'+x.id,name:x.name,image:x.image})),game];
  });
}

// El estado del portal contiene una URL de Netlify Blobs o una portada y miniatura de BGG.
// WebGL requiere texturas del mismo origen o con CORS. El CDN transforma las de BGG.
export function coverUrls(game,width){
  const urls=new Set();
  for(const src of [game.cover,game.image]){
    if(!src)continue;
    if(/^https:\/\/cf\.geekdo-images\.com\//.test(src)){
      urls.add('/.netlify/images?url='+encodeURIComponent(src)+'&w='+width+'&q=86');
    }else urls.add(src);
  }
  return [...urls];
}
export async function coverImage(game){
  const img=new Image();
  img.crossOrigin='anonymous';
  for(const url of coverUrls(game,768)){
    img.src=url;
    try{await img.decode();return img}catch{}
  }
  throw new Error('No se pudo leer la portada');
}
