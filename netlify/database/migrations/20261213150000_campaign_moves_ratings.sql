-- Cambios puntuales de una sesión de campaña: otra fecha, otro horario o una nota solo para ese día.
-- «day» es la fecha que le tocaba según la frecuencia; la sesión conserva su número.
CREATE TABLE campaign_moves (
  campaign_id text NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  day         text NOT NULL CHECK (day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  new_day     text NOT NULL CHECK (new_day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  start_t     text NOT NULL DEFAULT '18:00',
  end_t       text NOT NULL DEFAULT '22:00',
  note        text NOT NULL DEFAULT '',
  PRIMARY KEY (campaign_id, day)
);

-- Valoraciones voluntarias y anónimas de una sesión ya jugada. El user_id solo sirve para que cada
-- jugador vote una vez y pueda cambiar o retirar su voto; nunca se muestra quién valoró qué.
CREATE TABLE campaign_ratings (
  campaign_id text NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  day         text NOT NULL CHECK (day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars       int  NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment     text NOT NULL DEFAULT '',
  created_at  bigint NOT NULL,
  PRIMARY KEY (campaign_id, day, user_id)
);

-- Valoración voluntaria y anónima de una noche de juegos ya pasada, por quien jugó (con cuenta o como
-- invitado con su token). Una por plaza; nunca se muestra quién la puso.
CREATE TABLE event_ratings (
  event_id   text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  player_id  text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  stars      int  NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment    text NOT NULL DEFAULT '',
  created_at bigint NOT NULL,
  PRIMARY KEY (event_id, player_id)
);
