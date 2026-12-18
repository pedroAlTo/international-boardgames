-- Las opciones pertenecen al título. Cada partida recuerda las reglas con las que se jugó.
ALTER TABLE games ADD COLUMN scoring text NOT NULL DEFAULT 'points'
  CHECK (scoring IN ('points','rank','coop','play')),
  ADD COLUMN low_score boolean NOT NULL DEFAULT false;
UPDATE games SET scoring=CASE
  WHEN kind='rpg' OR lower(name) IN ('multiple games!','murder we wrote') THEN 'play'
  WHEN lower(name) IN ('burgle bros.','pandemic: reign of cthulhu','cthulhu: death may die','arkham horror: the card game','sleeping gods') THEN 'coop'
  WHEN lower(name) IN ('crack list','happy little dinosaurs: hazards ahead','city of the great machine','the witcher: old world','werewolf','codenames: pictures','exploding kittens','betrayal at house on the hill','love letter','skull','unfathomable','vast: the mysterious manor') THEN 'rank'
  ELSE 'points' END,
  low_score=lower(name) IN ('scram','scram!'),
  teams=teams OR lower(name) IN ('scram','scram!','werewolf','codenames: pictures','city of the great machine','unfathomable','betrayal at house on the hill');

CREATE TABLE table_rounds (
  id text PRIMARY KEY,
  table_id text NOT NULL REFERENCES event_tables(id) ON DELETE CASCADE,
  game_id text NOT NULL,
  game_name text NOT NULL,
  n integer NOT NULL,
  scoring text NOT NULL CHECK(scoring IN ('points','rank','coop','play')),
  teams boolean NOT NULL DEFAULT false,
  low_score boolean NOT NULL DEFAULT false,
  outcome text NOT NULL DEFAULT '' CHECK(outcome IN ('','win','loss','draw','unfinished')),
  score numeric,
  version int NOT NULL DEFAULT 1,
  provisional boolean NOT NULL DEFAULT false,
  UNIQUE(table_id,game_id,n)
);
CREATE TABLE round_entries (
  round_id text NOT NULL REFERENCES table_rounds(id) ON DELETE CASCADE,
  player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  team integer,
  points numeric,
  pos integer,
  PRIMARY KEY(round_id,player_id)
);
CREATE INDEX round_entries_player ON round_entries(player_id);

-- Una solicitud protege a todos. No se guarda quién la hizo.
-- La clave vacía se reserva para la experiencia general de la mesa.
CREATE TABLE anonymous_ratings (
  table_id text NOT NULL REFERENCES event_tables(id) ON DELETE CASCADE,
  game_id text NOT NULL DEFAULT '',
  PRIMARY KEY(table_id,game_id)
);

-- Solo se conocía el resultado del primer título. No inventar resultados de los demás.
INSERT INTO table_rounds(id,table_id,game_id,game_name,n,scoring,provisional)
SELECT 'old'||md5(t.id),t.id,coalesce(t.game_id,''),coalesce(g.name,''),1,'points',true
FROM event_tables t LEFT JOIN games g ON g.id=t.game_id
WHERE EXISTS(SELECT 1 FROM players p WHERE p.table_id=t.id AND
  (p.points IS NOT NULL OR p.pos IS NOT NULL OR p.game_stars IS NOT NULL));
INSERT INTO round_entries(round_id,player_id,points,pos)
SELECT r.id,p.id,p.points,p.pos FROM players p JOIN table_rounds r ON r.table_id=p.table_id
WHERE p.points IS NOT NULL OR p.pos IS NOT NULL OR p.game_stars IS NOT NULL;

-- Una valoración por plaza y título, independiente del número de partidas.
ALTER TABLE reviews ADD COLUMN player_id text REFERENCES players(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX review_per_seat_game ON reviews(player_id,game_id) WHERE player_id IS NOT NULL;
UPDATE reviews r SET player_id=p.id FROM players p
WHERE p.user_id IS NOT NULL AND p.user_id=r.user_id AND p.event_id=r.event_id
  AND r.id=(SELECT r2.id FROM reviews r2 WHERE r2.user_id=p.user_id AND r2.event_id=p.event_id
    AND r2.game_id=r.game_id ORDER BY created_at DESC,id DESC LIMIT 1);
INSERT INTO reviews(id,event_id,game_id,author,stars,guest,user_id,player_id,created_at)
SELECT 'old'||md5(p.id),p.event_id,t.game_id,p.name,p.game_stars,p.guest,p.user_id,p.id,p.created_at
FROM players p JOIN event_tables t ON t.id=p.table_id
WHERE t.game_id IS NOT NULL AND p.game_stars IS NOT NULL AND
  NOT EXISTS(SELECT 1 FROM reviews r WHERE r.player_id=p.id AND r.game_id=t.game_id);
