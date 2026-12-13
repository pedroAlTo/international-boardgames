-- Lost Ruins of Arnak: Twisted Paths (Czech Games Edition, 2025), disponible.
INSERT INTO game_expansions (id, game_id, name, year, bgg_id, image, description, desc_i18n, owned, sort, created_at)
SELECT 'x-tp', 'g24', 'Twisted Paths', 2025, 439816,
  'https://cf.geekdo-images.com/LnwY556xbt_3qHIISdG46Q__original/img/b0DOafq2klre5cY0GcBNWfEs1gQ=/0x0/filters:format(jpeg)/pic9094312.jpg',
  'Un mapa nuevo de doble cara, más grande que el del juego base, con dos pistas de investigación: de día, el Templo del Búho con losetas que forman huecos de ídolo extra y una linterna como tercer marcador; de noche, el Templo de la Araña con tablillas oscuras para invocar altares y colocar artefactos en la pista. Trae además guardianes, yacimientos, asistentes y contenido para el modo en solitario.',
  '{"en":"A new double-sided map, larger than the base game''s, with two research tracks: by day, the Owl Temple with tiles that form extra idol slots and a lantern as a third research token; by night, the Spider Temple with dark tablets to invoke altars and place artifacts on the track. Also adds guardians, sites, assistants and solo content.","pl":"Nowa dwustronna plansza, większa niż w grze podstawowej, z dwoma torami badań: za dnia Świątynia Sowy z kafelkami tworzącymi dodatkowe miejsca na idole i latarnią jako trzecim znacznikiem; nocą Świątynia Pająka z mrocznymi tabliczkami do przyzywania ołtarzy i kładzenia artefaktów na torze. Do tego strażnicy, stanowiska, asystenci i materiały do gry solo."}'::jsonb,
  true, 3, 1797163000000
WHERE EXISTS (SELECT 1 FROM games WHERE id = 'g24')
ON CONFLICT (id) DO NOTHING;
