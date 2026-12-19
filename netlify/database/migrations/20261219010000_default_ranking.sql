-- Antes, el ranking desactivado también ocultaba la autoría de votos pasados.
-- Publicar la clasificación no debe identificar esos votos ni sus comentarios.
ALTER TABLE players ADD COLUMN private_feedback boolean NOT NULL DEFAULT false;
ALTER TABLE reviews ADD COLUMN private_feedback boolean NOT NULL DEFAULT false;

UPDATE players p SET private_feedback = true
FROM users u, events e
WHERE p.user_id = u.id AND NOT u.in_ranking AND p.event_id = e.id
  AND e.date < to_char(now() AT TIME ZONE 'Europe/Warsaw', 'YYYY-MM-DD')
  AND (p.rating IS NOT NULL OR p.rating_note <> '');

UPDATE reviews r SET private_feedback = true
FROM players p, users u, events e
WHERE r.player_id = p.id AND p.user_id = u.id AND NOT u.in_ranking AND r.event_id = e.id
  AND e.date < to_char(now() AT TIME ZONE 'Europe/Warsaw', 'YYYY-MM-DD');

-- Se ejecuta una sola vez. Las bajas posteriores se conservan.
ALTER TABLE users ALTER COLUMN in_ranking SET DEFAULT true;
UPDATE users SET in_ranking = true WHERE NOT in_ranking;
