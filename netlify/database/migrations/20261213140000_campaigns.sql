-- Campañas de rol (TTRPG): sesiones que se repiten cada N semanas con un grupo fijo.
-- Solo las ven sus jugadores, su máster, el admin y, si reclutan con plazas libres, cualquiera.
CREATE TABLE campaigns (
  id          text PRIMARY KEY,
  game_id     text REFERENCES games(id) ON DELETE SET NULL,
  title       text NOT NULL,
  gm_user_id  text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pitch       text NOT NULL DEFAULT '',
  safety      text NOT NULL DEFAULT '',                -- líneas y velos / avisos de contenido
  level       text NOT NULL DEFAULT 'any' CHECK (level IN ('new', 'any', 'exp')),
  lang        text NOT NULL DEFAULT '',
  seats       int  NOT NULL DEFAULT 4 CHECK (seats BETWEEN 1 AND 12),
  recruiting  boolean NOT NULL DEFAULT true,
  every_weeks int  NOT NULL DEFAULT 1 CHECK (every_weeks BETWEEN 1 AND 8),
  start_date  text NOT NULL CHECK (start_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  start_t     text NOT NULL DEFAULT '18:00',
  end_t       text NOT NULL DEFAULT '22:00',
  sessions    int  CHECK (sessions IS NULL OR sessions BETWEEN 1 AND 200),  -- NULL = sin final fijado
  place_id    text REFERENCES places(id) ON DELETE SET NULL,
  location    text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  created_at  bigint NOT NULL,
  updated_at  bigint NOT NULL
);
CREATE INDEX campaigns_gm ON campaigns (gm_user_id);

CREATE TABLE campaign_players (
  campaign_id text NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at   bigint NOT NULL,
  PRIMARY KEY (campaign_id, user_id)
);
CREATE INDEX campaign_players_user ON campaign_players (user_id);

-- Sesiones canceladas (no cuentan para el total de sesiones).
CREATE TABLE campaign_skips (
  campaign_id text NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  day         text NOT NULL CHECK (day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  PRIMARY KEY (campaign_id, day)
);
