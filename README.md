# Tyldum Space

A personal all-in-one app, organised as modules:

- **Budget**: monthly income and spending, what you own and owe, and net worth over time.
- **Training** (coming): an AI-generated program, workouts, check-ins and a coach, ported
  from [maattss/train-smart](https://github.com/maattss/train-smart).
- **Golf** (coming): drills, a fault finder, swing video analysis and an AI swing coach.

Single user, no sign-up, in English and Norwegian, built to be used on a phone.

## Where it comes from

Tyldum Space started as a clone of [maattss/saldo-web](https://github.com/maattss/saldo-web)
(Saldo, itself a TypeScript rewrite of the Laravel `budget-app`), with its history kept.
Saldo's screens became the budget module; the stack is Saldo's.

## Stack

- **Frontend:** React 19, TypeScript, React Router 8, TanStack Query, shadcn/ui, Tailwind v4,
  Recharts.
- **API:** Hono in a single Vercel Function (`api/index.ts`), typed end to end with
  `hono/client`, request bodies validated with zod schemas shared with the frontend.
- **Database:** Neon Postgres (Vercel Marketplace) with Drizzle ORM and drizzle-kit
  migrations, applied on production deploys.
- **Auth:** Better Auth with email + password and passkeys; sessions in an HttpOnly cookie,
  sign-in attempts rate-limited in the database.
- **Languages:** English and Norwegian Bokmål; copy lives next to the code as `{ en, no }`.

## Getting started

Requires Node 24+ and the [Vercel CLI](https://vercel.com/docs/cli), with access to the
`tyldum-os` Vercel project.

```bash
npm install
vercel env pull .env.local --yes   # database URL and auth secret
vercel dev --listen 5299           # SPA and API together on http://localhost:5299
```

There is no sign-up. Create an account from the command line; it asks for the password
without echoing it:

```bash
npm run user:create -- --email you@example.com --name "Your Name"
```

## Scripts

| Command                        | What it does                                                     |
| ------------------------------ | ---------------------------------------------------------------- |
| `vercel dev --listen 5299`     | Run the app locally (Vite + the API function)                    |
| `npm test`                     | Unit and integration tests (Vitest; API and auth against PGlite) |
| `npm run check`                | Format, lint and type check (Vite+)                              |
| `npm run build`                | Type check and build the SPA                                     |
| `npm run e2e`                  | Playwright smoke test; the signed-in part needs `.env.e2e`       |
| `npm run db:generate`          | Generate a migration after changing a schema file                |
| `npm run db:migrate`           | Apply migrations to the database in `.env.local`                 |
| `npm run db:seed -- --email …` | Fill an empty account with 18 months of demo budget data         |
| `npm run user:create -- …`     | Create an account                                                |

## Project layout

```
api/index.ts               the Vercel Function: wires Better Auth and the Hono app
server/app.ts              the API shell: auth, session check, each module's routes
server/modules/<module>/   a module's routes, Drizzle schema, repositories, integrations
server/db/                 Neon client, schema index, generated SQL migrations
src/modules/<module>/      a module's definition (module.ts), pages, components, domain
                           logic, zod contract and TanStack Query hooks
src/modules/index.ts       the list of modules the shell is built from
src/components/            the shell: layout, sidebar, phone tab bar, shadcn/ui
src/lib/i18n/              locale, language switch, the shell's copy
src/pages/                 home, account, sign-in
scripts/                   migrations on deploy, account creation, demo data
e2e/                       Playwright smoke test
```

## Adding a module

1. Server: `server/modules/<id>/schema.ts` (export it from `server/db/schema.ts`),
   repositories taking `userId`, and a `routes.ts` mounted in `server/app.ts` under
   `/api/<id>`.
2. Frontend: `src/modules/<id>/module.ts` describing its name, icon, pages and routes, and
   add it to `src/modules/index.ts`. Navigation, the home page card and the phone tab come
   from that definition.

## Deployment

Pushing to `main` deploys to production on Vercel; other branches get preview deployments.
Migrations run during the production build. See [PLAN.md](PLAN.md) for the plan, the
decisions behind it and open items.
