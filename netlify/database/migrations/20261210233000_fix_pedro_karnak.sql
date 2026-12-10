-- 1) El apodo de Pedro se guardó recortado a 20 caracteres ("Pedro Almagro Torrec") cuando ese era el límite.
--    Se completa y se unifica en todas partes, vinculando sus juegos y eventos a su cuenta.
UPDATE users SET nick = 'Pedro Almagro Torrecillas', nick_key = 'pedro almagro torrecillas'
 WHERE nick_key = 'pedro almagro torrec'
   AND NOT EXISTS (SELECT 1 FROM users u2 WHERE u2.nick_key = 'pedro almagro torrecillas');
UPDATE games        SET owner = 'Pedro Almagro Torrecillas' WHERE lower(trim(owner)) = 'pedro almagro torrec';
UPDATE events       SET organizer = 'Pedro Almagro Torrecillas' WHERE lower(trim(organizer)) = 'pedro almagro torrec';
UPDATE event_tables SET owner = 'Pedro Almagro Torrecillas' WHERE lower(trim(owner)) = 'pedro almagro torrec';
UPDATE event_tables SET rules = 'Pedro Almagro Torrecillas' WHERE lower(trim(rules)) = 'pedro almagro torrec';
UPDATE players  SET name = 'Pedro Almagro Torrecillas', name_key = 'pedro almagro torrecillas'
 WHERE name_key = 'pedro almagro torrec'
   AND NOT EXISTS (SELECT 1 FROM players p2 WHERE p2.event_id = players.event_id AND p2.name_key = 'pedro almagro torrecillas');
UPDATE requests SET name = 'Pedro Almagro Torrecillas', name_key = 'pedro almagro torrecillas' WHERE name_key = 'pedro almagro torrec';
UPDATE reviews  SET author = 'Pedro Almagro Torrecillas' WHERE lower(trim(author)) = 'pedro almagro torrec';
UPDATE games SET owner_user_id = u.id FROM users u
 WHERE u.nick_key = 'pedro almagro torrecillas' AND lower(trim(games.owner)) = 'pedro almagro torrecillas';
UPDATE events SET host_user_id = u.id FROM users u
 WHERE u.nick_key = 'pedro almagro torrecillas' AND lower(trim(events.organizer)) = 'pedro almagro torrecillas';
UPDATE players SET user_id = u.id, guest = false FROM users u
 WHERE u.nick_key = 'pedro almagro torrecillas' AND players.name_key = 'pedro almagro torrecillas' AND players.user_id IS NULL AND NOT players.anon;

-- 2) "Karnak + expansiones" era en realidad Arnak, que ya está en el catálogo (g24): se elimina el duplicado
--    si ninguna mesa ni petición lo usa.
DELETE FROM games WHERE id = 'g11'
   AND NOT EXISTS (SELECT 1 FROM event_tables WHERE game_id = 'g11')
   AND NOT EXISTS (SELECT 1 FROM requests WHERE game_id = 'g11');
