# tyldum.app

A personal all-in-one app for budget, training, golf and to-dos, built as modules on one
shell. It is made for one person and used every day on a phone. The code is public to read
and borrow from; it is not a product, there is no sign-up, and issues and pull requests
from outside are not expected.

## What it does

- **Budget**: assets and liabilities with monthly values and an ownership share, values
  that keep themselves up to date (SSB's house price index, Statens vegvesen for the car,
  stock and fund accounts priced from their trades and the day's closes), fixed income
  and costs, loans split into interest and principal, the month's budget against actual,
  a rental flat with its result and tax, and net worth over time.
- **Training**: programs as a rotation of sessions, the next session with suggested
  weights from a progression rule and the gym's weight stacks, a set-by-set logger with a
  rest timer that keeps sets on the phone until they are saved, and an AI coach that
  remembers, can change a session or the program, and reviews every finished workout.
  Started as a port of [maattss/train-smart](https://github.com/maattss/train-smart).
- **Golf**: a fault finder (slice, hook, fat, thin, shank, three-putts) with causes and
  drills, the bag with carries and gaps, and swing videos read for their phases with an
  AI swing coach.
- **Huskeliste**: a to-do list; the first open ones show on home.

Home shows a card per module. Any module can be hidden from the menu, the tab bar and home
on the account page, and some start hidden.

## Worth a look

Some parts that may be useful outside this app:

- **Modules as data.** A module is one definition (`src/modules/<id>/module.ts`): name,
  icon, pages, routes, a home card and what to fetch ahead. The menu, the phone's tab bar
  and home are built from the list in `src/modules/index.ts`.
- **Typed end to end.** One Hono app in a single Vercel Function, called from React through
  `hono/client`; request bodies are zod schemas shared by both sides.
- **Instant start, also offline.** A service worker keeps each deploy on the phone, and
  the last API answers are kept in IndexedDB for a week, dropped when the API changes
  (`scripts/data-version.ts`). A change made offline waits while the app is open and is sent
  when the connection is back.
- **An AI coach with memory.** The training coach (`server/modules/training/ai/`) streams
  its answers, rewrites its memory after every workout and conversation, and can propose
  changes to today's session or the program as structured data the app shows for approval.
- **Tests against a real Postgres.** API and auth tests run against PGlite, Postgres in
  WebAssembly, with the real migrations. Every pull request gets its own Neon database
  branch and preview deployment.

## Stack

- **Frontend:** React 19, TypeScript, React Router 8, TanStack Query, shadcn/ui, Tailwind v4,
  Recharts, vite-plugin-pwa.
- **API:** Hono in one Vercel Function (`api/index.ts`), zod validation.
- **Database:** Neon Postgres with Drizzle ORM; drizzle-kit migrations run on production
  deploys.
- **Auth:** Better Auth with email and password and passkeys; sessions in an HttpOnly
  cookie, sign-in attempts rate-limited in the database.
- **AI:** the AI SDK through Vercel AI Gateway.
- **Tooling:** Vite+ (`vp`) for building, formatting, linting and Vitest; Playwright for
  end-to-end tests.
- **Languages:** English and Norwegian Bokmål; copy lives next to the code as `{ en, no }`.

## Running it

Requires Node 24+. The app runs on Vercel, and `vercel dev` serves the SPA and the API
together.

```bash
npm install
cp .env.example .env.local   # or `vercel env pull .env.local --yes` with access to the project
npm run db:migrate
vercel dev --listen 5299     # http://localhost:5299
```

`.env.example` lists what is needed: a Postgres URL (Neon), a Better Auth secret, and an AI
Gateway key for the coaches. The car lookup and the cron jobs are optional.

There is no sign-up. Create an account from the command line; it asks for the password
without echoing it:

```bash
npm run user:create -- --email you@example.com --name "Your Name"
```

## Scripts

| Command                      | What it does                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `vercel dev --listen 5299`   | Run the app locally (Vite and the API function)                                                   |
| `npm test`                   | Unit and integration tests (Vitest; API and auth against PGlite)                                  |
| `npm run check`              | Format, lint and type check                                                                       |
| `npm run build`              | Type check and build the SPA                                                                      |
| `npm run e2e`                | Playwright tests; the signed-in part needs `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` in `.env.e2e` |
| `npm run db:generate`        | Generate a migration after changing a schema file                                                 |
| `npm run db:migrate`         | Apply migrations to the database in `.env.local`                                                  |
| `npm run user:create -- …`   | Create an account                                                                                 |
| `npm run training:load -- …` | Load a program from `src/modules/training/programs` into an account (dry run unless `--apply`)    |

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
src/lib/                   i18n, the service worker, kept answers, hidden modules
src/pages/                 home, account, sign-in
scripts/                   migrations on deploy, account creation, program loading
e2e/                       Playwright tests: sign-in, passkeys and a flow per module
```

## Adding a module

1. Server: `server/modules/<id>/schema.ts` (export it from `server/db/schema.ts`),
   repositories taking `userId`, and a `routes.ts` mounted in `server/app.ts` under
   `/api/<id>`. Every query is scoped to the signed-in user.
2. Frontend: `src/modules/<id>/module.ts` with its name, icon, pages and routes, added to
   `src/modules/index.ts`. Navigation, the home card and the phone tab come from that
   definition.

## Deployment

Pushing to `main` deploys to production on Vercel; every other branch gets a preview with a
Neon branch of its own, removed again when the branch goes (`.github/workflows`). Migrations
run during the production build. [PLAN.md](PLAN.md) holds the plan, the decisions behind it
and what is left.

## Where it comes from

tyldum.app started as a clone of [maattss/saldo-web](https://github.com/maattss/saldo-web)
(Saldo, itself a TypeScript rewrite of the Laravel `budget-app`), with its history kept.
Saldo's screens became the budget module, and the stack is Saldo's.
