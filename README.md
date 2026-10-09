# Saldo

A personal budget app: monthly income and spending, and what you own and owe, with net
worth over time.

Live at **https://saldo-budget.vercel.app** (single user, no sign-up).

## A rewrite of `budget-app`

Saldo is a TypeScript rewrite of [maattss/budget-app](https://github.com/maattss/budget-app),
which was built with Laravel 13, Livewire 4 and MySQL as a way to learn that stack. That repo
is unchanged and stays the reference implementation; this one ports every screen and rule of
it to a React SPA with a serverless API on Vercel.

What carried over unchanged in behaviour:

- **Cash flow per month**: income and spending, with savings derived.
- **Assets and liabilities** of nine fixed types, valued by hand per month.
- **Carry-forward**: a value recorded in March still counts in August; nothing is
  back-filled before an asset's first value.
- **Net worth** = what you own − what you owe, and allowed to go negative.
- **Gaps are not zeros**: a month with nothing recorded shows as a gap in a chart, never
  as a drop to zero.

What changed in the rewrite:

|         | budget-app (Laravel)                     | Saldo                                                        |
| ------- | ---------------------------------------- | ------------------------------------------------------------ |
| UI      | Livewire components, Flux UI, Blade      | React 19 SPA, shadcn/ui, Tailwind v4                         |
| Server  | Laravel controllers and Livewire actions | One Vercel Function running a Hono app                       |
| Data    | MySQL, Eloquent, decimals                | Neon Postgres, Drizzle, integer øre                          |
| Auth    | Fortify (password, 2FA, passkeys)        | Better Auth (password, passkeys)                             |
| Charts  | Hand-rolled SVG                          | Recharts via shadcn charts                                   |
| Tests   | Pest                                     | Vitest (with PGlite as an in-memory Postgres) and Playwright |
| Tooling | Composer, Pint, PHPStan                  | Vite+ (`vp`): Vite, Vitest, Oxlint, Oxfmt                    |

## Stack

- **Frontend:** React 19, TypeScript, React Router 8, TanStack Query, shadcn/ui, Tailwind v4,
  Recharts.
- **API:** Hono in a single Vercel Function (`api/index.ts`), typed end to end with
  `hono/client`, request bodies validated with zod schemas shared with the frontend.
- **Database:** Neon Postgres (Vercel Marketplace) with Drizzle ORM and drizzle-kit
  migrations, applied on production deploys.
- **Auth:** Better Auth with email + password and passkeys; sessions in an HttpOnly cookie,
  sign-in attempts rate-limited in the database.

## Getting started

Requires Node 24+ and the [Vercel CLI](https://vercel.com/docs/cli), with access to the
`saldo-web` Vercel project.

```bash
npm install
vercel env pull .env.local --yes   # database URL and auth secret
vercel dev                         # SPA and API together on http://localhost:5199
```

There is no sign-up. Create an account from the command line; it asks for the password
without echoing it:

```bash
npm run user:create -- --email you@example.com --name "Your Name"
```

## Scripts

| Command                        | What it does                                                     |
| ------------------------------ | ---------------------------------------------------------------- |
| `vercel dev`                   | Run the app locally (Vite + the API function)                    |
| `npm test`                     | Unit and integration tests (Vitest; API and auth against PGlite) |
| `npm run check`                | Format, lint and type check (Vite+)                              |
| `npm run build`                | Type check and build the SPA                                     |
| `npm run e2e`                  | Playwright smoke test; the signed-in part needs `.env.e2e`       |
| `npm run db:generate`          | Generate a migration after changing `server/db/*schema.ts`       |
| `npm run db:migrate`           | Apply migrations to the database in `.env.local`                 |
| `npm run db:seed -- --email …` | Fill an empty account with 18 months of demo data                |
| `npm run user:create -- …`     | Create an account                                                |

## Project layout

```
api/index.ts        the Vercel Function: wires Better Auth and the Hono app
server/             routes (app.ts), auth, Drizzle schema and migrations, repositories
src/lib/domain/     pure business logic: money, months, portfolio, history, charts
src/lib/api/        zod contract, typed API client, TanStack Query hooks
src/pages/          dashboard, month, assets, asset detail, account, sign-in
scripts/            migrations on deploy, account creation, demo data
e2e/                Playwright smoke test
```

## Deployment

Pushing to `main` deploys to production on Vercel; other branches get preview deployments.
Migrations run during the production build. See [PLAN.md](PLAN.md) for the full history of
the rewrite, the decisions behind it, the pitfalls found along the way, and open items.
