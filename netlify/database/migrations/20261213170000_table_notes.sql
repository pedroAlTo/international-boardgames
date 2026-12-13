-- Texto breve y opcional junto a la valoración de la mesa (Mi resultado). Lo ve el resto de jugadores
-- solo cuando un Event Admin o Main Admin lo aprueba.
ALTER TABLE players ADD COLUMN rating_note text NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN note_status text NOT NULL DEFAULT '' CHECK (note_status IN ('', 'pending', 'approved', 'rejected'));
