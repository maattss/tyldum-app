# Tyldum OS plan

One personal app for budget, training and golf, built as modules on Saldo's stack. One
commit per phase, reviewed between phases.

## Status — 2026-10-09

| Phase                        | State       |
| ---------------------------- | ----------- |
| 0. Foundation                | In progress |
| 1. Training module (port)    | Planned     |
| 2. Golf: library and faults  | Planned     |
| 3. Golf: swing video tools   | Planned     |
| 4. Golf: pose analysis       | Planned     |
| 5. Golf: AI swing coach      | Planned     |
| 6. Golf: practice and rounds | Planned     |

## Decisions

| Area      | Choice                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Base      | A clone of saldo-web with its history; Saldo keeps running untouched until Tyldum OS replaces it        |
| Stack     | Saldo's: Vite+ SPA, React Router, TanStack Query, shadcn/ui, Hono in one Vercel Function, Drizzle       |
| Database  | A new Neon database (`tyldum-os`, free, `fra1`), not Saldo's and not Supabase                           |
| Auth      | Better Auth, password and passkeys, no sign-up                                                          |
| Modules   | `src/modules/<id>` and `server/modules/<id>`; the shell is built from `src/modules/index.ts`            |
| API       | Each module under `/api/<id>`; the budget cron stays at `/api/cron/house-price-index`                   |
| Languages | English and Norwegian Bokmål, copy next to the code as `{ en, no }`, chosen in the account page         |
| Phone     | Bottom tab bar (home, one tab per module, account) and a row of the module's pages instead of a sidebar |
| Training  | Ported from train-smart (Next.js, Supabase, Auth.js); its data copied out of Supabase once              |
| Golf      | New. Swing videos stay on the phone; only measurements, keyframes and notes reach the database          |

## Infrastructure

- **Vercel project** `tyldum-os` in team `maattss-projects` (Hobby), functions in `fra1`,
  connected to `maattss/tyldum-os`. Production address `https://tyldum-os.vercel.app`.
- **Neon** `tyldum-os`, free plan, `fra1`, created through the Vercel Marketplace and
  connected to Production, Preview and Development, so local dev uses the production
  database until a development branch exists.
- **Env:** `BETTER_AUTH_SECRET` (all environments, generated, never printed),
  `BETTER_AUTH_URL=https://tyldum-os.vercel.app` and `CRON_SECRET` (Production).
  `VEGVESEN_API_KEY` is not set yet, so the car lookup answers 503 until it is.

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
  paths with a file extension or a leading `@`. Local dev: `vercel dev --listen 5299`
  (5299 rather than Saldo's 5199, so both can run side by side).
- **`vercel-build` runs twice per deploy** (static output and function); the second
  migration run is a no-op.
- **SSB publishes the house price index quarterly**, weeks after the quarter ends, so
  a home's estimate moves in quarterly steps and lags the market slightly.
- **`vercel integration add` drops agent skills into the repo** (`.claude/`, `.agents/`,
  `skills-lock.json`). Delete them unless wanted.

## Open items

- [ ] **Mats's account**: `npm run user:create -- --email … --name "…"`, then add a passkey
      on the account page, on the production address.
- [ ] **Budget data from Saldo**: a one-off script copying Mats's finances, assets, values,
      estimators and vehicles from Saldo's database, read-only on Saldo's side.
- [ ] **Vegvesen key**: copy `VEGVESEN_API_KEY` from saldo-web's Vercel project.
- [ ] **Development database**: a Neon branch for Development, so local dev stops using
      production. The e2e test account `e2e@tyldum-os.test` (password in the gitignored
      `.env.e2e`) currently lives in production.
- [ ] **Retire the old apps** once Tyldum OS has everything: saldo-web's and train-smart's
      deployments, and the Supabase project (Mats decides when).
- [ ] **Clerk-era claim code** (`server/accounts/claim.ts`) is Saldo history and can go.

## Phases

### 0. Foundation — in progress

- [x] Clone saldo-web; GitHub repo, Vercel project and a new Neon database.
- [x] Budget code moved into `src/modules/budget` and `server/modules/budget`; API under
      `/api/budget`, pages under `/budget`.
- [x] Module registry; home page with a card per module; sidebar grouped by module; phone
      tab bar and module sub-navigation.
- [x] Renamed to Tyldum OS: titles, sign-in, passkey name, icon.
- [x] English and Norwegian throughout, language and theme on the account page. Asset
      types, SSB regions and form errors are translated; data from outside (fuel names
      from Vegvesen, passkey device names) stays as it comes.
- [x] `npm run import:saldo` written (dry run by default).
- [ ] First production deploy; Mats's account; budget data copied from Saldo.

### 1. Training module

Train-smart's program, workouts, exercises, check-ins and AI coach as React pages over
Hono routes and Drizzle tables, with the AI SDK and OpenAI as today. A one-off script copies
Mats's training data from Supabase into Neon and links it to his account here.

### 2–6. Golf

Drill library and a fault finder with the slice first; swing video recording, slow
motion, drawing and side-by-side; pose analysis with MediaPipe on the phone; AI feedback on
a swing's measurements and keyframes; practice planner, round logging and slice trends.

## Saldo's history

Phases 0–9 of the Saldo rewrite (scaffold to automatic estimates) are in this repo's
history up to `39cbd66`; saldo-web's PLAN.md tells that story.
