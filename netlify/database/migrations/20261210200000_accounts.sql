-- Cuentas de usuario (Netlify Identity) · apodos reservados, juegos propios y estadísticas privadas
-- El email y la contraseña los guarda Netlify Identity; aquí solo el id de Identity y el apodo.

CREATE TABLE users (
  id         text PRIMARY KEY,                 -- id de Netlify Identity
  nick       text NOT NULL,
  nick_key   text NOT NULL UNIQUE,             -- apodo normalizado (reservado)
  in_ranking boolean NOT NULL DEFAULT false,   -- por defecto, estadísticas privadas
  created_at bigint NOT NULL,
  updated_at bigint NOT NULL
);

ALTER TABLE players  ADD COLUMN user_id text REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE players  ADD COLUMN anon boolean NOT NULL DEFAULT false;
CREATE INDEX players_user_idx ON players(user_id);

ALTER TABLE games    ADD COLUMN owner_user_id text REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE reviews  ADD COLUMN user_id text REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE requests ADD COLUMN user_id text REFERENCES users(id) ON DELETE SET NULL;
