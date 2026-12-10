-- Título opcional para cada noche y contraseña opcional: sin ella solo se ve el título.
ALTER TABLE events ADD COLUMN title text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN pass_hash text;
