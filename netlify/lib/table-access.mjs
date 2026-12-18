// Los permisos proceden de la sesión comprobada por Netlify y la fila de la mesa.
// Ni el nombre visible, ni el dueño del juego, ni los datos del formulario dan acceso.
export function canEditGames(table,user,profile,staff){
  if(!user?.id || profile?.id!==user.id || profile.status==='banned' || profile.must_change_pw)return false;
  return !!staff || (profile.status!=='blocked' && table.owner_user_id===user.id);
}

export function gameIdsOf(table){
  return [table.game_id,...(table.extra_game_ids||[])].filter(Boolean);
}
