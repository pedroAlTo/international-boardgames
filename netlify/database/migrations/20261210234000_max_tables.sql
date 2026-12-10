-- Máximo de mesas por evento (las que tiene el local). Los eventos existentes toman el número de mesas que ya tenían.
ALTER TABLE events ADD COLUMN max_tables integer;
UPDATE events SET max_tables = GREATEST(1, (SELECT count(*) FROM event_tables t WHERE t.event_id = events.id));
