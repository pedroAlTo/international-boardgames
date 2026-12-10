-- Host del evento: usuario registrado que organiza. Sus juegos forman el listado de "disponibles".
ALTER TABLE events ADD COLUMN host_user_id text REFERENCES users(id) ON DELETE SET NULL;
UPDATE events SET host_user_id = u.id FROM users u WHERE u.nick_key = lower(trim(events.organizer));
