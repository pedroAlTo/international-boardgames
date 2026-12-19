// Cada carta comparte la posición de la respuesta en los tres idiomas.
// El índice usa las mismas preguntas y explicaciones que el concurso.
export const cards = [
  {
    correct: 0,
    es: ['¿Es gratis usar el portal?', ['Sí, todo es gratis', 'Solo la primera partida', 'Hay que comprar bonos'],
      'Sí. Registrarte, apuntarte a una mesa y usar todas las funciones del portal es gratis. No cobramos por extras, bonos ni suscripciones.'],
    en: ['Is the portal free to use?', ['Yes, everything is free', 'Only the first game is free', 'You need a game pass'],
      'Yes. Registration, joining tables and using every feature of the portal are free. We never charge for extras, passes or subscriptions.'],
    pl: ['Czy korzystanie z portalu jest darmowe?', ['Tak, wszystko jest za darmo', 'Tylko pierwsza partia', 'Trzeba kupić karnet'],
      'Tak. Rejestracja, dołączanie do stołów i wszystkie funkcje portalu są bezpłatne. Nie pobieramy opłat za dodatki, karnety ani abonamenty.']
  },
  {
    correct: 2,
    es: ['¿Qué ven los demás de mi cuenta?', ['Mi correo y mi apodo', 'Solo el color de mi meeple', 'Mi apodo y mi meeple en la mesa'],
      'Tu cuenta es privada y el portal no muestra tu correo a los demás jugadores. En la mesa se ven tu apodo y tu meeple. El ranking está activo por defecto y muestra tus resultados desde tu primera partida registrada.'],
    en: ['What can other players see?', ['My email and nickname', 'Just the colour of my meeple', 'My nickname and meeple at the table'],
      'Your account is private. The portal keeps your email hidden from other players. They can see your nickname and meeple at the table. The ranking is on by default and shows your results from your first recorded game.'],
    pl: ['Co widzą inni gracze?', ['Mój e-mail i pseudonim', 'Tylko kolor mojego pionka', 'Mój pseudonim i pionek przy stole'],
      'Twoje konto jest prywatne. Portal nie pokazuje innym graczom Twojego adresu e-mail. Przy stole widać Twój pseudonim i pionek. Ranking jest domyślnie włączony i pokazuje wyniki od pierwszej zapisanej partii.']
  },
  {
    correct: 1,
    es: ['¿Cuándo puedo borrar mis datos?', ['Al terminar la temporada', 'Cuando quiera, desde Mi cuenta', 'Cuando lo apruebe la mesa'],
      'En «Mi cuenta» puedes elegir «Borrar mis estadísticas» o «Eliminar mi cuenta» en cualquier momento. Eliminar la cuenta también libera tus plazas de hoy y futuras y retira los juegos que añadiste al catálogo. Ambas acciones son irreversibles. Si jugaste como invitado, pide el borrado al organizador.'],
    en: ['When can I delete my data?', ['At the end of the season', 'Any time, from My account', 'When the table approves'],
      'Open “My account” and choose “Delete my stats” or “Delete my account” whenever you like. Deleting your account also frees your seats for today and future events and removes the games you added to the catalogue. Both actions are permanent. If you played as a guest, ask the organiser to delete your data.'],
    pl: ['Kiedy mogę usunąć swoje dane?', ['Po zakończeniu sezonu', 'W każdej chwili w sekcji Moje konto', 'Gdy zgodzą się gracze przy stole'],
      'W sekcji „Moje konto” możesz w każdej chwili wybrać „Usuń moje statystyki” lub „Usuń moje konto”. Usunięcie konta zwalnia też miejsca na dzisiejszych i przyszłych spotkaniach oraz usuwa dodane przez Ciebie gry z katalogu. Obie operacje są nieodwracalne. Jeśli grasz jako gość, poproś o usunięcie danych organizatora.']
  },
  {
    correct: 1,
    before: {es:'Lola · 42 puntos · 1.º',en:'Lola · 42 points · 1st',pl:'Lola · 42 punkty · 1. miejsce'},
    es: ['Ayer gané con 42 puntos. Si borro mis estadísticas, ¿qué se verá?', ['El segundo pasa a ser primero', 'Anónimo · 42 puntos · 1.º', 'Se borra toda la partida'],
      'Al borrar tus estadísticas o tu cuenta, en las partidas de días anteriores tu apodo pasa a ser «Anónimo». Se conservan puntos, puestos y medallas. Esas partidas dejan de contar a tu nombre en el ranking. Las estrellas siguen contando y las reseñas pueden quedar como «Guest», con su texto.'],
    en: ['I won with 42 points yesterday. What happens if I delete my stats?', ['The runner-up takes first place', 'Anonymous · 42 points · 1st', 'The whole game disappears'],
      'Deleting your stats or account replaces your nickname with “Anonymous” in games from previous days. Points, places and medals stay put. Those games no longer count towards your ranking. Stars still count and reviews may remain under “Guest”, including their text.'],
    pl: ['Wczoraj wygrałem z 42 punktami. Co widać po usunięciu statystyk?', ['Drugi gracz zajmuje pierwsze miejsce', 'Anonim · 42 punkty · 1. miejsce', 'Cała partia znika'],
      'Po usunięciu statystyk lub konta Twój pseudonim w partiach z poprzednich dni zmienia się na „Anonim”. Punkty, miejsca i medale zostają. Partie nie liczą się już do Twojego rankingu. Gwiazdki nadal się liczą, a treść recenzji może pozostać z podpisem „Guest”.']
  },
  {
    correct: 2,
    es: ['¿Necesito una cuenta para jugar?', ['Sí, hasta para mirar', 'Solo si traigo dados', 'No, basta con un apodo'],
      'Entra como invitado, pulsa «Unirme», elige un apodo libre y confirma la mesa. Usa el mismo navegador para gestionar la plaza y votar. Con una cuenta puedes reservar tu apodo, consultar tu historial y acceder desde otros dispositivos.'],
    en: ['Do I need an account to play?', ['Yes, even to browse', 'Only if I bring dice', 'No, a nickname is enough'],
      'Enter as a guest, tap “Join”, pick an available nickname and confirm your table. Use the same browser to manage your seat and vote. An account lets you reserve your nickname, see your history and sign in on other devices.'],
    pl: ['Czy do gry potrzebuję konta?', ['Tak, nawet do przeglądania', 'Tylko jeśli przyniosę kości', 'Nie, wystarczy pseudonim'],
      'Wejdź jako gość, wybierz „Dołącz”, wpisz wolny pseudonim i potwierdź stół. Zarządzaj miejscem i głosuj w tej samej przeglądarce. Konto pozwala zarezerwować pseudonim, sprawdzić historię gier i logować się na innych urządzeniach.']
  },
  {
    correct: 0,
    es: ['¿Quién puede votar a qué jugamos?', ['Quienes se han apuntado a esa mesa', 'Solo quien trae el juego', 'Todo el mundo, incluso sin plaza'],
      'Abre la encuesta de tu mesa y toca el juego que prefieras. Los invitados también pueden votar. Si quien organiza la mesa permite varias opciones, puedes elegir más de una. Puedes cambiar el voto hasta que se cierre la encuesta.'],
    en: ['Who can vote on what to play?', ['Players with a seat at that table', 'Only the person bringing the game', 'Anyone, even without a seat'],
      'Open the poll at your table and tap the game you prefer. Guests can vote too. If the host allows multiple choices, pick as many as you like. You can change your vote until the poll closes.'],
    pl: ['Kto może głosować, w co zagramy?', ['Osoby zapisane przy tym stole', 'Tylko osoba, która przynosi grę', 'Każdy, nawet bez miejsca'],
      'Otwórz ankietę przy swoim stole i wybierz grę. Goście też mogą głosować. Jeśli gospodarz pozwala na kilka odpowiedzi, możesz wybrać więcej gier. Do zamknięcia ankiety możesz zmienić głos.']
  },
  {
    correct: 2,
    es: ['Al final no puedo ir. ¿Cómo libero mi plaza?', ['Cierro la pestaña', 'Cambio de apodo', 'Pulso «Salir de la mesa»'],
      'Abre el evento y pulsa «Salir de la mesa» cuanto antes para que otra persona pueda apuntarse. Si entraste como invitado y ya no tienes acceso al navegador original, avisa al organizador.'],
    en: ['I can’t make it. How do I free my seat?', ['Close the tab', 'Change my nickname', 'Tap “Leave table”'],
      'Open the event and tap “Leave table” as soon as possible so someone else can join. If you joined as a guest and can no longer use the original browser, let the organiser know.'],
    pl: ['Nie mogę przyjść. Jak zwolnić miejsce?', ['Zamknąć kartę', 'Zmienić pseudonim', 'Wybrać „Opuść stół”'],
      'Otwórz spotkanie i jak najszybciej wybierz „Opuść stół”, aby ktoś inny mógł dołączyć. Jeśli udało Ci się zapisać jako gość, ale nie masz już dostępu do tej przeglądarki, powiadom organizatora.']
  },
  {
    correct: 1,
    es: ['¿Cuándo puedo dar estrellas a la mesa y a los juegos?', ['Al reservar la plaza', 'Una vez terminado el evento', 'En cuanto alguien gana'],
      'Cuando pase la hora de cierre del evento en Wrocław, abre la mesa en la que participaste. Toca de una a cinco estrellas para valorar la mesa y, por separado, cada juego que jugaste. Los puntos de la partida se anotan aparte.'],
    en: ['When can I give the table and games stars?', ['When I book my seat', 'After the event ends', 'As soon as someone wins'],
      'Once the event end time in Wrocław has passed, open the table you played at. Tap one to five stars to rate the table and each game you played separately. Game scores are recorded separately.'],
    pl: ['Kiedy mogę ocenić stół i gry?', ['Przy rezerwacji miejsca', 'Po zakończeniu spotkania', 'Gdy tylko ktoś wygra'],
      'Po godzinie zakończenia spotkania według czasu we Wrocławiu otwórz swój stół. Przyznaj od jednej do pięciu gwiazdek osobno stołowi i każdej rozegranej grze. Punkty z partii zapisuje się oddzielnie.']
  },
  {
    correct: 0,
    es: ['Si pido anonimato al valorar un juego, ¿qué nombres se ocultan?', ['Todos los de esa valoración', 'Solo el mío', 'Todos los del evento'],
      'Basta con que lo pida una persona para ocultar los nombres y comentarios de todos los votos de esa valoración, incluidos los anteriores. Las estrellas cuentan igual. Puedes pedirlo por separado para la mesa o cada juego. Una vez guardado, no se puede deshacer.'],
    en: ['If I ask to rate a game anonymously, whose names are hidden?', ['Everyone’s for that rating', 'Just mine', 'Everyone’s at the event'],
      'One request hides everyone’s names and comments for that rating, including earlier votes. Stars still count. You can request anonymity separately for the table or each game. Once saved, this is permanent.'],
    pl: ['Proszę o anonimowość przy ocenie gry. Czyje nazwy znikną?', ['Wszystkich oceniających tę grę przy tym stole', 'Tylko moja', 'Wszystkich na spotkaniu'],
      'Wystarczy jedna prośba, aby ukryć nazwy i komentarze wszystkich osób dla tej oceny, także wcześniejsze. Gwiazdki nadal się liczą. Anonimowość dla stołu i każdej gry wybierasz osobno. Po zapisaniu nie można tego cofnąć.']
  },
  {
    correct: 2,
    es: ['¿Puedo salir del ranking sin perder mis estadísticas?', ['Hay que empezar de cero', 'Solo si aún no he ganado', 'Sí, puedo ocultarme y volver'],
      'En «Mi cuenta» o «Ranking» desactiva «Aparecer en el ranking del grupo». Tu historial personal sigue disponible. En las mesas de días anteriores los demás jugadores verán «Jugador privado». Puedes volver al ranking cuando quieras.'],
    en: ['Can I leave the ranking and keep my stats?', ['I have to start over', 'Only if I haven’t won yet', 'Yes, I can hide and come back'],
      'In “My account” or “Ranking”, switch off “Show me in the group ranking”. Your history stays available to you. Other players see “Private player” at tables from previous days. You can opt back in whenever you like.'],
    pl: ['Czy mogę zniknąć z rankingu i zachować statystyki?', ['Trzeba zacząć od zera', 'Tylko przed pierwszą wygraną', 'Tak, mogę się ukryć i wrócić'],
      'W sekcji „Moje konto” lub „Ranking” wyłącz opcję „Pokaż mnie w rankingu grupy”. Nadal masz dostęp do swojej historii. Przy stołach z poprzednich dni inni gracze zobaczą „Gracz prywatny”. Możesz wrócić do rankingu w każdej chwili.']
  },
  {
    correct: 1,
    es: ['¿Cuántos puntos de liga vale una victoria individual?', ['Los que marque el dado', 'Tres puntos', 'Cinco estrellas'],
      'En partidas competitivas, el primer puesto suma 3 puntos de liga, el segundo 2 y el tercero 1. Si varias personas empatan a puntos de liga, comparten puesto en el ranking y, si les corresponde, escalón en el podio.'],
    en: ['How many league points is a competitive win worth?', ['Whatever the dice say', 'Three points', 'Five stars'],
      'In competitive games, first place earns 3 league points, second earns 2 and third earns 1. Players tied on league points share their rank and, if they make the podium, the same step.'],
    pl: ['Ile punktów ligowych daje wygrana w rywalizacji?', ['Tyle, ile wypadnie na kości', 'Trzy punkty', 'Pięć gwiazdek'],
      'W grach rywalizacyjnych pierwsze miejsce daje 3 punkty ligowe, drugie 2, a trzecie 1. Gracze z taką samą liczbą punktów ligowych dzielą miejsce w rankingu i ewentualnie stopień podium.']
  },
  {
    correct: 0,
    es: ['¿Dónde le pongo un sombrero a mi meeple?', ['En «Mi meeple», desde mi perfil', 'En la ficha del juego', 'En la sombrerería de Wrocław'],
      'Abre el menú de tu perfil y elige «Mi meeple». Puedes cambiar el color, la cara y el accesorio, y añadir una pegatina con texto. Guarda el diseño para que tu ficha se luzca en la mesa. ¡El sombrero también es gratis!'],
    en: ['Where do I give my meeple a hat?', ['In “My meeple” in the profile menu', 'On the game page', 'At a hat shop in Wrocław'],
      'Open the profile menu and choose “My meeple”. Pick a colour, face and accessory, then add a sticker with your own text. Save your design to show it off at the table. Yes, the hat is free too!'],
    pl: ['Gdzie mogę założyć pionkowi kapelusz?', ['W menu profilu pod „Mój pionek”', 'W opisie gry', 'U kapelusznika we Wrocławiu'],
      'Otwórz menu profilu i wybierz „Mój pionek”. Wybierz kolor, minę i dodatek, a potem dodaj naklejkę z własnym tekstem. Zapisz wygląd, aby pokazać pionek przy stole. Kapelusz też jest za darmo!']
  }
]
