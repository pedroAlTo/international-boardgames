-- Expansiones de juegos (sub-juegos), tipo de juego (caja o libro de rol) y nuevos juegos de Pedro.
-- Portadas e identificadores de BoardGameGeek (13/12/2026); textos de «qué incluye» propios.

-- Tipo: 'board' (caja) o 'rpg' (libro de rol).
ALTER TABLE games ADD COLUMN kind text NOT NULL DEFAULT 'board' CHECK (kind IN ('board', 'rpg'));

CREATE TABLE game_expansions (
  id          text PRIMARY KEY,
  game_id     text NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  name        text NOT NULL,
  year        integer,
  bgg_id      integer,
  image       text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  desc_i18n   jsonb NOT NULL DEFAULT '{}'::jsonb,
  owned       boolean NOT NULL DEFAULT true,
  sort        integer NOT NULL DEFAULT 0,
  created_at  bigint NOT NULL
);
CREATE INDEX game_expansions_game_idx ON game_expansions(game_id);

-- Expansiones elegidas para cada mesa y para cada petición (NULL = sin indicar).
ALTER TABLE event_tables ADD COLUMN exp_ids jsonb;
ALTER TABLE requests ADD COLUMN exp_ids jsonb;

-- Las expansiones ya no van en el nombre del juego.
UPDATE games SET name = regexp_replace(name, '\s*\+\s*(expansi(o|ó)n(es)?|expansions?)\s*$', '', 'i')
WHERE id IN ('g2', 'g24') AND name ~* '\+\s*(expansi(o|ó)n(es)?|expansions?)\s*$';

-- ── Expansiones ──
INSERT INTO game_expansions (id, game_id, name, year, bgg_id, image, description, desc_i18n, owned, sort, created_at)
SELECT v.id, v.game_id, v.name, v.year, v.bgg_id, v.image, v.description, v.desc_i18n::jsonb, v.owned, v.sort, 1797160000000
FROM (VALUES
  -- Dune: Imperium – Uprising (también admite las expansiones del Dune: Imperium original)
  ('x-roi', 'g2', 'Rise of Ix', 2022, 342031,
   'https://cf.geekdo-images.com/M6FiBz2SrUMgJyW8RAW1Tw__original/img/VR0tqI8UI4o6p1v4m4WX2JZWtvs=/0x0/filters:format(jpeg)/pic6982671.jpg',
   'Seis líderes nuevos de tres Casas, el tablero de Ix con losetas de tecnología, la superposición de la CHOAM, acorazados (dreadnoughts), agentes infiltrados y el modo de partida Épica.',
   '{"en":"Six new leaders from three Houses, the Ix board with Tech tiles, the CHOAM overlay, dreadnoughts, infiltrating agents and the Epic game mode.","pl":"Sześciu nowych przywódców z trzech Rodów, plansza Ix z kafelkami technologii, nakładka CHOAM, pancerniki (dreadnoughty), infiltrujący agenci i tryb rozgrywki Epickiej."}',
   true, 1),
  ('x-imm', 'g2', 'Immortality', 2022, 367466,
   'https://cf.geekdo-images.com/wp-Xtg49QE1gEdaik08q9A__original/img/e-TGyTMoEbDJ83ZweLaJ6u3bKBM=/0x0/filters:format(png)/pic6972857.png',
   'Tablero de los Bene Tleilax con su pista de investigación, cartas tleilaxu, injertos para jugar dos cartas a la vez en un turno de agente y unas treinta cartas de Imperio nuevas.',
   '{"en":"The Bene Tleilax board with its research track, Tleilaxu cards, grafting to play two cards together on an Agent turn, and about thirty new Imperium cards.","pl":"Plansza Bene Tleilax z torem badań, karty Tleilaxu, szczepienie pozwalające zagrać dwie karty naraz w turze agenta i około trzydziestu nowych kart Imperium."}',
   true, 2),
  ('x-blood', 'g2', 'Bloodlines', 2025, 426129,
   'https://cf.geekdo-images.com/6g0FIZJK1zujPSrKuToCZw__original/img/P8jioOvt9CVRO6BoNRjk1pLv05Y=/0x0/filters:format(jpeg)/pic8350442.jpg',
   'Nueve líderes, comandantes sardaukar con miniaturas y habilidades, la embajada de Ix con nuevas tecnologías, contratos y el sietch de Tuek. Sirve tanto para Uprising como para el Dune: Imperium original.',
   '{"en":"Nine leaders, Sardaukar commanders with miniatures and skills, the Ixian Embassy with new tech, contracts and Tuek''s Sietch. Works with both Uprising and the original Dune: Imperium.","pl":"Dziewięciu przywódców, dowódcy sardaukarów z figurkami i umiejętnościami, ambasada Ix z nowymi technologiami, kontrakty i sicz Tueka. Pasuje zarówno do Uprising, jak i do oryginalnego Dune: Imperium."}',
   true, 3),
  -- Lost Ruins of Arnak
  ('x-el', 'g24', 'Expedition Leaders', 2021, 341254,
   'https://cf.geekdo-images.com/U4aoXbKATU7YbA8bAT73FQ__original/img/TKJnD49aci6Soc214_MTUe1iNmg=/0x0/filters:format(png)/pic6253876.png',
   'Seis líderes de expedición con habilidades, tableros y mazos iniciales propios, pistas de investigación alternativas y cartas nuevas de objetos y artefactos.',
   '{"en":"Six expedition leaders with their own abilities, boards and starting decks, alternative research tracks and new item and artifact cards.","pl":"Sześciu przywódców wyprawy z własnymi zdolnościami, planszami i taliami startowymi, alternatywne tory badań oraz nowe karty przedmiotów i artefaktów."}',
   true, 1),
  ('x-me', 'g24', 'The Missing Expedition', 2023, 382350,
   'https://cf.geekdo-images.com/TABbfOUUMAuD6R7WEK8PZg__original/img/tVpMJ721tH_l24mgrNcNSEPhVfY=/0x0/filters:format(jpeg)/pic7412877.jpg',
   'Dos líderes nuevos (Mecánica y Periodista), dos pistas de investigación, objetos, artefactos, asistentes y guardianes, y una campaña de seis capítulos en solitario o cooperativa a dos.',
   '{"en":"Two new leaders (Mechanic and Journalist), two research tracks, items, artifacts, assistants and guardians, plus a six-chapter campaign for solo or two-player co-op.","pl":"Dwóch nowych przywódców (Mechanik i Dziennikarka), dwa tory badań, przedmioty, artefakty, asystenci i strażnicy oraz sześciorozdziałowa kampania solo lub kooperacyjna dla dwojga."}',
   true, 2),
  -- The Witcher: Old World (solo Legendary Hunt disponible)
  ('x-lh', 'g5', 'Legendary Hunt', 2023, 340526,
   'https://cf.geekdo-images.com/nB5MuAWffDcmRW6ZLfa8GA__original/img/HHs_bJwjxFzolP3uGN0vxjDpL3w=/0x0/filters:format(jpeg)/pic7588302.jpg',
   'Un modo de juego nuevo: un monstruo legendario recorre el Continente arrasando ciudades y solo gana quien lo mate. Trae siete monstruos con miniaturas grandes y sus cartas de combate.',
   '{"en":"A new game mode: a legendary monster roams the Continent destroying cities and only killing it wins the game. Includes seven monsters with large miniatures and their fight cards.","pl":"Nowy tryb gry: legendarny potwór przemierza Kontynent, niszcząc miasta, a wygrywa tylko ten, kto go zabije. Siedem potworów z dużymi figurkami i ich kartami walki."}',
   true, 1),
  ('x-sk', 'g5', 'Skellige', 2023, 340529,
   'https://cf.geekdo-images.com/kcZXnf2lWiQvjXUGzi2MJw__original/img/lrh6z_UGSLFa1WNP4nlH0MMQV30=/0x0/filters:format(jpeg)/pic7588306.jpg',
   'Extensión del tablero con las islas de Skellige, viajes en barco y su propio mazo de exploración y eventos, en el que puede despertar Dagon.',
   '{"en":"A board extension with the Skellige islands, ship travel and its own exploration and event deck, where Dagon may awaken.","pl":"Rozszerzenie planszy o wyspy Skellige, podróże statkiem i własną talię eksploracji i wydarzeń, w której może przebudzić się Dagon."}',
   false, 2),
  ('x-mg', 'g5', 'Mages', 2023, 340523,
   'https://cf.geekdo-images.com/VTRGF9eD7z0IWfrzoA53_Q__original/img/7P0RkOEUhWst1-C6CnWIRyEWc_g=/0x0/filters:format(jpeg)/pic7588305.jpg',
   'Cinco magos jugables con miniatura, tablero y mazo propios, que entrenan y luchan a su manera junto a los brujos.',
   '{"en":"Five playable mages with their own miniature, board and deck, who train and fight in their own style alongside the witchers.","pl":"Pięciu grywalnych magów z własną figurką, planszą i talią, którzy trenują i walczą po swojemu obok wiedźminów."}',
   false, 3),
  ('x-mt', 'g5', 'Monster Trail', 2023, 341023,
   'https://cf.geekdo-images.com/VtQ2yoqv344UIOEE4t-gew__original/img/6l6zWKnLhleza0edbcf9xZUtgk0=/0x0/filters:format(png)/pic8100634.png',
   'Un brujo de la Escuela de la Mantícora, cartas de acción avanzadas y cartas grandes para cada monstruo, con modos de juego centrados en rastrear bestias.',
   '{"en":"A School of the Manticore witcher, advanced action cards and large cards for every monster, with game modes built around tracking beasts.","pl":"Wiedźmin ze Szkoły Mantykory, zaawansowane karty akcji i duże karty dla każdego potwora oraz tryby gry skupione na tropieniu bestii."}',
   false, 4),
  ('x-wh', 'g5', 'Wild Hunt', 2023, 340983,
   'https://cf.geekdo-images.com/rFOApXPKrmmxEyJL-8SmWw__original/img/oyEl5D4HQwc04hfwAaEVUSvxdSo=/0x0/filters:format(png)/pic8100630.png',
   'Modo cooperativo y en solitario con movimiento simultáneo: jinetes de la Cacería Salvaje y sus perros persiguen a los jugadores hasta el duelo final contra Eredin.',
   '{"en":"A co-op and solo mode with simultaneous movement: Wild Hunt riders and their hounds chase the players until a final duel against Eredin.","pl":"Tryb kooperacyjny i solo z jednoczesnym ruchem: jeźdźcy Dzikiego Gonu i ich ogary ścigają graczy aż do finałowego pojedynku z Eredinem."}',
   false, 5),
  -- Unconscious Mind
  ('x-nm', 'g27', 'Nightmares', 2024, 379330,
   'https://cf.geekdo-images.com/InbhWpR2poX7RFs2izOpTg__original/img/fkJect1WImjA70P2rj_kcU2iVZ4=/0x0/filters:format(png)/pic8014729.png',
   'El lado oscuro de la mente: sueños de pesadilla, clientes inquietantes, un lugar embrujado, el tratado de los muertos y la locura. Para compensar, una mascota de apoyo emocional y el gramófono.',
   '{"en":"The dark side of the mind: nightmare dreams, uncanny clients, a haunted location, the treatise of the dead and madness. To balance it, an emotional-support pet and the gramophone.","pl":"Mroczna strona umysłu: koszmarne sny, niepokojący klienci, nawiedzone miejsce, traktat umarłych i szaleństwo. Na pociechę zwierzę wsparcia emocjonalnego i gramofon."}',
   true, 1),
  ('x-fa', 'g27', 'Free Association', 2024, 424443,
   'https://cf.geekdo-images.com/5TnLMfpxFR3JR7Z1gmWZsA__original/img/p1dHyn0u8zz4DZ36hFPxD-teVw4=/0x0/filters:format(png)/pic8296029.png',
   'Caja de módulos opcionales que se añaden al juego base para variar la preparación y las estrategias de cada partida.',
   '{"en":"A box of optional modules that plug into the base game to vary each game''s setup and strategies.","pl":"Pudełko opcjonalnych modułów dodawanych do gry podstawowej, które urozmaicają przygotowanie i strategie każdej partii."}',
   true, 2)
) AS v(id, game_id, name, year, bgg_id, image, description, desc_i18n, owned, sort)
WHERE EXISTS (SELECT 1 FROM games g WHERE g.id = v.game_id)
ON CONFLICT (id) DO NOTHING;

-- ── Juegos nuevos de Pedro ──
INSERT INTO games (id, name, owner, owner_user_id, min_p, max_p, teams, slots_raw, cx, notes, src, sort, bgg_id, image, cover, year,
                   description, desc_i18n, play_min, play_max, rating, rating_votes, bgg_name, bgg_at, lang, kind, status, created_at, updated_at)
SELECT v.id, v.name, 'Pedro Almagro Torrecillas', (SELECT owner_user_id FROM games WHERE id = 'g1'), v.min_p, v.max_p, false,
       v.min_p || '-' || v.max_p || ' Players', v.cx, '', 'manual', (SELECT coalesce(max(sort), 0) FROM games) + v.ord, v.bgg_id, v.image, v.image, v.year,
       v.description, v.desc_i18n::jsonb, v.play_min, v.play_max, v.rating, v.votes, v.bgg_name, v.bgg_at, 'en', v.kind, 'approved', 1797160000000, 1797160000000
FROM (VALUES
  ('g30', 'Sleeping Gods', 1, 4, 3.27, 255984,
   'https://cf.geekdo-images.com/Zdt8l4oTBpFICsMyNof7Jg__original/img/-okZ810RkA8fKKhIeZyX4cnqmbE=/0x0/filters:format(png)/pic5975244.png',
   2021, 60, 120, 8.1, 16531, 'Sleeping Gods', NULL::bigint, 'board', 1,
   'Año 1929: la capitana Sofi Odessa y la tripulación del vapor Manticore aparecen en un mundo extraño. En esta campaña cooperativa con libro de historias navegáis por un atlas que se abre página a página, tomáis decisiones narrativas, combatís con cartas y buscáis los tótems de los dioses dormidos para volver a casa. Cada sesión dura lo que queráis y el progreso queda apuntado en el diario de viaje.',
   '{"en":"1929: Captain Sofi Odessa and the crew of the steamship Manticore find themselves in a strange world. In this co-operative storybook campaign you sail across an atlas that opens page by page, make narrative choices, fight with cards and seek the totems of the sleeping gods to get back home. Each session lasts as long as you like and progress is kept in the journey log.","pl":"Rok 1929: kapitan Sofi Odessa i załoga parowca Manticore trafiają do dziwnego świata. W tej kooperacyjnej kampanii z księgą opowieści żeglujecie po atlasie odkrywanym strona po stronie, podejmujecie decyzje fabularne, walczycie kartami i szukacie totemów śpiących bogów, by wrócić do domu. Każda sesja trwa tyle, ile chcecie, a postępy zapisuje się w dzienniku podróży."}'),
  ('g31', 'Dune: Adventures in the Imperium', 3, 6, NULL::double precision, NULL::integer, '',
   2021, 180, 240, NULL::double precision, NULL::integer, '', -1797160000000, 'rpg', 2,
   'El juego de rol oficial de Dune, de Modiphius, con su sistema 2d20 adaptado al universo de Herbert. Los jugadores forman parte de una Casa noble o la sirven, y se mueven entre intrigas, duelos, espionaje y política feudal. El libro básico reúne reglas, creación de personajes y de Casas, el trasfondo del Imperio y una aventura introductoria en Arrakis.',
   '{"en":"The official Dune roleplaying game from Modiphius, with its 2d20 system adapted to Herbert''s universe. Players belong to, or serve, a noble House and navigate intrigue, duels, espionage and feudal politics. The core book brings rules, character and House creation, the background of the Imperium and an introductory adventure on Arrakis.","pl":"Oficjalna gra fabularna Diuny od Modiphius z systemem 2d20 dostosowanym do uniwersum Herberta. Gracze należą do szlacheckiego Rodu lub mu służą i lawirują wśród intryg, pojedynków, szpiegostwa i feudalnej polityki. Podręcznik podstawowy zawiera zasady, tworzenie postaci i Rodów, tło Imperium oraz przygodę wprowadzającą na Arrakis."}'),
  ('g32', 'Daggerheart', 3, 6, NULL::double precision, NULL::integer, '',
   2025, 180, 240, NULL::double precision, NULL::integer, '', -1797160000000, 'rpg', 3,
   'Juego de rol de fantasía de Darrington Press (Critical Role) pensado para la narrativa y las campañas largas. Se tira con los Dados de Dualidad, uno de Esperanza y otro de Miedo, y los personajes se construyen con cartas de ascendencia, comunidad, subclase y dominio. La caja básica trae el libro de reglas y casi trescientas cartas ilustradas; está pensado para un director de juego y de dos a cinco jugadores.',
   '{"en":"A fantasy roleplaying game from Darrington Press (Critical Role) built for storytelling and long campaigns. You roll the Duality Dice, one for Hope and one for Fear, and build characters from ancestry, community, subclass and domain cards. The core set holds the rulebook and almost three hundred illustrated cards; it is designed for a game master and two to five players.","pl":"Fantastyczna gra fabularna od Darrington Press (Critical Role), stworzona z myślą o narracji i długich kampaniach. Rzuca się Kośćmi Dwoistości, jedną Nadziei i jedną Strachu, a postacie buduje się z kart pochodzenia, społeczności, podklasy i domeny. Zestaw podstawowy zawiera podręcznik i prawie trzysta ilustrowanych kart; przeznaczony jest dla mistrza gry i od dwóch do pięciu graczy."}'),
  ('g33', 'Veilfarers', 3, 6, NULL::double precision, NULL::integer, '',
   2026, 180, 240, NULL::double precision, NULL::integer, '', -1797160000000, 'rpg', 4,
   'Juego de rol de space opera creado por Pedro sobre el SRD de Daggerheart: la narrativa de Esperanza y Miedo con naves, tecnología, especies alienígenas y un combate que se vuelve más letal a niveles altos. La línea son cinco libros gratuitos: Player''s Corebook, Keeper''s Companion, Rust and Steel, The Alien Species y la aventura Hearts in the Void. Más en veilfarers.com.',
   '{"en":"A space opera roleplaying game created by Pedro on the Daggerheart SRD: Hope and Fear storytelling with ships, technology, alien species and combat that turns deadlier at higher levels. The line is five free books: Player''s Corebook, Keeper''s Companion, Rust and Steel, The Alien Species and the adventure Hearts in the Void. More at veilfarers.com.","pl":"Gra fabularna space opera stworzona przez Pedra na bazie SRD Daggerheart: narracja Nadziei i Strachu ze statkami, technologią, obcymi gatunkami i walką, która na wyższych poziomach staje się bardziej zabójcza. Linia to pięć darmowych podręczników: Player''s Corebook, Keeper''s Companion, Rust and Steel, The Alien Species i przygoda Hearts in the Void. Więcej na veilfarers.com."}')
) AS v(id, name, min_p, max_p, cx, bgg_id, image, year, play_min, play_max, rating, votes, bgg_name, bgg_at, kind, ord, description, desc_i18n)
ON CONFLICT (id) DO NOTHING;
