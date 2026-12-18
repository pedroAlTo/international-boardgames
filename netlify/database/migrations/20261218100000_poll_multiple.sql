-- Las votaciones existentes conservan la selección única.
ALTER TABLE table_polls
  ADD COLUMN multiple boolean NOT NULL DEFAULT false,
  ADD COLUMN voter_count integer;

-- Hasta ahora cada participante podía marcar exactamente un juego.
UPDATE table_polls p
SET voter_count = (SELECT COALESCE(sum(value::integer), 0) FROM jsonb_each_text(p.result))
WHERE p.closed_at IS NOT NULL;

-- Cada plaza puede marcar un mismo juego una sola vez por votación.
ALTER TABLE table_votes
  DROP CONSTRAINT table_votes_pkey,
  ADD PRIMARY KEY (poll_id, player_id, game_id);
