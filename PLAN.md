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
| 4. Month screen     | **Next**    |           |
| 5. Assets           | Not started |           |
| 6. Dashboard        | Not started |           |
| 7. Deploy hardening | Not started |           |

82 tests passing (`npm test`); `npm run check` and `npm run build` clean.

**Live:** https://saldo-web-two.vercel.app. Signed-out visitors are sent to Clerk's
sign-in; signed in, the sidebar shell shows placeholder pages for phases 4–6, and the
dashboard placeholder reads asset and month counts from the API.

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
  Connected to GitHub: a push to `main` deploys production, other branches deploy
  previews. Preview URLs sit behind Vercel Authentication; test them with
  `vercel curl <path> --deployment <url>`.
- **Neon** `saldo-db`, free plan, `fra1`. `DATABASE_URL` / `DATABASE_URL_UNPOOLED` are set
  for Production, Preview and Development, and pulled into `.env.local` (gitignored).
- **Migrations** run in `vercel-build`, and only when `VERCEL_ENV=production`, because
  previews currently share the production database.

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
- **The Clerk key is `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`** (Marketplace naming); Vite
  exposes it through `envPrefix`.
- **`vercel-build` runs twice per deploy** (static output and function); the second
  migration run is a no-op.

## Open items

- [ ] **Marketplace agent skills**: `vercel integration add` for Neon and Clerk installed
      eight skills into `.claude/`, `.agents/` and `skills-lock.json`. Untracked and unused;
      the Clerk ones are Next.js templates that fail `vp check`. Keep or delete?
- [ ] **Preview databases**: turn on Neon preview branching (Vercel dashboard → Storage →
      saldo-db) so previews stop sharing production data, then let previews migrate their
      own branch. Phase 7.
- [x] **`CLERK_AUTHORIZED_PARTIES`** is `https://saldo-web-two.vercel.app` in Production
      (unset in Preview/Development, whose origins vary).
- [ ] **Close sign-ups**: Mats signs up once, then sets Clerk's sign-up mode to Restricted.
- [ ] **Clerk app name** shows as "saldo-auth" on the sign-in card; rename to "Saldo".
- [ ] **Clerk production instance**: the integration made a development instance
      (`pk_test_`, "Development mode" label). A production instance needs a domain Mats
      owns. Phase 7.
- [ ] **Orphaned rows**: there is no users table, so deleting a user in Clerk leaves their
      rows behind. Acceptable for a single user; a Clerk `user.deleted` webhook would fix it.

## Remaining phases

### 3. Auth and shell — next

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

### 4. Month screen

- `?year=&month=` in the URL, validated with `isRealMonth`, previous/next buttons.
- Cash flow form (income, spending, derived savings) → `PUT /api/finances/:year/:month`.
- One field per asset, grouped owned/owed with totals → `PUT /api/asset-values/...`.
  Prefill from `recordedValueIn`, never the carried-forward value. Blank deletes.
- Thousands grouping while typing; `parseKroner` before sending; 422 messages per field.

### 5. Assets

- List grouped owned/owed, current value via `valueAt`, sparkline per row, totals.
- Add form, edit dialog (rename, re-type), delete with `AlertDialog`.
- Detail page: value history chart and a table of recorded values with month-on-month change.
- Per-type icons (lucide) and badge colours.

### 6. Dashboard

- Tiles: net worth with latest change, this month's income/spending/savings vs last month.
- Net worth area chart over 12 months (gaps for unrecorded months), income & spending
  columns, allocation bar from `Portfolio.allocation`, owned/owed lists, recent six months.
- Port the remaining feature tests (dashboard isolation, carry-forward on screen).

### 7. Deploy hardening

- Neon preview branching; migrate previews against their own branch.
- Seed script with demo data.
- Playwright smoke test (sign in, record a month, see it on the dashboard).
- Custom domain if wanted.

## Resuming

```bash
cd ~/Developer/saldo-web
npm install
vercel env pull .env.local --yes
npm test
vercel dev
```
