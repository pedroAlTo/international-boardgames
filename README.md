# 🎲 International BoardGames · Wrocław

Portal para organizar noches de juegos de mesa: eventos, mesas, plazas, peticiones de juegos, resultados, ranking y valoraciones. Funciona en español, inglés y polaco.

- **Frontend:** `public/index.html`, una sola página sin build.
- **API:** `netlify/functions/api.mjs` (Netlify Functions, ruta `/api/*`).
- **Base de datos:** Netlify Database (Postgres gestionado). El esquema y los datos del Excel del grupo están en `netlify/database/migrations/`.

Todo el mundo ve los mismos datos. Para apuntarse no hace falta cuenta, solo un apodo. Con una cuenta (email o Google) cada persona reserva su apodo, añade sus juegos y guarda sus estadísticas, privadas salvo que decida salir en el ranking.

## 📁 Estructura

| Ruta | Para qué sirve |
|---|---|
| `public/index.html` | La aplicación |
| `public/assets/` | Logos de eventos (p. ej. `bi-logo.svg`) |
| `public/vendor/identity.js` | `@netlify/identity` empaquetado para el navegador (`npm run vendor` lo regenera) |
| `netlify/functions/api.mjs` | API: datos, unirse/salir, peticiones, admin y BoardGameGeek |
| `netlify/database/migrations/` | Esquema, datos iniciales, cuentas y limpieza del catálogo |
| `netlify.toml` | Configuración de Netlify |
| `package.json` | Dependencia `@netlify/database` |

## 🚀 Publicar en Netlify

1. En Netlify: **Add new project → Import an existing project → GitHub** y elige este repositorio. Netlify lee el `netlify.toml`, así que no tienes que configurar nada más.
2. Antes del primer deploy (o justo después), ve a **Project configuration → Environment variables** y crea:
   - `ADMIN_PIN` → el PIN de organizador (obligatorio para crear y editar eventos).
   - `BGG_TOKEN` → token de BoardGameGeek (opcional, para la búsqueda de juegos).
3. **Deploys → Trigger deploy**. En el deploy, Netlify crea la base de datos y aplica la migración automáticamente.
4. Comparte la URL. La gente entra, pulsa **UNIRME**, escribe su apodo y elige mesa.

> Netlify Database solo está disponible en planes con créditos y consume créditos mientras está activa. Revisa tu plan en Netlify antes de publicar.

## 👤 Cuentas de usuario (Netlify Identity)

Actívalo una vez en Netlify:

1. **Project configuration → Identity → Enable Identity.**
2. **Registration preferences → Open** (cualquiera puede registrarse). Si prefieres solo invitados, elige *Invite only* e invita desde la misma pantalla.
3. **External providers → Add provider → Google** (las credenciales por defecto de Netlify sirven para empezar).
4. Deja activada la **confirmación por email**: al registrarse con email, la persona recibe un enlace y vuelve al portal con la sesión iniciada. Las plantillas de email se pueden personalizar en *Identity → Emails*.

Qué puede hacer cada uno:

| | Invitado | Con cuenta | Admin (PIN) |
|---|---|---|---|
| Apuntarse / salirse de una mesa | ✅ (desde su dispositivo) | ✅ (desde cualquiera) | ✅ cualquiera |
| Apodo reservado | — | ✅ | — |
| Añadir / editar juegos | — | Solo los suyos | Todos, y asignar dueño |
| Estadísticas | Públicas en el ranking | Privadas salvo que active el ranking | Ve todo para anotar resultados |
| Borrar estadísticas / cuenta | Pidiéndolo al admin | ✅ desde «Mi cuenta» | Puede liberar apodos |

- **Apodo reservado:** al elegir apodo, las partidas, valoraciones y juegos que ya existían con ese nombre como invitado se vinculan a la cuenta. Si alguien reserva el apodo de otra persona, el admin puede liberarlo en **Ajustes → Usuarios registrados**.
- **Dueño de un juego:** como admin, escribe en *Propietario* el apodo de un usuario registrado y el juego queda vinculado a su cuenta, así podrá editarlo.
- **Borrar estadísticas:** los resultados pasados se **anonimizan** (quedan como «Anónimo»), así las mesas y medallas de los demás no cambian.
- **Eliminar cuenta:** anonimiza los resultados, libera las plazas futuras, borra los juegos que añadió y elimina el usuario de Netlify Identity.
- **Privacidad:** la nota está en el pie de página y al registrarse. En la base de datos no se guardan emails, solo el id de Identity y el apodo.

## 🔑 Administración por roles

La administración va con las cuentas registradas (`users.role`):

| | Main Admin | Event Admin |
|---|---|---|
| Eventos: crear, mesas, jugadores, resultados | ✅ | ✅ |
| Editar o borrar un evento | Todos | Solo los que creó u organiza (las propuestas pendientes sí las puede retocar) |
| Peticiones de juegos y propuestas de noches | ✅ | ✅ |
| Catálogo de juegos y BGG | ✅ | ✅ |
| Campañas (añadir jugadores, borrar) | ✅ | ✅ |
| Configuración del portal y temas, locales | ✅ | — |
| Usuarios: roles y liberar apodos | ✅ | — |

- **Usuarios** (menú de usuario o Ajustes, solo Main Admin): lista con avatar, rol, **contraseña temporal** (se muestra una vez; al entrar hay que cambiarla), **bloquear** (ve y se apunta, pero no crea eventos, campañas ni juegos) y **banear** (no puede usar ninguna función salvo borrar su cuenta). A un Main Admin hay que quitarle el rol antes de bloquearlo.
- Los roles se asignan en **Usuarios** (solo Main Admin). Siempre tiene que quedar al menos un Main Admin.
- **Roles desde Netlify:** también vale poner el rol en Netlify → Identity → usuario → *Edit settings* → Roles (`Main Admin` o `Event Admin`). Se usa el más alto entre ese y el del portal. Tras cambiarlo, la persona tiene que cerrar sesión y volver a entrar.
- **Llave de emergencia:** el `ADMIN_PIN` ya no abre el modo admin. Con la sesión iniciada, menú de usuario → **Llave de emergencia** → PIN, y esa cuenta pasa a ser Main Admin. Sirve para el primer Main Admin o para recuperar el acceso. Los permisos se comprueban siempre en el servidor.

## 🔎 Búsqueda en BoardGameGeek

Desde otoño de 2025, la API XML de BoardGameGeek exige registrar la aplicación y usar un token.

1. Entra en <https://boardgamegeek.com/applications> con tu cuenta de BGG y registra la aplicación (uso no comercial).
2. Copia el token y guárdalo en Netlify como `BGG_TOKEN`.
3. En **Juegos → Añadir juego**, escribe el nombre y pulsa **Buscar**. Al elegir un resultado se rellenan los jugadores, la complejidad (peso de BGG), el año y la imagen.

Al elegir un resultado se guardan también la **portada**, la **descripción**, la **duración**, la **valoración media** y la **recomendación por número de jugadores** (votos *Best / Recommended / Not recommended* de BGG), que se muestran en la ficha del juego.

**Catálogo existente:** como admin, en *Juegos → Sincronizar con BGG*, el portal busca cada juego (primero por nombre exacto) y rellena todos esos datos. Al terminar muestra con qué ficha de BGG se ha emparejado cada juego; si alguno no cuadra, pulsa *Desvincular* o edítalo y elige el resultado correcto.

### Cumplimiento de las condiciones de la API de BGG

| Requisito de BGG | Cómo lo cumple el portal |
|---|---|
| Aplicación registrada y aprobada | Solicitud «BI board games meeting» en <https://boardgamegeek.com/applications> (uso **no comercial**) |
| Cabecera `Authorization: Bearer <token>` y token propio de la app | `BGG_TOKEN` solo vive en las variables de entorno de Netlify; nunca se sube al repositorio ni se pide a los usuarios |
| Llamadas desde servidor, no desde el navegador | Todas las peticiones a BGG salen de `netlify/functions/api.mjs`; el navegador nunca habla con la API |
| Cachear y pedir lo mínimo | Los datos se guardan en la base de datos (`bgg_at`) y las respuestas de BGG se cachean 6 h en memoria; la sincronización solo pide juegos sin datos o caducados, por lotes de 20 ids. Sin token no se hace ninguna llamada |
| Logo «Powered by BGG» enlazado a BoardGameGeek, legible | En el pie de página de todas las vistas, a 22 px de alto, enlazado a <https://boardgamegeek.com>. Sube el archivo oficial (lo descargas desde la página de BGG *Using the XML API*) a `public/assets/powered-by-bgg.svg`; mientras no esté, se muestra un distintivo de texto «Powered by BGG» con el mismo enlace |
| No ofrecer los datos a terceros | No hay ningún endpoint que reexponga datos de BGG para otras aplicaciones |
| Sin publicidad ni cobros | El portal es gratuito y sin anuncios |

Además, cada ficha enlaza a la página del juego en BGG y el formulario muestra «Datos: BoardGameGeek». Los datos de BGG no se usan para entrenar modelos de IA.

## 🎨 Tema de evento: Boehringer Ingelheim

- Al crear o editar un evento, en **Tema del evento** elige **Boehringer Ingelheim ★**.
- Si ese evento es en 3 días o menos, el portal entero cambia al tema (modo automático). El admin puede forzarlo en **Portal y temas → Manual**.
- Colores: Dark Green `#08312A` y Accent Green `#00E47C` (tokens en `THEMES` y en el bloque CSS `body[data-theme="bi"]` de `index.html`).
- **Logo:** sube tu archivo a `public/assets/bi-logo.svg`. Aparece en el banner, en la tarjeta del evento y en su ficha. Si usas PNG, cambia la propiedad `logo` del tema `bi` en `index.html`. Mientras no haya archivo, simplemente no se muestra.

## 🎲 Campañas de rol (rama `campaigns`)

Pestaña **Campañas**: partidas de un juego de rol del catálogo (tipo *rpg*) con un grupo fijo y sesiones cada 1–8 semanas.

- Crear y unirse exige cuenta con apodo. Quien la crea es el máster: edita, cancela o recupera fechas concretas, quita jugadores y la borra.
- **Visibilidad:** una campaña solo la ven su máster, sus jugadores y el admin. Si está activa, recluta y tiene plazas libres, la ve todo el mundo.
- La dirección libre (p. ej. una casa) solo la ven los inscritos; los demás ven el local si se eligió uno.
- Las sesiones canceladas no cuentan para el total de sesiones. En *Eventos* aparecen tus sesiones de los próximos 14 días.
- Tablas: `campaigns`, `campaign_players`, `campaign_skips` (migración `20261213140000_campaigns.sql`).

## 🗂️ Catálogo

La migración `20261210203000_catalog_cleanup.sql` deja el catálogo inicial así: los juegos de otros dueños siguen en el catálogo sin propietario; Betrayal, Karnak + expansiones y los que no tenían dueño (salvo Skull) pasan a Pedro, y se corrigen los nombres mal escritos.

## 💻 Desarrollo local

```bash
npm install
npm install -g netlify-cli
netlify link                 # vincula con tu proyecto de Netlify
netlify database migrations apply
ADMIN_PIN=1234 netlify dev   # http://localhost:8888
```

`netlify dev` arranca un Postgres local junto al servidor.

## 🗃️ Cambios en la base de datos

No edites una migración que ya esté desplegada: crea una nueva en `netlify/database/migrations/` (por ejemplo `20270115120000_add_algo.sql`). Se aplica sola en el siguiente deploy.

## 🔒 Seguridad y privacidad

- Solo se guardan apodos. Nunca correos ni teléfonos.
- Al apuntarte, tu dispositivo recibe un token privado. Solo con ese token (o siendo admin) puedes salirte de una mesa.
- Las operaciones de unirse son atómicas: dos personas no pueden ocupar la última plaza a la vez.
- Las acciones de admin exigen el PIN en cada petición.
- Las peticiones con sesión iniciada solo se aceptan desde el propio dominio (protección CSRF).

## 🌍 Código abierto

- **Licencia:** [MIT](LICENSE) para el código. Las ilustraciones propias (puerta, sello de Umbra Syndicate, lente), los logos de terceros y los datos e imágenes de BoardGameGeek **no** están cubiertos por la MIT (detalle al final de `LICENSE`).
- **Código de conducta:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), enlazado también en el pie del portal.
- **Contribuir:** [CONTRIBUTING.md](CONTRIBUTING.md).
- **Alojamiento:** [This site is powered by Netlify](https://www.netlify.com) — enlace visible en el pie de la página principal.

### Terceros

| Componente | Licencia |
|---|---|
| [SheetJS Community Edition](https://sheetjs.com) (`public/vendor/xlsx.mini.min.js`) | Apache-2.0 |
| [@netlify/identity](https://www.npmjs.com/package/@netlify/identity), `@netlify/database`, `@netlify/blobs` | MIT |
| Fuentes Figtree, Bricolage Grotesque y Cormorant Garamond (`public/fonts`, `public/hq`) | SIL Open Font License 1.1 |
| Datos e imágenes de juegos | © BoardGameGeek y sus editoriales, vía la API XML de BGG |

