-- "Todos los juegos de Pedro son de Pedro Almagro Torrecillas" (petición de Pedro, 10-12-2026)
-- Se unifica el nombre en juegos, eventos que organiza, mesas y resultados pasados, para que al
-- registrarse con ese apodo todo quede vinculado a su cuenta.
UPDATE games        SET owner = 'Pedro Almagro Torrecillas' WHERE lower(trim(owner)) = 'pedro';
UPDATE events       SET organizer = 'Pedro Almagro Torrecillas' WHERE lower(trim(organizer)) = 'pedro';
UPDATE event_tables SET owner = 'Pedro Almagro Torrecillas' WHERE lower(trim(owner)) = 'pedro';
UPDATE event_tables SET rules = 'Pedro Almagro Torrecillas' WHERE lower(trim(rules)) = 'pedro';
UPDATE players      SET name = 'Pedro Almagro Torrecillas', name_key = 'pedro almagro torrecillas'
 WHERE name_key = 'pedro' AND user_id IS NULL AND NOT anon;
UPDATE requests     SET name = 'Pedro Almagro Torrecillas', name_key = 'pedro almagro torrecillas' WHERE name_key = 'pedro' AND user_id IS NULL;
UPDATE reviews      SET author = 'Pedro Almagro Torrecillas' WHERE lower(trim(author)) = 'pedro' AND user_id IS NULL;
