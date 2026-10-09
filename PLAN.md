# Saldo rewrite plan

A React/TypeScript rewrite of the Laravel/Livewire app in `maattss/budget-app`, which
stays untouched as the reference implementation. One commit per phase, reviewed between
phases.

## Status — 2026-10-09

| Phase               | State       | Commit    |
| ------------------- | ----------- | --------- |
| 0. Scaffold         | Done        | `45a0bc0` |
| 1. Domain logic     | Done        | `373c874` |
| 2. Database and API | Done, live  | `8e97512` |
| 3. Auth and shell   | Done, live  | `bcd0a49` |
| 4. Month screen     | Done, live  | `3e553f9` |
| 5. Assets           | Done, live  | `faf8fcd` |
| 6. Dashboard        | Done, live  | `63e3221` |
| 7. Deploy hardening | Mostly done | `64136f4` |

132 unit tests passing (`npm test`), Playwright smoke test (`npm run e2e`); `npm run check` and `npm run build` clean.

**Live:** https://saldo-budget.vercel.app (also still https://saldo-web-two.vercel.app).
Signed-out visitors are sent to Clerk's sign-in. Signed in: every screen of the Laravel app is
ported (dashboard, month, assets list and detail).

## Decisions

| Area       | Choice                                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| Toolchain  | Vite+ (`vp`): Vite dev/build, Vitest, Oxlint, Oxfmt, type checks via `vp check`                            |
| App shape  | React SPA served as static files, plus one Vercel Function (`api/index.ts`) running a Hono app             |
| Routing    | Client-side router (chosen in phase 3)                                                                     |
| UI         | Tailwind v4, shadcn/ui (Radix), light/dark toggle                                                          |
| Charts     | shadcn charts (Recharts). Unrecorded months render as gaps, never as zero                                  |
| Database   | Neon Postgres via the Vercel Marketplace, Drizzle ORM and drizzle-kit migrations                           |
| Auth       | Clerk via the Vercel Marketplace, sign-ups restricted. The API verifies the Clerk session on every request |
| Money      | Integer øre everywhere (`bigint` columns, `number` in TS), not decimals                                    |
| Validation | zod schemas in `src/lib/api/contract.ts`, shared by the SPA forms and the API                              |
| Tests      | Vitest. Domain logic as plain unit tests; API and repositories against PGlite (in-memory Postgres)         |
| Data       | No import from the Laravel app; a seed script will provide demo data                                       |

The stack changed once: phase 0 was first scaffolded with Next.js (`7b3b7fe`), then
replaced by Vite+ at Mats's request.

## Layout

```
api/index.ts            the single Vercel Function; hands every /api/* request to Hono
server/app.ts           createApp({ database, authenticate }): every route, auth middleware, 422s
server/auth.ts          Clerk session verification (fails closed without CLERK_SECRET_KEY)
server/db/              Drizzle schema, Neon client, generated SQL migrations
server/repositories/    every data access function, each taking userId
server/test/database.ts PGlite test database, migrated with the production SQL
src/lib/domain/         year-month, asset-type, money, portfolio, chart: pure TS, no React
src/lib/api/contract.ts zod request schemas and response types shared with the SPA
```

API routes (all require a signed-in user; another user's id answers 404):

| Method | Path                             | Body                                     |
| ------ | -------------------------------- | ---------------------------------------- |
| GET    | `/api/finances`                  |                                          |
| PUT    | `/api/finances/:year/:month`     | `{ incomeOre, spendingOre }`             |
| GET    | `/api/assets`                    | (assets with full value history)         |
| POST   | `/api/assets`                    | `{ name, type }`                         |
| PATCH  | `/api/assets/:id`                | `{ name, type }`                         |
| DELETE | `/api/assets/:id`                |                                          |
| PUT    | `/api/asset-values/:year/:month` | `{ values: [{ assetId, ore \| null }] }` |

## Infrastructure

- **Vercel project** `saldo-web` in team `maattss-projects` (Hobby), functions in `fra1`.
  Domains: `saldo-budget.vercel.app` (primary; `saldo.vercel.app` is taken) and
  `saldo-web-two.vercel.app`.
  Connected to GitHub: a push to `main` deploys production, other branches deploy
  previews. Preview URLs sit behind Vercel Authentication; test them with
  `vercel curl <path> --deployment <url>`.
- **Neon** `saldo-db`, free plan, `fra1`. `DATABASE_URL` / `DATABASE_URL_UNPOOLED` are set
  for Production, Preview and Development, and pulled into `.env.local` (gitignored).
- **Migrations** run in `vercel-build` through `scripts/migrate.ts`: always in production;
  in a preview only when its database host differs from `PRODUCTION_DATABASE_HOST` (set
  for Preview), i.e. once Neon preview branching gives it its own branch. Until then
  previews log "Skipping migrations" and share production's data.

## Gotchas found so far

- **Imports need `.js` extensions** (`import { x } from "./money.js"`). Vercel compiles
  function files one by one without bundling, so Node resolves imports at runtime; an
  extensionless import crashed the first deploy. `tsconfig.server.json` (`module: nodenext`)
  makes a missing extension a type error for everything under `api/` and `server/`.
- **Oxfmt rewrites ` `-style escapes into invisible characters.** Write such
  characters as `String.fromCharCode(0x00a0)`.
- **`erasableSyntaxOnly` is on**, so no constructor parameter properties or enums in TS.
- **A project's first Vercel deployment goes to production** even from `vercel deploy`.
- **`vercel dev` applies rewrites to Vite's module requests**, so the SPA rewrite skips
  paths with a file extension or a leading `@`. Local dev: `vercel dev` (API + SPA).
- **Clerk's `<RedirectToSignIn>` nests its return URL under StrictMode**; the layout
  uses a router `<Navigate>` instead.
- **Pages are lazy-loaded per route** (`src/router.tsx`) so Recharts stays out of the
  sign-in bundle.
- **The Clerk key is `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`** (Marketplace naming); Vite
  exposes it through `envPrefix`.
- **`vercel-build` runs twice per deploy** (static output and function); the second
  migration run is a no-op.

## Open items

- [x] **Marketplace agent skills** that `vercel integration add` dropped into the repo were
      deleted at Mats's request. Expect them again after any future `integration add`.
- [ ] **Preview databases (Mats)**: Vercel → saldo-web → Storage → saldo-db → Connect
      Project → Advanced Options → Deployments Configuration: turn on Preview (and
      Development, so local dev and `db:seed` stop using production), plus "Resource must
      be active before deployment". The build is already safe either way.
- [ ] **E2E test user (Mats)**: create a Clerk user with a `+clerk_test` email, put
      `E2E_USER_EMAIL=...` in `.env.e2e`, run `npm run e2e`. The signed-in test is skipped
      until then.
- [x] **`CLERK_AUTHORIZED_PARTIES`** is both production origins, comma-separated, in Production
      (unset in Preview/Development, whose origins vary).
- [x] **Close sign-ups**: done by Mats on 2026-10-09.
- [ ] **Clerk app name** shows as "saldo-auth" on the sign-in card; rename to "Saldo".
- [ ] **Verification emails land in spam**: a Clerk development instance sends from
      Clerk's shared domain. Fixed by the production instance below (mail from Saldo's own
      domain, with SPF/DKIM). Until then: Google sign-in avoids email codes.
- [ ] **Clerk production instance**: the integration made a development instance
      (`pk_test_`, "Development mode" label). A production instance needs a domain Mats
      owns. Phase 7.
- [ ] **Orphaned rows**: there is no users table, so deleting a user in Clerk leaves their
      rows behind. Acceptable for a single user; a Clerk `user.deleted` webhook would fix it.

## Remaining phases

### 3. Auth and shell — done

- Add Clerk from the Marketplace (`vercel integration add clerk`). Expect a terms page in
  the browser again. Restrict sign-ups to Mats only (restricted mode or an allowlist).
- `@clerk/clerk-react` in the SPA: sign-in screen, signed-out redirect, user button.
  `<UserProfile />` replaces the Laravel settings pages (profile, password, 2FA, passkeys,
  delete account).
- Pick the client-side router (React Router in data mode or TanStack Router) and wire
  routes: `/` → `/dashboard`, `/month`, `/assets`, `/assets/:id`.
- Typed API client with `hc<AppType>` from `hono/client`, sending the Clerk session token,
  plus a data-fetching layer (TanStack Query or the router's loaders).
- shadcn sidebar layout, light/dark toggle, Saldo mark in the header.
- Set `CLERK_AUTHORIZED_PARTIES`; verify a signed-in request gets 200 from the live API.

### 4. Month screen — done

- `?year=&month=` in the URL, validated with `isRealMonth`, previous/next buttons.
- Cash flow form (income, spending, derived savings) → `PUT /api/finances/:year/:month`.
- One field per asset, grouped owned/owed with totals → `PUT /api/asset-values/...`.
  Prefill from `recordedValueIn`, never the carried-forward value. Blank deletes.
- Thousands grouping while typing; `parseKroner` before sending; 422 messages per field.

### 5. Assets — done

- List grouped owned/owed, current value via `valueAt`, sparkline per row, totals.
- Add form, edit dialog (rename, re-type), delete with `AlertDialog`.
- Detail page: value history chart and a table of recorded values with month-on-month change.
- Per-type icons (lucide) and badge colours.

### 6. Dashboard — done

- Tiles: net worth with latest change, this month's income/spending/savings vs last month.
- Net worth area chart over 12 months (gaps for unrecorded months), income & spending
  columns, allocation bar from `Portfolio.allocation`, owned/owed lists, recent six months.
- Port the remaining feature tests (dashboard isolation, carry-forward on screen).

### 7. Deploy hardening — mostly done

- [x] Preview migrations guarded; they migrate their own branch once branching is on.
- [x] `npm run db:seed -- --user <clerk id>`: 18 months of demo data, refuses users with data.
- [x] `npm run e2e`: signed-out checks; signed-in journey with a Clerk test user.
- [ ] Turn on Neon branching; create the E2E test user (both Mats, see open items).
- [ ] Custom domain + Clerk production instance (deferred until Mats has a domain).

## Resuming

```bash
cd ~/Developer/saldo-web
npm install
vercel env pull .env.local --yes
npm test
npm run e2e        # signed-out checks; signed-in needs .env.e2e
vercel dev
```
