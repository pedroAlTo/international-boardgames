# Contributing · Cómo contribuir

Thanks for helping! / ¡Gracias por echar una mano!

1. Read the [Code of Conduct](CODE_OF_CONDUCT.md).
2. Open an issue describing the bug or idea before large changes.
3. Fork, create a branch, and open a pull request against `main`.

**Local setup**

```bash
npm install
npx netlify dev          # needs the Netlify CLI and a linked site with Netlify Database
```

Environment variables (Netlify → Project configuration → Environment variables):

- Admin access: give your account the `Main Admin` role in Netlify → Identity.
- `BGG_TOKEN`: optional, BoardGameGeek XML API token (register your own application at <https://boardgamegeek.com/applications>; never commit it).

**Guidelines**

- The front end is a single file, `public/index.html`, without a build step. Keep new UI strings in the three languages (es / en / pl) of the `DICT` object.
- Database changes go in a new file in `netlify/database/migrations/` (`YYYYMMDDHHMMSS_name.sql`). Never edit a migration that is already applied.
- Do not commit secrets, personal data or exported spreadsheets.
- BoardGameGeek data must be requested server-side, cached in the database and attributed with the "Powered by BGG" logo (see README).
