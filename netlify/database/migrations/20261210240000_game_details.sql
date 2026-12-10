-- Datos de los juegos del catálogo (BoardGameGeek vía réplicas públicas, 10/12/2026) y descripciones propias en español.
-- Solo rellena lo que está vacío: no pisa jugadores, complejidad, portadas ni descripciones que ya existan.
-- bgg_at queda NULL a propósito: «Sincronizar con BGG» puede completar después la encuesta de jugadores.
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Una ciudad steampunk flota sobre plataformas móviles y la gobierna la Gran Máquina, una inteligencia artificial con un Plan Maestro para «perfeccionar» a la humanidad. Un jugador lleva a la Máquina (o la controla el propio juego) y el resto son héroes que se mueven en secreto por los distritos, avivan el descontento y reclutan ciudadanos hasta provocar tres disturbios. El tablero modular se reorganiza durante la partida; también se juega en cooperativo y en solitario.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 263895), bgg_name = CASE WHEN bgg_name = '' THEN 'City of the Great Machine' ELSE bgg_name END,
  year = COALESCE(year, 2023), play_min = COALESCE(play_min, 60), play_max = COALESCE(play_max, 90),
  cx = COALESCE(cx, 3.64), rating = COALESCE(rating, 7.7), rating_votes = COALESCE(rating_votes, 1394),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/V4p72l84k8FyS1-6FK7OeQ__original/img/WwV2iC3gmy9dLSkw9uZCp1B5Bjg=/0x0/filters:format(jpeg)/pic5257338.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/V4p72l84k8FyS1-6FK7OeQ__original/img/WwV2iC3gmy9dLSkw9uZCp1B5Bjg=/0x0/filters:format(jpeg)/pic5257338.jpg' ELSE cover END
WHERE id = 'g1';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Las grandes casas se disputan Arrakis combinando construcción de mazos y colocación de trabajadores: cada carta que juegas envía un agente a un espacio del tablero y la mano que te queda decide tu fuerza en el conflicto de la ronda. Esta versión independiente añade espías, contratos de la CHOAM, gusanos de arena en combate y un modo por equipos para seis jugadores. Es compatible con las expansiones del Dune: Imperium original.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 397598), bgg_name = CASE WHEN bgg_name = '' THEN 'Dune: Imperium – Uprising' ELSE bgg_name END,
  year = COALESCE(year, 2023), play_min = COALESCE(play_min, 60), play_max = COALESCE(play_max, 120),
  cx = COALESCE(cx, 3.52), rating = COALESCE(rating, 8.7), rating_votes = COALESCE(rating_votes, 21526),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/UVUkjMV_Q2paVUIUP30Vvw__original/img/BoUtCkd1NRO0bR1R5EwL51xIuXA=/0x0/filters:format(jpeg)/pic7664424.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/UVUkjMV_Q2paVUIUP30Vvw__original/img/BoUtCkd1NRO0bR1R5EwL51xIuXA=/0x0/filters:format(jpeg)/pic7664424.jpg' ELSE cover END
WHERE id = 'g2';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Un país moderno en plena crisis y cuatro facciones totalmente asimétricas: la clase trabajadora, la clase media, el capital y el Estado. Se fundan empresas, se convocan huelgas, se comercia con el exterior y se votan leyes que cambian las reglas para todos, así que cada decisión económica es también política. Un juego de estrategia profundo en el que los planes de cada clase chocan constantemente.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 321608), bgg_name = CASE WHEN bgg_name = '' THEN 'Hegemony: Lead Your Class to Victory' ELSE bgg_name END,
  year = COALESCE(year, 2023), play_min = COALESCE(play_min, 90), play_max = COALESCE(play_max, 180),
  cx = COALESCE(cx, 4.26), rating = COALESCE(rating, 8.3), rating_votes = COALESCE(rating_votes, 13390),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/DCLgJlrvB-EqL6A3WgQLMQ__original/img/vGpYcxjDBCOVcI0BcWOevspTQMQ=/0x0/filters:format(jpeg)/pic5715770.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/DCLgJlrvB-EqL6A3WgQLMQ__original/img/vGpYcxjDBCOVcI0BcWOevspTQMQ=/0x0/filters:format(jpeg)/pic5715770.jpg' ELSE cover END
WHERE id = 'g3';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Nueve especies alienígenas, cada una con reglas propias, forman una federación comercial en la que nadie prospera solo. Casi todo se negocia a la vez en una fase abierta de comercio: recursos, naves, colonias e incluso tecnologías. Se puntúa investigando, colonizando planetas y convirtiendo excedentes; brilla con grupos grandes a los que les gusta regatear.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 202426), bgg_name = CASE WHEN bgg_name = '' THEN 'Sidereal Confluence' ELSE bgg_name END,
  year = COALESCE(year, 2017), play_min = COALESCE(play_min, 120), play_max = COALESCE(play_max, 180),
  cx = COALESCE(cx, 3.57), rating = COALESCE(rating, 7.8), rating_votes = COALESCE(rating_votes, 6366),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/3V1Nmee3P4qSpVmWO9uGgw__original/img/1D98HsjtX5IzcwUMvd-67z1xzKo=/0x0/filters:format(jpeg)/pic4981297.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/3V1Nmee3P4qSpVmWO9uGgw__original/img/1D98HsjtX5IzcwUMvd-67z1xzKo=/0x0/filters:format(jpeg)/pic4981297.jpg' ELSE cover END
WHERE id = 'g4';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Ambientado mucho antes de la saga de Geralt: cada jugador es un brujo de una escuela distinta que recorre el Continente aceptando encargos, tomando decisiones moralmente grises y cazando monstruos. Los combates se resuelven con un mazo personal de ataques, esquivas y señales que vas mejorando para encadenar combos. Gana quien consigue primero el número de trofeos acordado.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 331106), bgg_name = CASE WHEN bgg_name = '' THEN 'The Witcher: Old World' ELSE bgg_name END,
  year = COALESCE(year, 2023), play_min = COALESCE(play_min, 90), play_max = COALESCE(play_max, 150),
  cx = COALESCE(cx, 2.88), rating = COALESCE(rating, 7.9), rating_votes = COALESCE(rating_votes, 9248),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/tQVVSXcmYLvAoI28cp-2Tg__original/img/0JwC_ndrsYO3hkawTSLpdf9huKc=/0x0/filters:format(jpeg)/pic5974859.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/tQVVSXcmYLvAoI28cp-2Tg__original/img/0JwC_ndrsYO3hkawTSLpdf9huKc=/0x0/filters:format(jpeg)/pic5974859.jpg' ELSE cover END
WHERE id = 'g5';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Un clásico para empezar: reúnes cartas de vagones de colores y las cambias por rutas ferroviarias entre ciudades de Norteamérica. Puntúan las rutas largas, los billetes de destino secretos que consigas completar y la ruta continua más larga. Se explica en cinco minutos y la tensión llega cuando alguien te quita el tramo que necesitabas.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 9209), bgg_name = CASE WHEN bgg_name = '' THEN 'Ticket to Ride' ELSE bgg_name END,
  year = COALESCE(year, 2004), play_min = COALESCE(play_min, 30), play_max = COALESCE(play_max, 60),
  cx = COALESCE(cx, 1.82), rating = COALESCE(rating, 7.4), rating_votes = COALESCE(rating_votes, 99315),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/kdWYkW-7AqG63HhqPL6ekA__original/img/rWF8r4JXXCQQ7QhiWHhmT-rQ3Pc=/0x0/filters:format(jpeg)/pic8937637.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/kdWYkW-7AqG63HhqPL6ekA__original/img/rWF8r4JXXCQQ7QhiWHhmT-rQ3Pc=/0x0/filters:format(jpeg)/pic8937637.jpg' ELSE cover END
WHERE id = 'g6';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'El juego de deducción social por excelencia (también conocido como Mafia): cada jugador recibe un papel secreto y unos pocos son hombres lobo escondidos entre los aldeanos. De noche los lobos eligen víctima y la vidente investiga; de día el pueblo debate y vota a quién eliminar. Un moderador dirige la partida y lo que manda son los faroles y las acusaciones.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 925), bgg_name = CASE WHEN bgg_name = '' THEN 'Werewolf' ELSE bgg_name END,
  year = COALESCE(year, 1986), play_min = COALESCE(play_min, 60), play_max = COALESCE(play_max, 60),
  cx = COALESCE(cx, 1.38), rating = COALESCE(rating, 6.4), rating_votes = COALESCE(rating_votes, 5015),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/dbKLvMw--0rTKU5ShvZ79A__original/img/gxN0VrgnvVXk-Epp8F8nhpzhzvA=/0x0/filters:format(jpeg)/pic2453810.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/dbKLvMw--0rTKU5ShvZ79A__original/img/gxN0VrgnvVXk-Epp8F8nhpzhzvA=/0x0/filters:format(jpeg)/pic2453810.jpg' ELSE cover END
WHERE id = 'g7';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'La versión con ilustraciones de Código Secreto: dos equipos compiten por encontrar a sus agentes entre una cuadrícula de imágenes surrealistas. El jefe de espías de cada equipo da una sola palabra y un número, y sus compañeros intentan adivinar qué cartas señala. Fallar puede regalar puntos al rival y tocar al asesino termina la partida al instante.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 198773), bgg_name = CASE WHEN bgg_name = '' THEN 'Codenames: Pictures' ELSE bgg_name END,
  year = COALESCE(year, 2016), play_min = COALESCE(play_min, 15), play_max = COALESCE(play_max, 15),
  cx = COALESCE(cx, 1.24), rating = COALESCE(rating, 7.2), rating_votes = COALESCE(rating_votes, 25397),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/TGHPcdYEnD3_QzMohEIrNw__original/img/BjCphUnm_GLYJ2I1VAkxqNiNTWk=/0x0/filters:format(png)/pic9206059.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/TGHPcdYEnD3_QzMohEIrNw__original/img/BjCphUnm_GLYJ2I1VAkxqNiNTWk=/0x0/filters:format(png)/pic9206059.png' ELSE cover END
WHERE id = 'g8';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Es la víspera del gran banquete en el reino de Gloutama y hay que conseguir ingredientes de elfos, enanos, trolls y otras criaturas del mercado. Durante cuatro rondas colocas sirvientes junto a cada raza; unos dados deciden cuáles están disponibles y las mayorías reparten el botín. Con lo conseguido cocinas platos que dan puntos: ligero, rápido y con algo de farol.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 253679), bgg_name = CASE WHEN bgg_name = '' THEN 'Festo!' ELSE bgg_name END,
  year = COALESCE(year, 2018), play_min = COALESCE(play_min, 30), play_max = COALESCE(play_max, 60),
  cx = COALESCE(cx, 2.27), rating = COALESCE(rating, 6.7), rating_votes = COALESCE(rating_votes, 346),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/36u4zFSQUw7FoyTWMK6paA__original/img/v9eqYSjIocXFIkQBbP1Nc3mNLxg=/0x0/filters:format(jpeg)/pic4274345.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/36u4zFSQUw7FoyTWMK6paA__original/img/v9eqYSjIocXFIkQBbP1Nc3mNLxg=/0x0/filters:format(jpeg)/pic4274345.jpg' ELSE cover END
WHERE id = 'g9';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Ruleta rusa con gatitos: por turnos robas del mazo y, si sale un gatito explosivo sin un desactivador a mano, quedas eliminado. Las cartas de acción permiten espiar el mazo, barajarlo, saltarte el turno u obligar a otro a robar varias veces. Cuanto menos mazo queda, más tensión; partidas de un cuarto de hora y muchas risas.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 172225), bgg_name = CASE WHEN bgg_name = '' THEN 'Exploding Kittens' ELSE bgg_name END,
  year = COALESCE(year, 2015), play_min = COALESCE(play_min, 15), play_max = COALESCE(play_max, 15),
  cx = COALESCE(cx, 1.08), rating = COALESCE(rating, 6.1), rating_votes = COALESCE(rating_votes, 42449),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/N8bL53-pRU7zaXDTrEaYrw__original/img/0ciN1VZYifUd0qIDO0e8cGXmiss=/0x0/filters:format(png)/pic2691976.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/N8bL53-pRU7zaXDTrEaYrw__original/img/0ciN1VZYifUd0qIDO0e8cGXmiss=/0x0/filters:format(png)/pic2691976.png' ELSE cover END
WHERE id = 'g10';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'El juego que inventó la construcción de mazos: todos empiezan con las mismas pocas cartas y cada turno las usan para comprar otras mejores de un suministro común. En cada partida se eligen 10 de los 25 tipos de reino, así que las combinaciones cambian siempre. Al final gana quien tenga más puntos de victoria, que por desgracia no sirven para nada mientras están en tu mazo.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 36218), bgg_name = CASE WHEN bgg_name = '' THEN 'Dominion' ELSE bgg_name END,
  year = COALESCE(year, 2008), play_min = COALESCE(play_min, 30), play_max = COALESCE(play_max, 30),
  cx = COALESCE(cx, 2.34), rating = COALESCE(rating, 7.6), rating_votes = COALESCE(rating_votes, 97271),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/j6iQpZ4XkemZP07HNCODBA__original/img/96COuakNiLRrjDLc1sM4Zxsw4WE=/0x0/filters:format(jpeg)/pic394356.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/j6iQpZ4XkemZP07HNCODBA__original/img/96COuakNiLRrjDLc1sM4Zxsw4WE=/0x0/filters:format(jpeg)/pic394356.jpg' ELSE cover END
WHERE id = 'g12';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Un grupo de exploradores recorre una mansión encantada que se construye loseta a loseta, así que nunca es la misma. Tras varios presagios estalla «el embrujo»: uno de los jugadores se convierte en traidor y cada bando recibe objetivos secretos de entre decenas de escenarios. Caótico, narrativo y perfecto para una noche de terror de serie B.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 10547), bgg_name = CASE WHEN bgg_name = '' THEN 'Betrayal at House on the Hill' ELSE bgg_name END,
  year = COALESCE(year, 2004), play_min = COALESCE(play_min, 60), play_max = COALESCE(play_max, 60),
  cx = COALESCE(cx, 2.4), rating = COALESCE(rating, 7.0), rating_votes = COALESCE(rating_votes, 50193),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/lqmt2Oti_qJS65XqHcB8AA__original/img/7R6yYk8A2eUMmSDaxGjae5SceGI=/0x0/filters:format(png)/pic5146864.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/lqmt2Oti_qJS65XqHcB8AA__original/img/7R6yYk8A2eUMmSDaxGjae5SceGI=/0x0/filters:format(png)/pic5146864.png' ELSE cover END
WHERE id = 'g13';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Eres una compañía eléctrica: pujas por centrales, compras carbón, petróleo, basura o uranio en un mercado que se encarece con la demanda y conectas ciudades a tu red. El orden de turno castiga al que va primero, así que ir en cabeza no siempre conviene. Gana quien abastece más ciudades cuando una red alcanza el tamaño final; un clásico económico muy calculado.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 2651), bgg_name = CASE WHEN bgg_name = '' THEN 'Power Grid' ELSE bgg_name END,
  year = COALESCE(year, 2004), play_min = COALESCE(play_min, 120), play_max = COALESCE(play_max, 120),
  cx = COALESCE(cx, 3.25), rating = COALESCE(rating, 7.8), rating_votes = COALESCE(rating_votes, 70268),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/yd6LuatytHRhcFCxCf-EEg__original/img/OS13C6W4i1XW__wWVVVaqF7BV0c=/0x0/filters:format(jpeg)/pic4459753.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/yd6LuatytHRhcFCxCf-EEg__original/img/OS13C6W4i1XW__wWVVVaqF7BV0c=/0x0/filters:format(jpeg)/pic4459753.jpg' ELSE cover END
WHERE id = 'g14';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Cooperativo de atracos: la banda debe abrir la caja fuerte de cada una de las tres plantas de un edificio vigilado y escapar en helicóptero por la azotea. Cada turno tienes pocas acciones para moverte, descubrir losetas y esquivar a los guardias, que patrullan con rutas cada vez más rápidas. Si pillan a alguien sin fichas de sigilo, la partida termina.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 172081), bgg_name = CASE WHEN bgg_name = '' THEN 'Burgle Bros.' ELSE bgg_name END,
  year = COALESCE(year, 2015), play_min = COALESCE(play_min, 45), play_max = COALESCE(play_max, 90),
  cx = COALESCE(cx, 2.31), rating = COALESCE(rating, 7.4), rating_votes = COALESCE(rating_votes, 12760),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/cPZZhbehOr-cXE1HRa6T3w__original/img/GAmiCfqQ1UdkVxYw4LAkryGW4dY=/0x0/filters:format(png)/pic2439102.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/cPZZhbehOr-cXE1HRa6T3w__original/img/GAmiCfqQ1UdkVxYw4LAkryGW4dY=/0x0/filters:format(png)/pic2439102.png' ELSE cover END
WHERE id = 'g15';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Un mazo diminuto y mucha deducción: cada jugador intenta que su carta de amor llegue a la princesa usando a la gente de la corte. En tu turno robas una carta y juegas una de las dos que tienes, con efectos para adivinar, comparar o eliminar a los rivales. Rondas de pocos minutos; esta edición admite hasta seis jugadores.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 277085), bgg_name = CASE WHEN bgg_name = '' THEN 'Love Letter' ELSE bgg_name END,
  year = COALESCE(year, 2019), play_min = COALESCE(play_min, 20), play_max = COALESCE(play_max, 20),
  cx = COALESCE(cx, 1.12), rating = COALESCE(rating, 7.5), rating_votes = COALESCE(rating_votes, 16624),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/V7WQjhAh0AatPXTYOrXtCQ__original/img/peOFPtAkzWUSpOSVTJu3pTDv2ck=/0x0/filters:format(png)/pic4766499.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/V7WQjhAh0AatPXTYOrXtCQ__original/img/peOFPtAkzWUSpOSVTJu3pTDv2ck=/0x0/filters:format(png)/pic4766499.png' ELSE cover END
WHERE id = 'g16';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Cada jugador construye una vidriera colocando dados de colores tomados de una reserva común. Tu patrón impone restricciones de color y número, y no puedes poner juntos dados del mismo color ni del mismo valor. Puntúas por objetivos públicos y secretos, y puedes saltarte las reglas con herramientas pagadas con fichas de favor. Precioso en mesa y fácil de enseñar.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 199561), bgg_name = CASE WHEN bgg_name = '' THEN 'Sagrada' ELSE bgg_name END,
  year = COALESCE(year, 2017), play_min = COALESCE(play_min, 30), play_max = COALESCE(play_max, 45),
  cx = COALESCE(cx, 1.92), rating = COALESCE(rating, 7.5), rating_votes = COALESCE(rating_votes, 48646),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/77OxPP4ckbOgK9sPg-6KDw__original/img/oh6s7_lx_jMP0zvHK7RttbhQd5I=/0x0/filters:format(png)/pic9374520.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/77OxPP4ckbOgK9sPg-6KDw__original/img/oh6s7_lx_jMP0zvHK7RttbhQd5I=/0x0/filters:format(png)/pic9374520.png' ELSE cover END
WHERE id = 'g17';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'La fórmula cooperativa de Pandemic trasladada a los pueblos lovecraftianos de Arkham, Dunwich, Innsmouth y Kingsport. Los investigadores deben sellar portales y detener a los cultistas antes de que despierten los Primigenios, mientras su cordura se resquebraja. Mismo sistema de acciones y cartas, con una atmósfera mucho más siniestra.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 192153), bgg_name = CASE WHEN bgg_name = '' THEN 'Pandemic: Reign of Cthulhu' ELSE bgg_name END,
  year = COALESCE(year, 2016), play_min = COALESCE(play_min, 40), play_max = COALESCE(play_max, 40),
  cx = COALESCE(cx, 2.16), rating = COALESCE(rating, 7.4), rating_votes = COALESCE(rating_votes, 11136),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/rwNaEQfzABp7dkpnwn1Ksw__original/img/NCSz1g5A1Dydfqlv68rbPEoRTes=/0x0/filters:format(png)/pic2866737.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/rwNaEQfzABp7dkpnwn1Ksw__original/img/NCSz1g5A1Dydfqlv68rbPEoRTes=/0x0/filters:format(png)/pic2866737.png' ELSE cover END
WHERE id = 'g18';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Farol en estado puro: cada jugador tiene posavasos con flores y una calavera, y los va poniendo boca abajo por turnos. Luego se apuesta cuántas flores puedes revelar sin encontrar una calavera, empezando siempre por las tuyas. Si fallas pierdes un posavasos; quien gana dos desafíos se lleva la partida.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 92415), bgg_name = CASE WHEN bgg_name = '' THEN 'Skull' ELSE bgg_name END,
  year = COALESCE(year, 2011), play_min = COALESCE(play_min, 15), play_max = COALESCE(play_max, 45),
  cx = COALESCE(cx, 1.11), rating = COALESCE(rating, 7.2), rating_votes = COALESCE(rating_votes, 29134),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/GVbKORueiHezUaLfVZKlfQ__original/img/_IQj5yyk9dqRo1x15a9u4qoMDGE=/0x0/filters:format(jpeg)/pic9315848.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/GVbKORueiHezUaLfVZKlfQ__original/img/_IQj5yyk9dqRo1x15a9u4qoMDGE=/0x0/filters:format(jpeg)/pic9315848.jpg' ELSE cover END
WHERE id = 'g19';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Juego de fiesta con temática de pódcast de crímenes reales. En cada ronda un jugador hace de presentador y anuncia a la víctima; los demás, metidos en el papel de personas cercanas, juegan cartas para contar quién la mató y cómo, improvisando su «entrevista». El presentador elige la versión que más le convence y reparte los puntos.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 392698), bgg_name = CASE WHEN bgg_name = '' THEN 'Murder We Wrote' ELSE bgg_name END,
  year = COALESCE(year, 2023), play_min = COALESCE(play_min, NULL), play_max = COALESCE(play_max, NULL),
  cx = COALESCE(cx, NULL), rating = COALESCE(rating, 6.1), rating_votes = COALESCE(rating_votes, NULL),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/WtCTx21ehOst9QWFdvSUZA__original/img/hvnso4K6ySYpoVp-A_iJGwhT3V0=/0x0/filters:format(png)/pic7582038.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/WtCTx21ehOst9QWFdvSUZA__original/img/hvnso4K6ySYpoVp-A_iJGwhT3V0=/0x0/filters:format(png)/pic7582038.png' ELSE cover END
WHERE id = 'g20';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Plantas, haces crecer y completas el ciclo de vida de tus árboles en un bosque por el que el sol va girando. La luz que reciben tus hojas se convierte en puntos de acción, pero la sombra de los árboles vecinos (también los tuyos) te la puede quitar. Es muy visual y más estratégico de lo que parece a primera vista.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 218603), bgg_name = CASE WHEN bgg_name = '' THEN 'Photosynthesis' ELSE bgg_name END,
  year = COALESCE(year, 2017), play_min = COALESCE(play_min, 30), play_max = COALESCE(play_max, 60),
  cx = COALESCE(cx, 2.27), rating = COALESCE(rating, 6.9), rating_votes = COALESCE(rating_votes, 26119),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/HhkYuVxMy-XrRCBWmZ78Eg__original/img/V6bgfuxV2jfmRbz9pJVyK01x6dI=/0x0/filters:format(jpeg)/pic3364832.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/HhkYuVxMy-XrRCBWmZ78Eg__original/img/V6bgfuxV2jfmRbz9pJVyK01x6dI=/0x0/filters:format(jpeg)/pic3364832.jpg' ELSE cover END
WHERE id = 'g21';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'De la familia de Wingspan, pero con dragones: eres un estudioso que excava cuevas en su santuario y atrae a dragones de todo tipo. Cada dragón y cada cueva añade habilidades que se encadenan, mientras compites por los favores del gremio y por los objetivos de ronda. Motor de cartas relajado y muy satisfactorio; no es compatible con Wingspan.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 410201), bgg_name = CASE WHEN bgg_name = '' THEN 'Wyrmspan' ELSE bgg_name END,
  year = COALESCE(year, 2024), play_min = COALESCE(play_min, 90), play_max = COALESCE(play_max, 90),
  cx = COALESCE(cx, 2.82), rating = COALESCE(rating, 7.9), rating_votes = COALESCE(rating_votes, 16800),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/cNc-FMsYo-mcRTGaXV2qcQ__original/img/K2Y7PB7XtZhou_WS2qgx8y7N_GE=/0x0/filters:format(jpeg)/pic8894992.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/cNc-FMsYo-mcRTGaXV2qcQ__original/img/K2Y7PB7XtZhou_WS2qgx8y7N_GE=/0x0/filters:format(jpeg)/pic8894992.jpg' ELSE cover END
WHERE id = 'g22';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Colocación de trabajadores sobre engranajes que giran: tus trabajadores avanzan con cada ronda hacia acciones más valiosas, así que el momento de recogerlos lo es todo. En tu turno colocas trabajadores pagando maíz o los retiras para hacer acciones, pero nunca ambas cosas. La partida dura una vuelta completa del engranaje central y hay muchos caminos a la victoria.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 126163), bgg_name = CASE WHEN bgg_name = '' THEN 'Tzolk''in: The Mayan Calendar' ELSE bgg_name END,
  year = COALESCE(year, 2012), play_min = COALESCE(play_min, 90), play_max = COALESCE(play_max, 90),
  cx = COALESCE(cx, 3.66), rating = COALESCE(rating, 7.8), rating_votes = COALESCE(rating_votes, 43089),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/kXf7mDyDYuHg6oe8yTUIEA__original/img/f6-Au0KTnNR4nugSu2U-wPNbZCU=/0x0/filters:format(jpeg)/pic4604439.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/kXf7mDyDYuHg6oe8yTUIEA__original/img/f6-Au0KTnNR4nugSu2U-wPNbZCU=/0x0/filters:format(jpeg)/pic4604439.jpg' ELSE cover END
WHERE id = 'g23';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Una expedición a una isla con restos de una civilización perdida. Mezcla construcción de mazos y colocación de trabajadores: las cartas dan recursos, viajes o efectos, y explorar abre nuevos lugares custodiados por guardianes. Además compites en la pista de investigación del templo; accesible, con mucha decisión interesante por turno.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 312484), bgg_name = CASE WHEN bgg_name = '' THEN 'Lost Ruins of Arnak' ELSE bgg_name END,
  year = COALESCE(year, 2020), play_min = COALESCE(play_min, 30), play_max = COALESCE(play_max, 120),
  cx = COALESCE(cx, 2.93), rating = COALESCE(rating, 8.1), rating_votes = COALESCE(rating_votes, 59583),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/6GqH14TJJhza86BX5HCLEQ__original/img/CXqwimJPonWy1oyXEMgPN_ZVmUI=/0x0/filters:format(jpeg)/pic5674958.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/6GqH14TJJhza86BX5HCLEQ__original/img/CXqwimJPonWy1oyXEMgPN_ZVmUI=/0x0/filters:format(jpeg)/pic5674958.jpg' ELSE cover END
WHERE id = 'g24';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Cooperativo de miniaturas y dados al estilo pulp de los años 20: los investigadores no intentan evitar la invocación, ¡quieren que el Primigenio aparezca para poder matarlo! Cada episodio tiene dos actos, antes y después de la invocación, y la locura de los personajes los hace más poderosos y más frágiles a la vez. Episodios independientes y combinables con cualquier dios.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 253344), bgg_name = CASE WHEN bgg_name = '' THEN 'Cthulhu: Death May Die' ELSE bgg_name END,
  year = COALESCE(year, 2019), play_min = COALESCE(play_min, 90), play_max = COALESCE(play_max, 120),
  cx = COALESCE(cx, 2.5), rating = COALESCE(rating, 8.2), rating_votes = COALESCE(rating_votes, 17666),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/e8D09pfFsUsoX1D81EeoZg__original/img/8_FKwPd8bBL3PFjef8Yjz_sFWSk=/0x0/filters:format(jpeg)/pic4705171.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/e8D09pfFsUsoX1D81EeoZg__original/img/8_FKwPd8bBL3PFjef8Yjz_sFWSk=/0x0/filters:format(jpeg)/pic4705171.jpg' ELSE cover END
WHERE id = 'g25';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Juego de cartas cooperativo y narrativo ambientado en Arkham: cada investigador tiene un mazo que refleja sus talentos y sus debilidades. Se juega en campañas de escenarios enlazados donde las decisiones, los traumas y la cordura se arrastran de una partida a la siguiente. La caja básica es para 1–2; con una segunda caja se puede jugar hasta a cuatro.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 205637), bgg_name = CASE WHEN bgg_name = '' THEN 'Arkham Horror: The Card Game' ELSE bgg_name END,
  year = COALESCE(year, 2016), play_min = COALESCE(play_min, 60), play_max = COALESCE(play_max, 120),
  cx = COALESCE(cx, 3.57), rating = COALESCE(rating, 8.1), rating_votes = COALESCE(rating_votes, 48447),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/B5F5ulz0UivNgrI9Ky0euA__original/img/guEKCewM_2e5ugltSN3dTSwdZJI=/0x0/filters:format(jpeg)/pic3122349.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/B5F5ulz0UivNgrI9Ky0euA__original/img/guEKCewM_2e5ugltSN3dTSwdZJI=/0x0/filters:format(jpeg)/pic3122349.jpg' ELSE cover END
WHERE id = 'g26';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Viena, principios del siglo XX: eres miembro de la Sociedad Psicológica de los Miércoles de Freud y levantas tu consulta de psicoanálisis. Colocas ideas en la mesa de reuniones para hacer acciones, avanzas un rondel que activa tu tablero personal y gastas perspicacia en tratar pacientes e interpretar sus sueños. Un eurogame denso, con sistemas muy encadenados y un arte precioso.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 329500), bgg_name = CASE WHEN bgg_name = '' THEN 'Unconscious Mind' ELSE bgg_name END,
  year = COALESCE(year, 2024), play_min = COALESCE(play_min, 60), play_max = COALESCE(play_max, 120),
  cx = COALESCE(cx, 4.02), rating = COALESCE(rating, 7.9), rating_votes = COALESCE(rating_votes, 7008),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/ufkAbhulnKJ7uDpi09TXOQ__original/img/hhBc0bcNj9U3t-4trByrjrO8-ro=/0x0/filters:format(jpeg)/pic7127448.jpg' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/ufkAbhulnKJ7uDpi09TXOQ__original/img/hhBc0bcNj9U3t-4trByrjrO8-ro=/0x0/filters:format(jpeg)/pic7127448.jpg' ELSE cover END
WHERE id = 'g27';
UPDATE games SET
  description = CASE WHEN description = '' THEN '1913, a bordo del vapor SS Atlantica rumbo a Boston: los humanos intentan mantener el barco a flote mientras traidores ocultos al servicio de los Profundos lo sabotean desde dentro. Todos comparten los mismos recursos y cada turno una carta de mito trae una crisis que hay que resolver en grupo. Desconfianza, acusaciones y monstruos marinos; es la reimplementación de Battlestar Galactica.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 340466), bgg_name = CASE WHEN bgg_name = '' THEN 'Unfathomable' ELSE bgg_name END,
  year = COALESCE(year, 2021), play_min = COALESCE(play_min, 120), play_max = COALESCE(play_max, 240),
  cx = COALESCE(cx, 3.13), rating = COALESCE(rating, 7.5), rating_votes = COALESCE(rating_votes, 7481),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/_kZDRdv3tONk9vTcA_OwSA__original/img/oEyl7gbuPch1ZM8H8e47XEOb_rs=/0x0/filters:format(png)/pic8317346.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/_kZDRdv3tONk9vTcA_OwSA__original/img/oEyl7gbuPch1ZM8H8e47XEOb_rs=/0x0/filters:format(png)/pic8317346.png' ELSE cover END
WHERE id = 'g28';
UPDATE games SET
  description = CASE WHEN description = '' THEN 'Una mansión encantada y cinco papeles completamente distintos: el paladín, los esqueletos, la araña, el brujo e incluso la propia mansión, cada uno con sus reglas y su forma de ganar. El tablero modular se monta diferente cada vez y todo funciona con puntos de acción y gestión de la mano. Muy asimétrico: cada combinación de papeles es casi un juego nuevo.' ELSE description END,
  bgg_id = COALESCE(bgg_id, 252399), bgg_name = CASE WHEN bgg_name = '' THEN 'Vast: The Mysterious Manor' ELSE bgg_name END,
  year = COALESCE(year, 2019), play_min = COALESCE(play_min, 60), play_max = COALESCE(play_max, 120),
  cx = COALESCE(cx, 3.75), rating = COALESCE(rating, 7.4), rating_votes = COALESCE(rating_votes, 1732),
  image = CASE WHEN image = '' THEN 'https://cf.geekdo-images.com/Vf3kkCiduusDO0nZclyosA__original/img/0KVaIA-66yW55bJF84DiL1Tq-54=/0x0/filters:format(png)/pic4118006.png' ELSE image END, cover = CASE WHEN cover = '' THEN 'https://cf.geekdo-images.com/Vf3kkCiduusDO0nZclyosA__original/img/0KVaIA-66yW55bJF84DiL1Tq-54=/0x0/filters:format(png)/pic4118006.png' ELSE cover END
WHERE id = 'g29';
