-- City of the Great Machine: The Escalation (CrowD Games, 2023), disponible.
INSERT INTO game_expansions (id, game_id, name, year, bgg_id, image, description, desc_i18n, owned, sort, created_at)
SELECT 'x-esc', 'g1', 'The Escalation', 2023, 366258,
  'https://cf.geekdo-images.com/92U97MQlAesIiFY8nwb5iw__original/img/uscb6lovMAop7sqXj7m8RoFIUl8=/0x0/filters:format(png)/pic6989096.png',
  'Cuatro módulos combinables entre sí y con el juego base: héroes nuevos con habilidades propias, sirvientes de la Máquina con implantes y un sirviente nuevo entrenado en secreto, focos de resistencia y un zepelín de vigilancia en miniatura que sobrevuela la ciudad. Incluye también el escenario Aeterna para jugar en solitario o en cooperativo.',
  '{"en":"Four modules that combine with each other and with the base game: new heroes with their own abilities, Machine servants with implants plus a new secretly trained servant, pockets of resistance and a Surveillance Zeppelin miniature cruising over the city. Also includes the Aeterna scenario for solo or co-op play.","pl":"Cztery moduły łączone ze sobą i z grą podstawową: nowi bohaterowie z własnymi zdolnościami, słudzy Maszyny z implantami oraz nowy, potajemnie wyszkolony sługa, ogniska oporu i figurka sterowca obserwacyjnego krążącego nad miastem. Zawiera też scenariusz Aeterna do gry solo lub kooperacyjnej."}'::jsonb,
  true, 1, 1797166000000
WHERE EXISTS (SELECT 1 FROM games WHERE id = 'g1')
ON CONFLICT (id) DO NOTHING;
