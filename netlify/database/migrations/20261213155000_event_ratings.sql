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
