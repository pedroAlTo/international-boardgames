-- Los juegos que añaden usuarios o invitados quedan pendientes hasta que el admin los aprueba.
ALTER TABLE games ADD COLUMN status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved'));
