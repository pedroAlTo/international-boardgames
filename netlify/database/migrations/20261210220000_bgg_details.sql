-- Datos de BoardGameGeek por juego: portada grande, descripción, duración, valoración y la encuesta
-- de jugadores recomendados (Best / Recommended / Not recommended por número de jugadores).
ALTER TABLE games ADD COLUMN cover        text NOT NULL DEFAULT '';
ALTER TABLE games ADD COLUMN description  text NOT NULL DEFAULT '';
ALTER TABLE games ADD COLUMN play_min     integer;
ALTER TABLE games ADD COLUMN play_max     integer;
ALTER TABLE games ADD COLUMN rating       double precision;
ALTER TABLE games ADD COLUMN rating_votes integer;
ALTER TABLE games ADD COLUMN poll         jsonb;
ALTER TABLE games ADD COLUMN bgg_name     text NOT NULL DEFAULT '';
ALTER TABLE games ADD COLUMN bgg_at       bigint;
