-- Cada usuario puede anotar su propio resultado en noches pasadas:
-- posición explícita (si falta, se deduce de los puntos) y valoración del juego (la de la partida sigue en rating).
ALTER TABLE players ADD COLUMN pos integer CHECK (pos BETWEEN 1 AND 99);
ALTER TABLE players ADD COLUMN game_stars integer CHECK (game_stars BETWEEN 1 AND 5);
