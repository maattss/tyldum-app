# Saldo rewrite plan

A React/TypeScript rewrite of the Laravel/Livewire app in `maattss/budget-app`, which
stays untouched as the reference implementation. One commit per phase, reviewed between
phases.

## Status — 2026-10-09

| Phase                  | State       | Commit                    |
| ---------------------- | ----------- | ------------------------- |
| 0. Scaffold            | Done        | `45a0bc0`                 |
| 1. Domain logic        | Done        | `373c874`                 |
| 2. Database and API    | Done, live  | `8e97512`                 |
| 3. Auth and shell      | Done, live  | `bcd0a49`                 |
| 4. Month screen        | Done, live  | `3e553f9`                 |
| 5. Assets              | Done, live  | `faf8fcd`                 |
| 6. Dashboard           | Done, live  | `63e3221`                 |
| 7. Deploy hardening    | Mostly done | `64136f4`                 |
| 8. Clerk → Better Auth | Done        | branch `feat/better-auth` |
| 9. Automatic estimates | Done, live  | `db6a3f1`                 |

182 unit tests passing (`npm test`), Playwright smoke test (`npm run e2e`); `npm run check`
and `npm run build` clean.

**Live:** https://saldo-budget.vercel.app. `saldo-web-two.vercel.app` redirects there.
Signed-out visitors get Saldo's own sign-in page (passkey, or email and password). Every
screen of the Laravel app is ported.

## Decisions

| Area       | Choice                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| Toolchain  | Vite+ (`vp`): Vite dev/build, Vitest, Oxlint, Oxfmt, type checks via `vp check`                               |
| App shape  | React SPA served as static files, plus one Vercel Function (`api/index.ts`) running a Hono app                |
| Routing    | React Router 8, pages lazy-loaded per route                                                                   |
| Data       | TanStack Query over a `hono/client` client typed by the server's `AppType`                                    |
| UI         | Tailwind v4, shadcn/ui (Radix), light/dark toggle                                                             |
| Charts     | shadcn charts (Recharts). Unrecorded months render as gaps, never as zero                                     |
| Database   | Neon Postgres via the Vercel Marketplace, Drizzle ORM and drizzle-kit migrations                              |
| Auth       | Better Auth in the Hono app: email + password and passkeys, sessions in an HttpOnly cookie, users in Postgres |
| Sign-up    | None. The one account is made with `npm run user:create`; the API refuses sign-up                             |
| Money      | Integer øre everywhere (`bigint` columns, `number` in TS), not decimals                                       |
| Validation | zod schemas in `src/lib/api/contract.ts`, shared by the SPA forms and the API                                 |
| Tests      | Vitest: domain logic as unit tests; API, repositories and Better Auth against PGlite. Playwright smoke test   |

The stack changed twice: phase 0 was first scaffolded with Next.js (`7b3b7fe`), replaced by
Vite+; and auth started on Clerk (phases 3–7), replaced by Better Auth because Mats did not
want a third party, Clerk's "Development mode" instance, or its verification emails landing
in spam.

## Layout

```
api/index.ts             the single Vercel Function; wires Better Auth and hands /api/* to Hono
server/app.ts            createApp({ database, authenticate, authHandler }): every route
server/auth.ts           Better Auth config, allowed origins, the session check
server/db/               Drizzle schema (app + auth), Neon client, generated SQL migrations
server/repositories/     every data access function, each taking userId
server/test/database.ts  PGlite test database, migrated with the production SQL
src/lib/domain/          year-month, asset-type, money, portfolio, history, cash-flow, chart
src/lib/api/             contract (zod), typed client, TanStack Query hooks
src/lib/auth-client.ts   Better Auth's browser client (with passkeys)
scripts/                 migrate (vercel-build), create-user, seed, demo data
e2e/                     Playwright smoke test
```

API routes (all but `/api/auth/*` require a signed-in user; another user's id answers 404):

| Method   | Path                             | Body                                     |
| -------- | -------------------------------- | ---------------------------------------- |
| GET/POST | `/api/auth/*`                    | Better Auth: sign-in, sign-out, passkeys |
| GET      | `/api/finances`                  |                                          |
| PUT      | `/api/finances/:year/:month`     | `{ incomeOre, spendingOre }`             |
| GET      | `/api/assets`                    | (assets with full value history)         |
| POST     | `/api/assets`                    | `{ name, type }`                         |
| PATCH    | `/api/assets/:id`                | `{ name, type }`                         |
| DELETE   | `/api/assets/:id`                |                                          |
| PUT      | `/api/asset-values/:year/:month` | `{ values: [{ assetId, ore \| null }] }` |

## Infrastructure

- **Vercel project** `saldo-web` in team `maattss-projects` (Hobby), functions in `fra1`.
  Canonical domain `saldo-budget.vercel.app` (`saldo.vercel.app` is taken); the old
  `saldo-web-two.vercel.app` alias redirects to it, since passkeys belong to one domain.
  A push to `main` deploys production, other branches deploy previews. Preview URLs sit
  behind Vercel Authentication; test them with `vercel curl <path> --deployment <url>`.
- **Neon** `saldo-db`, free plan, `fra1`. `DATABASE_URL` / `DATABASE_URL_UNPOOLED` are set
  for Production, Preview and Development, and pulled into `.env.local` (gitignored).
- **Auth env:** `BETTER_AUTH_SECRET` (all environments, generated, never printed) and
  `BETTER_AUTH_URL=https://saldo-budget.vercel.app` (Production). Without the secret the
  API fails closed: sign-in answers 503 and every data route 401.
- **Migrations** run in `vercel-build` through `scripts/migrate.ts`: always in production;
  in a preview only when its database host differs from `PRODUCTION_DATABASE_HOST` (set
  for Preview), i.e. once Neon preview branching gives it its own branch. Until then
  previews log "Skipping migrations", share production's data, and cannot sign in.

## Gotchas found so far

- **Imports need `.js` extensions** in anything the API imports. Vercel compiles function
  files one by one without bundling, so Node resolves imports at runtime.
  `tsconfig.server.json` (`module: nodenext`) makes a missing extension a type error.
- **Oxfmt rewrites backslash-u escapes into the invisible characters themselves**, even in
  Markdown. Write such characters as `String.fromCharCode(0x00a0)`.
- **`erasableSyntaxOnly` is on**, so no constructor parameter properties or enums in TS.
- **Better Auth switches off its origin and CSRF checks under a test runner.**
  `server/auth.ts` turns them on explicitly, so tests check what production does; a test
  fails if that line is removed.
- **Better Auth checks the origin only for requests that carry a cookie or an Origin
  header**, and blocks cross-site navigation logins via Fetch Metadata. By design.
- **Sign-in attempts are rate-limited in the database** (`auth_rate_limits`), because
  function instances share no memory.
- **The SPA must never import Node-only server code.** It imports `AppType`, so shared
  types live in files without Node imports (`server/db/database.ts`, `Authenticate` in
  `app.ts`).
- **A project's first Vercel deployment goes to production** even from `vercel deploy`.
- **`vercel dev` applies rewrites to Vite's module requests**, so the SPA rewrite skips
  paths with a file extension or a leading `@`. Local dev: `vercel dev` (API + SPA).
- **`vercel-build` runs twice per deploy** (static output and function); the second
  migration run is a no-op.
- **SSB publishes the house price index quarterly**, weeks after the quarter ends, so
  a home's estimate moves in quarterly steps and lags the market slightly.
- **`vercel integration add` drops agent skills into the repo** (`.claude/`, `.agents/`,
  `skills-lock.json`). Delete them unless wanted.

## Open items

- [x] **Account created** (2026-10-09): `tyldum@live.no`, with a passkey. A placeholder
      account from a mistyped first run and the Clerk-era test data were deleted on request.
- [x] **Clerk removed** (2026-10-09): application, integration and env vars deleted.
- [ ] **Preview databases (Mats)**: Vercel → saldo-web → Storage → saldo-db → Connect
      Project → Advanced Options → Deployments Configuration: turn on Preview (and
      Development, so local dev and `db:seed` stop using production), plus "Resource must
      be active before deployment". The build is already safe either way.
- [ ] **E2E test account**: `npm run user:create` a separate test account (ideally once
      the Development branch exists), put `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` in
      `.env.e2e`, run `npm run e2e`. The signed-in test is skipped until then.
- [ ] **Foreign key from data to users**: `user_id` on assets and monthly_finances has no
      FK to `auth_users`. No Clerk-era rows remain, so it can now be added, making a
      deleted account take its data with it.
- [ ] **Custom domain**: optional now that auth no longer needs one; it would only give a
      nicer address.

## Phases

### 0–6. Scaffold to dashboard — done

Vite+ SPA, domain logic in øre, Drizzle/Neon/Hono API, React Router shell, month screen,
assets list and detail, dashboard. See the commits listed under Status.

### 7. Deploy hardening — mostly done

- [x] Preview migrations guarded; they migrate their own branch once branching is on.
- [x] `npm run db:seed -- --email <account>`: 18 months of demo data, refuses accounts with data.
- [x] `npm run e2e`: signed-out checks; signed-in journey through the real sign-in form.
- [ ] Turn on Neon branching; create the E2E test account (see open items).

### 8. Clerk → Better Auth — done

- [x] Better Auth in the Hono app at `/api/auth/*`; tables in Postgres, written by hand
      from better-auth 1.7's model definitions.
- [x] Email + password (min 12 characters) and passkeys; no sign-up endpoint.
- [x] Own sign-in page (with passkey autofill), account page (passkeys, password change,
      sign out other devices), user menu in the sidebar.
- [x] Safe `?redirect=` after sign-in (no open redirect), tested.
- [x] `scripts/create-user.ts` creates the account and moves Clerk-era data.
- [x] Tests: real Better Auth against PGlite (sign-in, wrong password, no sign-up,
      foreign origin refused, throttling).
- [x] Merged to `main` and live; Clerk removed.
- [x] Account created; feat/better-auth merged and deleted; README and repo description added.

### 9. Automatic estimates — done

- [x] Homes follow SSB's price index for used homes (table 07221) by region and housing
      type; cars (or anything) lose a set share a year. Estimates start from the last
      recorded value, are computed when shown and never stored, and are labelled.
- [x] Car lookup by registration in Statens vegvesen's register (`VEGVESEN_API_KEY`).
- [x] SSB's index cached in `house_price_indexes`, refreshed by a daily Vercel cron
      (`/api/cron/house-price-index`, `CRON_SECRET`) or `npm run index:refresh`.
- [ ] Per-address or per-car market values would need paid APIs (Prognosesenteret,
      Eiendomsverdi; Bilpriser.no, car.info); not planned.

## Resuming

```bash
cd ~/Developer/saldo-web
npm install
vercel env pull .env.local --yes
npm test
npm run e2e        # signed-out checks; signed-in needs .env.e2e
vercel dev
```
