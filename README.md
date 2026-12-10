# Merkado PH

The website for Merkado PH, a Filipino community marketplace in Sweden.
Live at **[merkadoph.se](https://merkadoph.se)**.

It brings together a shop, a blog, events, a community bulletin board,
promotions, press, services and Kwentong Sari-Sari, a space for community stories.

> Curious how it was built? Read the [case study](https://merkadoph.se/case-study).

## Status

Live in production since November 2026 and actively developed.
Changes ship in tested releases.

## Tech stack

- **Framework:** Next.js (App Router) with React and TypeScript
- **Styling:** Tailwind CSS
- **Hosting:** Cloudflare Workers, through the OpenNext adapter
- **Database and auth:** Supabase (Postgres with Row Level Security)
- **Media storage:** Cloudflare R2
- **Testing:** Playwright (end-to-end, accessibility and unit tests)
- **CI:** GitHub Actions

## Project structure

```
src/
  app/          Pages and routes
  components/   Reusable UI components
  lib/          Shared helpers and data access
  server/       Server-only code
supabase/       Database migrations
public/         Static files
scripts/        One-off maintenance and migration scripts
tests/          Playwright tests
docs/           Project documentation
```

## Run it locally

You need Node.js and your own Supabase project.

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in your own values.
3. Start the dev server: `npm run dev`, then open http://localhost:3000.

To preview on the Cloudflare Workers runtime: `npm run preview`.

## License

All rights reserved. The code is public to read; please ask before reusing it.
