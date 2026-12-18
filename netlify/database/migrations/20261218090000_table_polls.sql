CREATE TABLE table_polls (
  id text PRIMARY KEY,
  table_id text NOT NULL REFERENCES event_tables(id) ON DELETE CASCADE,
  options jsonb NOT NULL CHECK (jsonb_array_length(options) >= 2),
  created_at bigint NOT NULL,
  closed_at bigint,
  result jsonb
);
CREATE UNIQUE INDEX one_open_poll ON table_polls(table_id) WHERE closed_at IS NULL;
CREATE INDEX table_polls_latest ON table_polls(table_id,created_at DESC);

-- Una papeleta por plaza. Al abandonar la mesa se retira el voto en curso.
CREATE TABLE table_votes (
  poll_id text NOT NULL REFERENCES table_polls(id) ON DELETE CASCADE,
  player_id text NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_id text NOT NULL,
  PRIMARY KEY(poll_id,player_id)
);
CREATE INDEX table_votes_player ON table_votes(player_id);
