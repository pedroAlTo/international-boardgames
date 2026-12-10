-- International BoardGames · esquema inicial + datos del Excel
-- No edites esta migración una vez desplegada: crea una nueva para cualquier cambio.

CREATE TABLE games (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  owner      text NOT NULL DEFAULT '',
  min_p      integer,
  max_p      integer,
  teams      boolean NOT NULL DEFAULT false,
  slots_raw  text NOT NULL DEFAULT '',
  cx         double precision,
  notes      text NOT NULL DEFAULT '',
  src        text NOT NULL DEFAULT 'manual',
  sort       integer NOT NULL DEFAULT 0,
  bgg_id     integer,
  image      text NOT NULL DEFAULT '',
  year       integer,
  created_at bigint NOT NULL,
  updated_at bigint NOT NULL
);

CREATE TABLE places (
  id      text PRIMARY KEY,
  name    text NOT NULL,
  address text NOT NULL DEFAULT '',
  city    text NOT NULL DEFAULT '',
  map     text NOT NULL DEFAULT '',
  sort    integer NOT NULL DEFAULT 0
);

CREATE TABLE events (
  id         text PRIMARY KEY,
  date       text NOT NULL CHECK (date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  organizer  text NOT NULL DEFAULT '',
  place_id   text,
  start_t    text NOT NULL DEFAULT '18:00',
  end_t      text NOT NULL DEFAULT '23:00',
  src        text NOT NULL DEFAULT 'new',
  theme      text NOT NULL DEFAULT '',
  notes      text NOT NULL DEFAULT '',
  created_at bigint NOT NULL,
  updated_at bigint NOT NULL
);

CREATE TABLE event_tables (
  id       text PRIMARY KEY,
  event_id text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  n        integer NOT NULL,
  game_id  text,
  owner    text NOT NULL DEFAULT '',
  min_p    integer NOT NULL DEFAULT 2,
  max_p    integer NOT NULL DEFAULT 4 CHECK (max_p BETWEEN 1 AND 12),
  cx       double precision,
  start_t  text NOT NULL DEFAULT '18:00',
  end_t    text NOT NULL DEFAULT '23:00',
  rules    text NOT NULL DEFAULT ''
);
CREATE INDEX event_tables_event_idx ON event_tables(event_id);

-- Un jugador por evento (name_key = nombre normalizado). token_hash permite que
-- quien se apuntó pueda salirse desde su dispositivo sin necesidad de cuenta.
CREATE TABLE players (
  id         text PRIMARY KEY,
  table_id   text NOT NULL REFERENCES event_tables(id) ON DELETE CASCADE,
  event_id   text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name       text NOT NULL,
  name_key   text NOT NULL,
  token_hash text,
  points     integer,
  rating     integer CHECK (rating BETWEEN 1 AND 5),
  guest      boolean NOT NULL DEFAULT true,
  created_at bigint NOT NULL,
  UNIQUE (event_id, name_key)
);
CREATE INDEX players_table_idx ON players(table_id);

CREATE TABLE requests (
  id         text PRIMARY KEY,
  event_id   text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  game_id    text NOT NULL,
  name       text NOT NULL,
  name_key   text NOT NULL,
  note       text NOT NULL DEFAULT '',
  status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  created_at bigint NOT NULL
);
CREATE INDEX requests_event_idx ON requests(event_id);

CREATE TABLE reviews (
  id         text PRIMARY KEY,
  event_id   text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  game_id    text NOT NULL,
  author     text NOT NULL DEFAULT 'Guest',
  stars      integer NOT NULL CHECK (stars BETWEEN 1 AND 5),
  body       text NOT NULL DEFAULT '',
  guest      boolean NOT NULL DEFAULT true,
  created_at bigint NOT NULL
);

CREATE TABLE settings (
  key   text PRIMARY KEY,
  value jsonb NOT NULL
);

-- Datos reales del Excel del grupo (EXCEL JUEGOS.xlsx)
INSERT INTO games (id,name,owner,min_p,max_p,teams,slots_raw,cx,notes,src,sort,created_at,updated_at) VALUES
  ('g1','City Of the Great Machine','Pedro',2,4,false,'2-4 players',3.6,'','excel',1,1715000000000,1715000000000),
  ('g2','Dune Uprising+expansión','Pedro',2,6,false,'2-6 Players',3.4,'','excel',2,1715000000000,1715000000000),
  ('g3','Hegemony','Pedro',2,4,false,'2-4 Players',4.19,'','excel',3,1715000000000,1715000000000),
  ('g4','Sidereal Confluence','Pedro',4,9,false,'4-9 Players',3.53,'','excel',4,1715000000000,1715000000000),
  ('g5','The Witcher','Pedro',2,6,false,'2-6 Players',2.9,'','excel',5,1715000000000,1715000000000),
  ('g6','Ticket To Ride','Pedro',2,5,false,'2-5 Players',1.8,'','excel',6,1715000000000,1715000000000),
  ('g7','Werewolf','Pedro',4,12,false,'4+ Players',1.4,'','excel',7,1715000000000,1715000000000),
  ('g8','CodeNames Pictures','Pedro',2,12,true,'2 Teams',2,'','excel',8,1715000000000,1715000000000),
  ('g9','Festo!','Pedro',2,5,false,'2-5 Players',2.2,'','excel',9,1715000000000,1715000000000),
  ('g10','Exploding Kittens','Pedro',2,6,false,'2-6 Players',1,'','excel',10,1715000000000,1715000000000),
  ('g11','Karnak','Adam',2,4,false,'2-4 Players',4,'','excel',11,1715000000000,1715000000000),
  ('g12','Dominion','Adam',2,5,false,'2-5 Players',3,'','excel',12,1715000000000,1715000000000),
  ('g13','Betrayal','Adam',2,5,false,'2-5 Players',2,'','excel',13,1715000000000,1715000000000),
  ('g14','Power Grid','Adam',2,5,false,'2-5 Players',2,'','excel',14,1715000000000,1715000000000),
  ('g15','Burgle Brothers','Adam',2,4,false,'2-4 Players',1,'','excel',15,1715000000000,1715000000000),
  ('g16','Love Letter','Sam',2,6,false,'2-6 Players',2,'','excel',16,1715000000000,1715000000000),
  ('g17','Sagrada','Sam/Adam',2,6,false,'2-6 Players',3,'','excel',17,1715000000000,1715000000000),
  ('g18','Pandemic Cthulu','Olena/Osan',2,4,false,'2-4 Players',3,'','excel',18,1715000000000,1715000000000),
  ('g19','Skull','',2,4,false,'2-4 Players',1,'','excel',19,1715000000000,1715000000000),
  ('g20','Murder We Wrote','Caitlin',2,5,false,'2-5 Players',1,'','excel',20,1715000000000,1715000000000),
  ('g21','Photosynthesis','Mr Fedora',2,4,false,'2-4 Players',3,'','excel',21,1715000000000,1715000000000),
  ('g22','Wyrmspan','Eugeniu',1,5,false,'1-5 Players',2.5,'','excel',22,1715000000000,1715000000000),
  ('g23','Tzolk''in','Adam',2,4,false,'2-4 players',3.7,'','excel',23,1715000000000,1715000000000),
  ('g24','Arnak+ expansions','',NULL,NULL,false,'',NULL,'','excel',24,1715000000000,1715000000000),
  ('g25','Devil may die','',NULL,NULL,false,'',NULL,'','excel',25,1715000000000,1715000000000),
  ('g26','Arkham horror tcgg','',NULL,NULL,false,'',NULL,'','excel',26,1715000000000,1715000000000),
  ('g27','Unvoncious mind','',NULL,NULL,false,'',NULL,'','excel',27,1715000000000,1715000000000),
  ('g28','Umphatomable','',NULL,NULL,false,'',NULL,'','excel',28,1715000000000,1715000000000),
  ('g29','Vast! Mysterious mansion','',NULL,NULL,false,'',NULL,'','excel',29,1715000000000,1715000000000);
INSERT INTO places (id,name,address,city,map,sort) VALUES
  ('p1','Kino Nowy Horizonty','Kazimierza Wielkiego 19a/21','50-077 Wrocław','https://maps.app.goo.gl/72Lw5z3Wbc1x2x5Q8',1),
  ('p2','Ar-Bar','Rynek 5','50-067 Wrocław','https://maps.app.goo.gl/c3wKJwcsoPpfvHAj9',2),
  ('p3','Awaria Pradu','Szczytnicka 28','50-382 Wrocław','https://maps.app.goo.gl/dgXRuGkSS54U9RVq9',3),
  ('p4','Cyber Machina','Szczytnicka 52','50-382 Wrocław','https://maps.app.goo.gl/d9LqHLYRABdYDgKW6',4);
INSERT INTO events (id,date,organizer,place_id,start_t,end_t,src,theme,notes,created_at,updated_at) VALUES
  ('ex3','2024-05-09','Pedro','p1','18:00','23:00','excel','','',1715000000000,1715000000000),
  ('ex2','2024-05-12','Eugeniu','p1','19:00','23:00','excel','','',1715000000000,1715000000000),
  ('ex1','2024-05-17','Adam','p1','18:00','23:00','excel','','',1715000000000,1715000000000);
INSERT INTO event_tables (id,event_id,n,game_id,owner,min_p,max_p,cx,start_t,end_t,rules) VALUES
  ('ex3t1','ex3',1,'g9','Pedro',2,5,2.22,'18:00','23:00',''),
  ('ex3t2','ex3',2,'g12','Adam',2,4,3,'18:00','23:00',''),
  ('ex3t3','ex3',3,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex3t4','ex3',4,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex3t5','ex3',5,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex3t6','ex3',6,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex2t1','ex2',1,'g22','Eugeniu',1,5,2.5,'19:00','22:00',''),
  ('ex2t2','ex2',2,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex2t3','ex2',3,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex2t4','ex2',4,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex2t5','ex2',5,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex2t6','ex2',6,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex1t1','ex1',1,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex1t2','ex1',2,'g23','Adam',2,4,3.67,'18:00','23:00',''),
  ('ex1t3','ex1',3,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex1t4','ex1',4,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex1t5','ex1',5,NULL,'',2,4,NULL,'18:00','23:00',''),
  ('ex1t6','ex1',6,NULL,'',2,4,NULL,'18:00','23:00','');
INSERT INTO players (id,table_id,event_id,name,name_key,token_hash,points,rating,guest,created_at) VALUES
  ('ex3p1','ex3t1','ex3','Pedro','pedro',NULL,82,3,true,1715000000001),
  ('ex3p2','ex3t1','ex3','Fedora','fedora',NULL,66,NULL,true,1715000000002),
  ('ex3p3','ex3t1','ex3','Expenser','expenser',NULL,89,NULL,true,1715000000003),
  ('ex3p4','ex3t1','ex3','Chris','chris',NULL,53,NULL,true,1715000000004),
  ('ex2p5','ex2t1','ex2','Pedro','pedro',NULL,81,3,true,1715000000005),
  ('ex2p6','ex2t1','ex2','Fedora','fedora',NULL,91,NULL,true,1715000000006),
  ('ex2p7','ex2t1','ex2','Haoman98','haoman98',NULL,79,3,true,1715000000007),
  ('ex2p8','ex2t1','ex2','Eugeniu','eugeniu',NULL,96,4,true,1715000000008);
