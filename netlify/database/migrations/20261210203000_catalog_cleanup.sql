-- Limpieza del catálogo inicial (petición de Pedro, 10-12-2026)
-- · Los juegos de otros dueños se quedan en el catálogo, sin propietario.
-- · Betrayal (cedido por Adam), Karnak + expansiones (comprado de segunda mano) y los que no tenían dueño,
--   salvo Skull, pasan a Pedro.
-- · Corrección de nombres.

-- Sin propietario
UPDATE games SET owner = '', owner_user_id = NULL
 WHERE id IN ('g12','g14','g15','g16','g17','g18','g20','g21','g22','g23');

-- De Pedro
UPDATE games SET owner = 'Pedro' WHERE id IN ('g11','g13','g24','g25','g26','g27','g28','g29');

-- Nombres corregidos
UPDATE games SET name = 'City of the Great Machine'            WHERE id = 'g1';
UPDATE games SET name = 'Dune: Imperium – Uprising + expansión' WHERE id = 'g2';
UPDATE games SET name = 'Ticket to Ride'                       WHERE id = 'g6';
UPDATE games SET name = 'Codenames: Pictures'                  WHERE id = 'g8';
UPDATE games SET name = 'Karnak + expansiones'                 WHERE id = 'g11';
UPDATE games SET name = 'Betrayal at House on the Hill'        WHERE id = 'g13';
UPDATE games SET name = 'Burgle Bros.'                         WHERE id = 'g15';
UPDATE games SET name = 'Pandemic: Reign of Cthulhu'           WHERE id = 'g18';
UPDATE games SET name = 'Tzolk''in: The Mayan Calendar'        WHERE id = 'g23';
UPDATE games SET name = 'Lost Ruins of Arnak + expansiones'    WHERE id = 'g24';
UPDATE games SET name = 'Arkham Horror: The Card Game'         WHERE id = 'g26';
UPDATE games SET name = 'Unconscious Mind'                     WHERE id = 'g27';
UPDATE games SET name = 'Unfathomable'                         WHERE id = 'g28';
UPDATE games SET name = 'Vast: The Mysterious Manor'           WHERE id = 'g29';

-- Si Pedro ya tiene cuenta con ese apodo, sus juegos quedan vinculados a ella.
UPDATE games SET owner_user_id = u.id FROM users u
 WHERE games.owner = 'Pedro' AND u.nick_key = 'pedro';
