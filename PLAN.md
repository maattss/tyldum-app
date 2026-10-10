# Tyldum Space plan

One personal app for budget, training and golf, built as modules on Saldo's stack. One
commit per phase, reviewed between phases.

## Status — 2026-10-10

**Live:** https://tyldum.space (Mats signs in as `tyldum@live.no`). Phase 0 is
commit `a691074` on `main`. **Next up: Phase 1, the training module.**

| Phase                        | State   |
| ---------------------------- | ------- |
| 0. Foundation                | Done    |
| 1. Training module (port)    | Planned |
| 2. Golf: library and faults  | Planned |
| 3. Golf: swing video tools   | Planned |
| 4. Golf: pose analysis       | Planned |
| 5. Golf: AI swing coach      | Planned |
| 6. Golf: practice and rounds | Planned |

## Decisions

| Area      | Choice                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Base      | A clone of saldo-web with its history; Saldo keeps running untouched until Tyldum Space replaces it     |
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
  connected to `maattss/tyldum-os`. Production address `https://tyldum.space` (bought
  through Vercel, renews 2027-10-10); `tyldum-os.vercel.app` redirects there, except
  `/api/cron/*`, and `www` redirects to the apex.
- **Neon** `tyldum-os`, free plan, `fra1`, created through the Vercel Marketplace and
  connected to Production, Preview and Development. Each preview deployment gets its own
  Neon branch (reconnected 2026-10-10 with Deployments Configuration → Preview on), and
  `PRODUCTION_DATABASE_HOST` (Preview) lets a preview build prove it is not on production
  before migrating. Local development uses the Neon branch `development` (made from
  `main` on 2026-10-10) through `DEVELOPMENT_DATABASE_URL`, set in Vercel's Development
  environment only; `server/db/url.ts` prefers it and derives the direct host for
  migrations.
- **CI:** `.github/workflows/ci.yml` runs check, test and build on Node 24 for every push
  to `main` and every pull request. Vercel deploys regardless, so merge only when it is
  green.
- **Env:** `BETTER_AUTH_SECRET` (all environments, generated, never printed),
  `BETTER_AUTH_URL=https://tyldum.space` and `CRON_SECRET` (Production).
  `VEGVESEN_API_KEY` in all environments.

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
- **Neon's integration shares one `DATABASE_URL` across all three environments**, so a
  Development-only database needs its own variable (`DEVELOPMENT_DATABASE_URL`).
- **`vercel integration add` drops agent skills into the repo** (`.claude/`, `.agents/`,
  `skills-lock.json`). Delete them unless wanted.

## Open items

- [x] **Mats's account** `tyldum@live.no` created (2026-10-10). Add a passkey on the
      account page at https://tyldum.space (passkeys made on tyldum-os.vercel.app
      stopped working with the move to the new domain).
- [x] **Budget data from Saldo** copied with `npm run import:saldo` (2 assets, their
      values, estimators and car details, and SSB's index). Saldo had no cash-flow months.
- [x] **Vegvesen key** copied from saldo-web to all environments.
- [x] **Preview databases**: a Neon branch per preview deployment (2026-10-10).
- [x] **Development database**: Neon branch `development`, as `DEVELOPMENT_DATABASE_URL`
      (2026-10-10). It was copied from `main`, so it holds a copy of the real data. The e2e test account `e2e@tyldum-os.test` (password in the gitignored
      `.env.e2e`) is in both; delete it from production, where it is no longer needed.
- [ ] **Retire the old apps** once Tyldum Space has everything (Mats decides when):
      saldo-web's deployment, train-smart's deployment, the Supabase project.
- [x] **Clerk-era claim code** removed; `create-user.ts` only creates the account now.
- [ ] **Norwegian copy review**: skim the translated budget screens, especially SSB's
      housing-type names ("Småhus", "Blokkleilighet").

## Phases

### 0. Foundation — done, live

- [x] Clone saldo-web; GitHub repo, Vercel project and a new Neon database.
- [x] Budget code moved into `src/modules/budget` and `server/modules/budget`; API under
      `/api/budget`, pages under `/budget`.
- [x] Module registry; home page with a card per module; sidebar grouped by module; phone
      tab bar and module sub-navigation.
- [x] Renamed to Tyldum OS: titles, sign-in, passkey name, icon. Later Tyldum Space, on
      `tyldum.space`; the repo, Vercel project and folder keep the name `tyldum-os`.
- [x] English and Norwegian throughout, language and theme on the account page. Asset
      types, SSB regions and form errors are translated; data from outside (fuel names
      from Vegvesen, passkey device names) stays as it comes.
- [x] `npm run import:saldo` written and run.
- [x] First production deploy; Mats's account; budget data copied from Saldo.

### 1. Training module (port from train-smart)

Source: `~/Developer/train-smart` (Next.js 16 App Router, Drizzle on Supabase, Auth.js,
AI SDK with OpenAI `gpt-5.6-terra`, routes under `src/app/[lang]/dashboard/*`, API under
`src/app/api/*`, logic in `src/lib/programs/*` and `src/lib/ai/*`, about 2,000 lines of
logic plus about 3,000 of pages). Port behaviour, not code: React pages over Hono routes.

- [ ] **Schema** `server/modules/training/schema.ts`, exported from `server/db/schema.ts`:
      `exercises`, `programs`, `weeks`, `workouts`, `workout_exercises`, `logged_sets`,
      `check_ins`, `chat_messages`. `user_id` is Better Auth's text id (as in the budget),
      not train-smart's uuid users table. Train-smart's auth and invite tables are not
      ported. Generate one migration with `npm run db:generate`.
- [ ] **Repositories** in `server/modules/training/repositories/`, each taking `userId`;
      ownership checks as in train-smart's `src/lib/api.ts` (`ownProgram`, `ownWorkout`, …),
      answering 404 for another user's rows. Tests against PGlite like the budget's.
- [ ] **Routes** `server/modules/training/routes.ts` mounted at `/api/training`: programs,
      program by id, workouts (get, log a set, complete), logged sets, exercises, check-in,
      coach chat, onboarding chat. Mirror train-smart's `src/app/api/*` handlers.
- [ ] **AI** through Vercel AI Gateway rather than OpenAI directly: add `ai` (AI SDK 7,
      Node 22+, ESM) and pass the model as a string, `"openai/gpt-5.6-terra"`, so there is
      no `OPENAI_API_KEY`. The function authenticates with Vercel's OIDC token; locally,
      `vercel env pull` provides it. Spend shows in the dashboard and the model can change
      in one place, which the golf coach (Phase 5, images) will want. Check the installed
      docs in `node_modules/ai/docs/` rather than train-smart's v6-era code. Port
      `src/lib/ai/*` and `src/lib/programs/{generate,plan,persist,coach,context,dates}.ts`
      with their tests. Prompts take the locale, as train-smart's do.
- [ ] **Frontend** `src/modules/training/`: `module.ts` (name Training/Trening, Dumbbell
      icon), pages: this week (front page), program, workout, exercises, check-in, coach
      chat, onboarding. Copy as `{ en, no }`; train-smart's `src/lib/i18n/translations.ts`
      already has both languages to reuse. Mobile first: the workout logger is used at the
      gym on a phone.
- [ ] **Exercise library** seed from train-smart's `src/lib/constants/exercises.ts`.
- [ ] **Data import** `scripts/import-train-smart.ts`, like `import-saldo.ts`: dry run by
      default, `--apply` to write, read-only on Supabase (`TRAIN_SMART_DATABASE_URL`, from
      train-smart's `.env.local`; it is a pooled Supabase URL, so use `postgres` or `pg`
      rather than the Neon driver for the source). Map train-smart's user (by email) to
      `tyldum@live.no` here; new ids, so re-point foreign keys as the Saldo import does.
      Compare row counts afterwards.
- [ ] **Web app manifest** (`public/manifest.webmanifest`: name, icons, `display:
      standalone`, theme colours), so Tyldum Space opens from the home screen without the
      browser bar, for the gym.
- [ ] Check every page on a phone in both languages; then a pull request, merged when CI
      is green.

### 2. Golf: library and fault finder

- [ ] `src/modules/golf/`, `server/modules/golf/`; module name Golf, icon e.g. `Flag`.
- [ ] Drill library (driving, irons, short game, putting, bunker, mental): each drill with
      goal, steps, common faults, difficulty, in both languages. Content as typed data in
      the repo, not the database, so it is reviewed like code.
- [ ] Fault finder: pick a symptom (slice first; then hook, fat, thin, shank, three-putts)
      → likely causes → drills. Slice gets the most depth: face-to-path, over the top,
      grip, alignment, ball position.
- [ ] `golf_profile` table: handicap, main fault, handedness.

### 3. Golf: swing video tools

- [ ] Record with the phone camera (`<input type="file" accept="video/*" capture>`) or
      upload. Videos stay on the device (IndexedDB); nothing large goes to the server.
- [ ] Player: 0.25×/0.5×/1×, frame stepping, a scrubber that works with a thumb.
- [ ] Drawing on the video: lines, angles, a circle, a head-position box, a plane line.
- [ ] Side by side: two swings synced by a chosen frame (e.g. address or impact).

### 4. Golf: pose analysis

- [ ] MediaPipe Pose Landmarker in the browser (WASM), on the recorded video.
- [ ] Swing phases: address, top, impact, finish, with jump-to buttons.
- [ ] Measurements: spine angle at address vs impact, hip and shoulder turn, head
      movement, early extension; for the slice, over-the-top and shoulders open at impact.
- [ ] Say plainly what video cannot measure (club face, true path); these are signs, not
      launch-monitor numbers.
- [ ] `swing_analyses` table: date, club, camera angle, measurements (jsonb), notes,
      keyframe thumbnails (small, e.g. in Vercel Blob or as data URLs).

### 5. Golf: AI swing coach

- [ ] "Analyse my swing": measurements plus four keyframes to the same OpenAI model as the
      training coach; feedback and recommended drills from the library, saved with the
      analysis.
- [ ] The training coach can see golf data (e.g. rotation and mobility work).

### 6. Golf: practice and rounds

- [ ] Practice planner: build a session from drills, with a timer; log it.
- [ ] Rounds: score, fairways (hit, missed left, missed right), greens in regulation, putts,
      penalties. Mulligan (`~/Developer/mulligan`) stays the scoring app for now.
- [ ] Stats: trends over time, especially "drives missed right" for the slice.

## Resuming

```bash
cd ~/Developer/tyldum-os
npm install
vercel env pull .env.local --yes
npm test && npm run check
vercel dev --listen 5299
```

Then start Phase 1 on a branch (`phase-1-training`), one commit per phase, and check each
page on a phone-sized screen in both languages before merging. Work goes through a pull
request: its preview gets its own database branch, CI checks it, and merging to `main`
deploys.

## Saldo's history

Phases 0–9 of the Saldo rewrite (scaffold to automatic estimates) are in this repo's
history up to `39cbd66`; saldo-web's PLAN.md tells that story.
