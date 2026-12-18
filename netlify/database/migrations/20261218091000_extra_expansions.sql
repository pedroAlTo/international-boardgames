-- El juego principal sigue usando exp_ids. Cada juego adicional tiene su propia
-- lista de expansiones para no confundir una lista vacía con una sin configurar.
ALTER TABLE event_tables ADD COLUMN extra_exp_ids jsonb NOT NULL DEFAULT '{}'::jsonb;
