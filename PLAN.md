# Tyldum Space plan

One personal app for budget, training and golf, built as modules on Saldo's stack. One
commit per phase, reviewed between phases.

## Status — 2026-10-10

**Live:** https://tyldum.space (Mats signs in as `tyldum@live.no`). Phase 0 is
commit `a691074` on `main`. **Phase 1 (training) is live too** (`f611f0f`); left: buy AI Gateway credits
and switch the model back to Terra. **Phase 2 (golf library and fault finder) is in review.**

| Phase                        | State     |
| ---------------------------- | --------- |
| 0. Foundation                | Done      |
| 1. Training module (port)    | Done      |
| 2. Golf: library and faults  | In review |
| 3. Golf: swing video tools   | Planned   |
| 4. Golf: pose analysis       | Planned   |
| 5. Golf: AI swing coach      | Planned   |
| 6. Golf: practice and rounds | Planned   |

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
      saldo-web's deployment and train-smart's deployment. train-smart's Supabase project
      (org "Train Smart") holds nothing worth keeping and can be deleted.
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

- [x] **Schema** `server/modules/training/schema.ts`: eight tables prefixed `training_`
      (exercises, programs, weeks, workouts, workout exercises, logged sets, check-ins, chat
      messages), integer ids as in the budget, enums from `src/modules/training/domain/kinds.ts`,
      one workout per day of a week, exercise names unique per owner ignoring case.
- [x] **Exercise library** (51 exercises from train-smart) inserted by migration `0004`, so
      production, every preview branch and the tests have the same library.
- [x] **Repositories** in `server/modules/training/repositories/`, every row reached through
      the user's programs; another user's ids answer 404.
- [x] **Routes** at `/api/training`: programs (list, active, by id, generate, rename,
      activate, delete), workouts (detail, log a set, complete), sets (correct, delete),
      exercises, check-ins, coach (history, send, accept a proposal, clear).
      20 tests against PGlite with a fake model.
- [x] **AI** through AI Gateway: prompts, plan expansion and the coach ported with their
      tests. Answers come as a forced call to one `respond` tool, validated with Zod,
      rather than a JSON response format, which some providers reject.
- [x] **Frontend** `src/modules/training/`: this week, workout logger (sets prefilled from
      the targets or the set before, reps and kilos, seconds for holds, time and distance
      for cardio, a rest timer, finish with effort and notes), program, coach with
      proposals to accept, exercises, and a new program from one description.
- [x] **Simpler than train-smart** (agreed 2026-10-10): a new program is one form (what you
      want, days a week) and one model call, not an onboarding chat of one or two calls per
      message; the check-in is a card on this week, not a page of its own; the built-in
      exercises, muscle groups and equipment show in Norwegian
      (`src/modules/training/domain/exercise-names.ts`), while the database and the AI keep
      the English names, so matching against the library still works.
- [x] **Web app manifest** and 192/512 icons, so it opens from the home screen like an app.
- [ ] **Model**: `inclusionai/ling-3.1-flash-free` for now (`server/modules/training/ai/prompts.ts`),
      since AI Gateway's free tier refuses `openai/gpt-5.6-terra`. It is limited to five
      requests a minute and is often briefly unavailable; a program takes about 35 s. Buy
      AI Gateway credits, set a budget, and switch back to Terra.
- [x] **No data import** (decided 2026-10-10): train-smart's data was only test data, so
      training starts afresh here. The import script was removed unused.
- [x] Merged as `f611f0f` and deployed.

Not ported, on purpose: train-smart's own sign-in, registration and invite codes (Better
Auth covers them), and its `/api/user`. Fixed on the way: program generation offered the
model every user's custom exercises, and the current week was found by row offset rather
than week number.

### 2. Golf: library and fault finder

- [x] `src/modules/golf/`, `server/modules/golf/`; module Golf, icon `Flag`; pages fault finder
      (front page), fault, drills, drill, profile.
- [x] **Drill library** in `src/modules/golf/content/drills.ts`: 30 drills in seven categories
      (setup, driving, irons, short game, putting, bunker, mental), each with goal, equipment,
      steps, what to watch out for, difficulty and minutes, in both languages.
- [x] **Fault finder** in `src/modules/golf/content/faults.ts`: slice, hook, fat, thin,
      shank and three-putts, each with the basics to understand first and its causes, most
      common first, each cause with how to tell, why, the fix and drills. The slice has five
      causes: face open to path, over the top, weak grip, aiming left, ball too far forward.
- [x] **`golf_profiles`**: handicap (a plus handicap stored negative) and main fault, which
      the fault finder puts first. No handedness: Mats is right-handed, so the copy simply
      says left and right for a right-hander.
- [x] Tests: the content's links and both languages (`content.test.ts`), the profile API,
      handicap parsing. Checked on a phone-sized screen in Norwegian.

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
