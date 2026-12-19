-- El número de partida se reinicia por juego. Para ordenar títulos distintos
-- necesitamos el instante en que se registró la partida, no el de su edición.
ALTER TABLE table_rounds ADD COLUMN recorded_at timestamptz NOT NULL DEFAULT now();
