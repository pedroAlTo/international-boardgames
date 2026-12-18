-- El primer juego sigue en game_id para los resultados y expansiones existentes.
ALTER TABLE event_tables
  ADD COLUMN extra_game_ids text[] NOT NULL DEFAULT '{}',
  ADD COLUMN owner_user_id text REFERENCES users(id) ON DELETE SET NULL;

-- Vincular solo los apodos ya registrados. La autorización posterior usa el ID de Identity.
UPDATE event_tables t SET owner_user_id = u.id
FROM users u
WHERE btrim(t.owner) <> '' AND lower(btrim(t.owner)) = lower(btrim(u.nick));
CREATE INDEX event_tables_owner_idx ON event_tables(owner_user_id);

ALTER TABLE users ADD COLUMN meeple jsonb;
ALTER TABLE places
  ADD COLUMN picture text NOT NULL DEFAULT '',
  ADD COLUMN picture_kind text NOT NULL DEFAULT 'photo' CHECK (picture_kind IN ('photo','logo'));
