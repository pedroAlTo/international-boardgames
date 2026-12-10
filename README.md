# 🎲 International BoardGames · Wrocław

Portal para organizar noches de juegos de mesa: eventos, mesas, plazas, peticiones de juegos, resultados, ranking y valoraciones. Funciona en español, inglés y polaco.

- **Frontend:** `public/index.html`, una sola página sin build.
- **API:** `netlify/functions/api.mjs` (Netlify Functions, ruta `/api/*`).
- **Base de datos:** Netlify Database (Postgres gestionado). El esquema y los datos del Excel del grupo están en `netlify/database/migrations/`.

Todo el mundo ve los mismos datos. Para apuntarse no hace falta cuenta, solo un apodo.

## 📁 Estructura

| Ruta | Para qué sirve |
|---|---|
| `public/index.html` | La aplicación |
| `public/assets/` | Logos de eventos (p. ej. `bi-logo.svg`) |
| `netlify/functions/api.mjs` | API: datos, unirse/salir, peticiones, admin y BoardGameGeek |
| `netlify/database/migrations/` | Esquema + datos del Excel (29 juegos, 4 lugares, 3 noches de mayo 2024) |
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

## 🔑 Modo organizador

En el menú de usuario (arriba a la derecha) → **Entrar como admin** e introduce el `ADMIN_PIN`. El PIN se comprueba en el servidor y no se guarda en la base de datos. Para cambiarlo, edita la variable en Netlify y vuelve a desplegar.

## 🔎 Búsqueda en BoardGameGeek

Desde otoño de 2025, la API XML de BoardGameGeek exige registrar la aplicación y usar un token.

1. Entra en <https://boardgamegeek.com/applications> con tu cuenta de BGG y registra la aplicación (uso no comercial).
2. Copia el token y guárdalo en Netlify como `BGG_TOKEN`.
3. En **Juegos → Añadir juego**, escribe el nombre y pulsa **Buscar**. Al elegir un resultado se rellenan los jugadores, la complejidad (peso de BGG), el año y la imagen.

Las condiciones de BGG piden citar la fuente: el formulario ya muestra "Datos: BoardGameGeek" y cada ficha enlaza a la página del juego en BGG.

## 🎨 Tema de evento: Boehringer Ingelheim

- Al crear o editar un evento, en **Tema del evento** elige **Boehringer Ingelheim ★**.
- Si ese evento es en 3 días o menos, el portal entero cambia al tema (modo automático). El admin puede forzarlo en **Portal y temas → Manual**.
- Colores: Dark Green `#08312A` y Accent Green `#00E47C` (tokens en `THEMES` y en el bloque CSS `body[data-theme="bi"]` de `index.html`).
- **Logo:** sube tu archivo a `public/assets/bi-logo.svg`. Aparece en el banner, en la tarjeta del evento y en su ficha. Si usas PNG, cambia la propiedad `logo` del tema `bi` en `index.html`. Mientras no haya archivo, simplemente no se muestra.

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
