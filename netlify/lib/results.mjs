import { canEditGames, gameIdsOf } from './table-access.mjs';

// Una puntuación idéntica comparte puesto salvo desempate manual.
export function classify(round) {
  const {entries, teams, scoring, lowScore, outcome}=round;
  const groups=new Map();
  for(const entry of entries){
    const key=teams?entry.team:entry.playerId;
    if(!groups.has(key))groups.set(key,entry);
  }
  const competitive=outcome!=='unfinished' && ['points','rank'].includes(scoring);
  const manual=new Set([...groups.values()].map(e=>e.pos).filter(Boolean));
  const scores=[...groups.values()].filter(e=>e.pos==null).sort((a,b)=>lowScore?a.points-b.points:b.points-a.points);
  const automatic=new Map();
  // Un único resultado provisional aún no decide la partida. Los desempates
  // manuales reservan el puesto sin renumerar dos veces a los demás jugadores.
  if(competitive&&scoring==='points'&&(!round.provisional||groups.size>1)&&scores.every(e=>e.points!=null)){
    let place=1;
    for(const entry of scores){
      while(manual.has(place))place++;
      if(!automatic.has(entry.points))automatic.set(entry.points,place);
      place++;
    }
  }
  for(const e of entries){
    e.place=competitive?(e.pos??automatic.get(e.points)??null):null;
  }
  return round;
}

export function suggestion(mechanics){
  const has=name=>mechanics.includes(name);
  if(has('Semi-Cooperative Game')||has('Traitor Game'))return null;
  if(has('Cooperative Game')&&!has('Team-Based Game'))return {scoring:'coop'};
  if(has('Team-Based Game')&&!has('Cooperative Game'))return {teams:true};
  return null;
}

export function resultService({q,tx,E,uid,okId,sha,str,eventEnded}){
  function invalid(){throw new E('invalid')}
  function num(v,min=-999999,max=999999,integer=false){
    if(v==null||v==='')return null;
    if(typeof v!=='number' && (typeof v!=='string'||! /^-?\d+(?:\.\d+)?$/.test(v)))invalid();
    const n=Number(v);
    if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))invalid();
    return n;
  }
  const rating=v=>num(v,1,5,true);
  async function list(){
    const rows=await q(`SELECT r.*,coalesce(jsonb_agg(jsonb_build_object(
        'playerId',p.player_id,'team',p.team,'points',p.points,'pos',p.pos)
        ORDER BY p.player_id) FILTER(WHERE p.player_id IS NOT NULL),'[]'::jsonb) AS entries
      FROM table_rounds r LEFT JOIN round_entries p ON p.round_id=r.id
      GROUP BY r.id ORDER BY r.table_id,r.recorded_at,r.n,r.id`);
    const tables=new Map();
    for(const r of rows){
      if(!tables.has(r.table_id))tables.set(r.table_id,[]);
      tables.get(r.table_id).push(classify({
        id:r.id,gameId:r.game_id,name:r.game_name,n:r.n,scoring:r.scoring,teams:r.teams,
        lowScore:r.low_score,outcome:r.outcome,score:num(r.score),version:r.version,
        provisional:r.provisional,entries:r.entries
      }));
    }
    return tables;
  }
  async function lock(x,eventId,privacyOnly=false){
    if(!okId(eventId))invalid();
    const [e]=await x("SELECT date,end_t FROM events WHERE id=$1 AND status='approved' FOR UPDATE",[eventId]);
    if(!e)throw new E('notfound',404);
    if(!privacyOnly&&!eventEnded(e.date,e.end_t))throw new E('notyet',409);
  }
  async function getTable(x,b){
    const [table]=await x("SELECT * FROM event_tables WHERE id=$1 AND event_id=$2 FOR UPDATE",[b.tableId,b.eventId]);
    if(!table)throw new E('notfound',404);
    return table;
  }
  async function make(x,t,gameId,provisional){
    if(!gameIdsOf(t).includes(gameId))invalid();
    const [g]=await x("SELECT * FROM games WHERE id=$1 AND status='approved'",[gameId]);
    if(!g)invalid();
    const teams=g.teams&&['points','rank'].includes(g.scoring);
    const [r]=await x(`INSERT INTO table_rounds(id,table_id,game_id,game_name,n,scoring,teams,low_score,provisional)
      SELECT $1,$2,$3,$4,coalesce(max(n),0)+1,$5,$6,$7,$8 FROM table_rounds WHERE table_id=$2 AND game_id=$3 RETURNING *`,
      [uid(),t.id,g.id,g.name,g.scoring,teams,g.low_score,provisional]);
    return r;
  }
  async function saveRound(b,user,prof,staff){
    return tx(async x=>{
      await lock(x,b.eventId);
      const t=await getTable(x,b);
      if(!canEditGames(t,user,prof,staff))throw new E('forbidden',403);
      let r;
      if(b.id){
        [r]=await x("SELECT * FROM table_rounds WHERE id=$1 AND table_id=$2 AND game_id=$3 FOR UPDATE",[b.id,t.id,b.gameId]);
        if(!r||r.version!==b.version)throw new E('stale',409);
      }else{
        if(b.remove)invalid();
        const [last]=await x("SELECT max(n) AS n FROM table_rounds WHERE table_id=$1 AND game_id=$2",[t.id,b.gameId]);
        if((last.n||0)!==(b.previous||0))throw new E('stale',409);
        r=await make(x,t,b.gameId,false);
      }
      if(b.remove){
        await x("DELETE FROM table_rounds WHERE id=$1",[r.id]);
      }else{
        const seats=new Set((await x("SELECT id FROM players WHERE table_id=$1 FOR UPDATE",[t.id])).map(p=>p.id));
        if(!Array.isArray(b.entries)||!b.entries.length||b.entries.length>seats.size)invalid();
        const teams=new Map(), people=new Set();
        const outcome=b.outcome||'';
        if(!['','unfinished',...(r.scoring==='coop'?['win','loss','draw']:[])].includes(outcome))invalid();
        const entries=b.entries.map(e=>{
          if(!e||!seats.has(e.playerId)||people.has(e.playerId))invalid();
          people.add(e.playerId);
          const team=r.teams?num(e.team,1,seats.size,true):null;
          const points=r.scoring==='points'?num(e.points):null;
          const pos=['points','rank'].includes(r.scoring)?num(e.pos,1,seats.size,true):null;
          if(r.teams){
            const key=JSON.stringify([points,pos]);
            if(!team||(teams.has(team)&&teams.get(team)!==key))invalid();
            teams.set(team,key);
          }
          return {player:e.playerId,team,points,pos};
        });
        if(r.teams&&teams.size<2)invalid();
        if(entries.some(e=>e.pos>(r.teams?teams.size:people.size)))invalid();
        await x(`UPDATE table_rounds SET recorded_at=CASE WHEN provisional THEN now() ELSE recorded_at END,
          provisional=false,version=version+1,outcome=$2,score=$3 WHERE id=$1`,
          [r.id,outcome,r.scoring==='coop'?num(b.score):null]);
        await x("DELETE FROM round_entries WHERE round_id=$1",[r.id]);
        await x(`INSERT INTO round_entries(round_id,player_id,team,points,pos)
          SELECT $1,player,team,points,pos FROM jsonb_to_recordset($2::jsonb) AS i(player text,team int,points numeric,pos int)`,[r.id,JSON.stringify(entries)]);
      }
      await x("UPDATE events SET updated_at=$2 WHERE id=$1",[b.eventId,Date.now()]);
      return {ok:true,id:r.id};
    });
  }

  async function review(x,p,gid,stars,text){
    const [existing]=await x(`SELECT id,body FROM reviews WHERE event_id=$1 AND game_id=$2
      AND (player_id=$3 OR (player_id IS NULL AND user_id=$4)) ORDER BY player_id NULLS LAST,created_at DESC LIMIT 1`,
      [p.event_id,gid,p.id,p.user_id]);
    if(!stars){
      if(existing)await x("DELETE FROM reviews WHERE id=$1",[existing.id]);
    }else if(existing){
      await x("UPDATE reviews SET stars=$2,player_id=$3,body=$4 WHERE id=$1",[existing.id,stars,p.id,text??existing.body]);
    }else{
      await x(`INSERT INTO reviews(id,event_id,game_id,player_id,author,stars,body,guest,user_id,created_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,[uid(),p.event_id,gid,p.id,p.name,stars,text||'',!p.user_id,p.user_id,Date.now()]);
    }
  }
  async function personal(b,user,legacy=false){
    return tx(async x=>{
      if(legacy){
        const [s]=await x("SELECT table_id,event_id FROM players WHERE id=$1 AND user_id=$2",[b.playerId,user.id]);
        if(!s)throw new E('notfound',404);
        b={...b,eventId:s.event_id,tableId:s.table_id};
      }
      await lock(x,b.eventId,b.privacy!==undefined);
      const t=await getTable(x,b);
      const [p]=await x("SELECT * FROM players WHERE id=$1 AND table_id=$2 AND event_id=$3 FOR UPDATE",[b.playerId,t.id,b.eventId]);
      if(!p||!(p.user_id?p.user_id===user?.id:p.token_hash&&p.token_hash===sha(b.token||'')))throw new E('forbidden',403);
      const protect=gameId=>x("INSERT INTO anonymous_ratings(table_id,game_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[t.id,gameId]);
      if(b.privacy!==undefined){
        if(!Array.isArray(b.privacy)||!b.privacy.length)invalid();
        const scopes=new Set(['',...gameIdsOf(t)]);
        for(const row of await x("SELECT DISTINCT game_id FROM table_rounds WHERE table_id=$1",[t.id]))scopes.add(row.game_id);
        for(const gameId of new Set(b.privacy)){
          if(!scopes.has(gameId))invalid();
          await protect(gameId);
        }
        return {ok:true};
      }
      if(b.read===true)return {stars:p.rating,note:p.rating_note,noteStatus:p.note_status,
        games:await x('SELECT game_id AS "gameId",stars,body FROM reviews WHERE player_id=$1',[p.id])};
      if(b.anonymous===true)await protect('');
      if(b.stars!==undefined)await x("UPDATE players SET rating=$2 WHERE id=$1",[p.id,rating(b.stars)]);
      if(b.note!==undefined){
        const note=str(b.note,200);
        if(note!==p.rating_note)await x("UPDATE players SET rating_note=$2,note_status=$3 WHERE id=$1",[p.id,note,note?'pending':'']);
      }
      if(legacy)b.games=t.game_id?[{gameId:t.game_id,stars:b.gameStars,results:[{points:b.points,pos:b.pos}]}]:[];
      const seen=new Set();
      if(b.games!==undefined&&!Array.isArray(b.games))invalid();
      for(const game of b.games||[]){
        const gid=game?.gameId;
        if(!okId(gid)||seen.has(gid))invalid();
        seen.add(gid);
        const rounds=await x("SELECT * FROM table_rounds WHERE table_id=$1 AND game_id=$2 ORDER BY n FOR UPDATE",[t.id,gid]);
        if(!rounds.length)rounds.push(await make(x,t,gid,true));
        const active=await x("SELECT round_id FROM round_entries WHERE player_id=$1 AND round_id=ANY($2::text[])",[p.id,rounds.map(r=>r.id)]);
        if(!active.length){
          if(!rounds[0].provisional)throw new E('forbidden',403);
          await x("INSERT INTO round_entries(round_id,player_id) VALUES($1,$2)",[rounds[0].id,p.id]);
          await x("UPDATE table_rounds SET version=version+1 WHERE id=$1",[rounds[0].id]);
          active.push({round_id:rounds[0].id});
        }
        if(game.anonymous===true)await protect(gid);
        if(game.stars!==undefined)await review(x,p,gid,rating(game.stars),game.text===undefined?undefined:str(game.text,500));
        if(game.results!==undefined&&!Array.isArray(game.results))invalid();
        for(const entry of game.results||[]){
          const first=legacy||(!entry?.id&&rounds[0].provisional);
          const r=first?rounds[0]:rounds.find(r=>r.id===entry?.id);
          if(!entry||!r||(!first&&r.version!==entry.version))throw new E('stale',409);
          if(!active.some(a=>a.round_id===r.id))throw new E('forbidden',403);
          if(r.teams||!['rank','points'].includes(r.scoring)){if(legacy)continue;invalid()}
          const [count]=await x("SELECT count(*)::int AS n FROM players WHERE table_id=$1",[t.id]);
          await x("UPDATE round_entries SET points=$3,pos=$4 WHERE round_id=$1 AND player_id=$2",
            [r.id,p.id,r.scoring==='points'?num(entry.points):null,num(entry.pos,1,count.n,true)]);
          await x("UPDATE table_rounds SET version=version+1 WHERE id=$1",[r.id]);
        }
      }
      await x("UPDATE events SET updated_at=$2 WHERE id=$1",[b.eventId,Date.now()]);
      return {ok:true};
    });
  }
  return {list,saveRound,personal};
}
