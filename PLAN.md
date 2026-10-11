# tyldum.app plan

One personal app for budget, training and golf, built as modules on Saldo's stack. Work
goes through a pull request: its preview gets its own database branch, CI checks it, and
merging to `main` deploys.

## Status — 2026-10-11

**Live:** https://tyldum.app (Mats signs in as `ma.tyldum@gmail.com`). The app is for
Mats alone: programs, profile and content are his, not a product for others.

- **Budget:** assets, monthly values, automatic estimates (SSB's house price index,
  Vegvesen for the car), amounts hidden behind an eye. Copied from Saldo.
- **Training:** Mats's rotation (program → phases → sessions A, B, optional C/K), next
  session, workout logger with steppers and a rest timer, log, program, exercise library,
  weekly check-in, and a coach on `anthropic/claude-haiku-5.5` through AI Gateway that can
  propose a session's exercises. **Sesong 2026** until 19 October, then **Vinter
  2026/27** (Volum, Tung styrke 1 from 1 December, Lett uke (jul) from 21 December, Tung
  styrke 2 from 28 December, Overgang og fart from 1 March); loaded in production.
- **Golf:** fault finder with Mats's focus points first, 34 drills, four practice
  sessions, the bag with carry and gaps, profile (handicap 15, main fault slice).
- **Account:** language, theme, passkeys, password, other devices, AI credits left.

## Next steps, in order

### 1. Mats (no code)

- [ ] **A real gym session** with the rotation: start, log, rest timer, finish, and the
      next session's suggested weights. Note anything awkward on the phone. Before
      19 October if possible.
- [ ] **Neon, Development:** `DATABASE_URL` (production's password) is still in Vercel's
      Development environment, so it still reaches `.env.local`; untick Development on
      the integration again (Vercel → Storage → the Neon database → Projects).
- [ ] **Neon, development branch:** `DEVELOPMENT_DATABASE_URL` stopped working
      ("password authentication failed for user 'neondb_owner'") after the integration
      change, so local development has no database. Copy the `development` branch's
      pooled connection string from the Neon console into `DEVELOPMENT_DATABASE_URL`
      (Vercel, Development only).
- [ ] **AI Gateway budget:** $15 of credits bought on 2026-10-11; set a spend limit. The
      balance shows on the account page.
- [ ] **Norwegian copy review:** skim the budget screens, especially SSB's housing-type
      names ("Småhus", "Blokkleilighet").

### 2. Polish, second round

From a review of the whole app on 2026-10-11, plus what the gym session turns up. Sizes
are S (an hour or less), M (a few hours).

**Training, before Tung styrke 1 on 1 December** (one PR):

- [ ] **Start weights across phases (M).** Tung styrke 1, the light week and Tung styrke 2
      have no target weights, and suggestions only read history from the same phase, so
      all three would start with no suggestion. When a phase has no history of its own and
      no target, fall back to the exercise's last sets in earlier phases. Add
      `deload: boolean` to phases (set on Lett uke (jul)): there the rule suggests about
      85 % of the last working weight, never an increase. (`domain/progression.ts`,
      `repositories/workouts.ts` `lastSetsInPhase`, `programs/winter-2026.ts`)
- [ ] **Reopening a workout wipes its notes and RPE (S):** `finishWorkout` writes
      `notes ?? null`; only set the fields that were sent. (`repositories/workouts.ts`)
- [ ] **A finished workout still offers to log sets (S):** hide the open set, "Add set"
      and the timer unless it is in progress, keep editing; after "Done", go to
      `/training`. (`pages/workout.tsx`)
- [ ] **At most one workout in progress (S):** a partial unique index on `user_id` where
      the state is in progress, and start returns the open one on conflict (a double tap
      on a cold start can create two today).
- [ ] **Coach proposals keep what they do not mention (M):** the proposal schema has no
      increment, superset, rest or RPE, so accepting one resets them (winter uses 1-1.25 kg
      increments and supersets); the prompt says the rule is always +2.5 kg; the exercise
      library is never in the prompt, and unknown names silently become new exercises,
      which splits history. Put the library and the increments in the prompt, merge onto
      the existing prescription, and reject unknown names.
- [ ] **The coach loses the message when the call fails (S):** put it back in the box.
- [ ] **Five tabs to four (S):** Øvelser moves under Program (`/training/program/exercises`,
      linked from the Program page).
- [ ] Anything the gym session turns up.

**Speed and robustness** (one PR):

- [ ] **Queries (S):** `new QueryClient()` retries 4xx three times (a missing workout shows
      a skeleton for ~7 s) and a 401 never leads back to sign-in. No retry below 500, a
      ~30 s `staleTime`, 401 → `/sign-in`. (`src/main.tsx`)
- [ ] **Session check without a database read (S):** Better Auth's
      `session.cookieCache` (5 min), since every API call reads the session first, and that
      is the slow part on a cold Neon compute.
- [ ] **Training front page (S-M):** about eight queries, mostly in a row; list programs
      once and run the workout detail's queries with `Promise.all`.
- [ ] **Outside calls (S):** timeouts on Vegvesen, SSB and the AI call, `maxOutputTokens`,
      a JSON `onError` instead of a bare 500, and the asset's ownership checked before the
      Vegvesen lookup.
- [ ] **Program page after a delete (S):** clear the selection, show the error state
      instead of a skeleton forever, `key={program.id}` on the view.
- [ ] **CI catches schema drift (S):** `drizzle-kit generate` then
      `git diff --exit-code server/db/migrations`.
- [ ] **SSB cron (S):** weekly instead of daily (SSB publishes quarterly), only the series
      the estimators use instead of ~6,600 rows.

**Simpler and tidier** (one PR):

- [ ] **One way to build pages (S-M):** `PageHeader` with a subtitle everywhere (about ten
      hand-written headers), one `Chip` group (five copies, ~30 px high; 44 px to tap), one
      `ListRow` (title, muted line, chevron; four copies).
- [ ] **The redesign's rules everywhere (M):** at most one card per screen (next session,
      program phases, log, exercises, drills, and budget's dashboard panels and asset page
      are still cards); no brass surfaces (`bg-primary` on logged-set ticks, session labels,
      drill step numbers, difficulty dots); a `--warning` token and one notice component
      for the two amber boxes.
- [ ] **Small UI fixes (S):** `window.confirm` → `AlertDialog` when discarding a workout;
      the workout's back link says "Back" and goes back; `aria-label` on the module
      sub-navigation; `useAssets`' `select` hoisted out of the hook.
- [ ] **Delete what is no longer used (S):** `scripts/import-saldo.ts` and its npm script,
      `scripts/seed.ts` with the demo data, `src/components/ui/card.tsx`, the breadcrumb;
      one `cn` import; the no-secret fallback in `api/index.ts`.
- [ ] **One test app (S):** `server/test/app.ts` with `testApp(db, overrides)` instead of
      five copies of `createApp({...})`.
- [ ] **Leftovers from Saldo (S):** comments and test hosts that still say Saldo
      (`server/auth.ts`, `vegvesen.ts`, `auth.test.ts`), the Clerk-era comment on the
      missing user foreign keys in `budget/schema.ts`, `.trim()` in `loadProgram`.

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

- [ ] "Analyse my swing": measurements plus four keyframes to the coach's model; feedback
      and recommended drills from the library, saved with the analysis.
- [ ] The training coach can see golf data (e.g. rotation and mobility work).

### 6. Golf: practice and rounds

- [ ] Log a practice session from the Practice page's templates, with a timer.
- [ ] Rounds: score, fairways (hit, missed left, missed right), greens in regulation, putts,
      penalties. Mulligan (`~/Developer/mulligan`) stays the scoring app for now.
- [ ] Stats: trends over time, especially "drives missed right" for the slice.

## Decisions

| Area      | Choice                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Base      | A clone of saldo-web with its history (Saldo is retired)                                                |
| Stack     | Saldo's: Vite+ SPA, React Router, TanStack Query, shadcn/ui, Hono in one Vercel Function, Drizzle       |
| Database  | Neon (`tyldum-os`, free, `fra1`)                                                                        |
| Auth      | Better Auth, password and passkeys, no sign-up                                                          |
| Modules   | `src/modules/<id>` and `server/modules/<id>`; the shell is built from `src/modules/index.ts`            |
| API       | Each module under `/api/<id>`; the budget cron at `/api/cron/house-price-index`                         |
| Languages | English and Norwegian Bokmål, copy next to the code as `{ en, no }`, chosen on the account page         |
| Training  | Mats's rotation; programs are data in the repo (`src/modules/training/programs/`), loaded with a script |
| Golf      | Content is typed data in the repo (`src/modules/golf/content/`); only the profile lives in the database |
| Golf      | Swing videos stay on the phone; only measurements, keyframes and notes will reach the database          |
| AI        | AI Gateway with a "provider/model" string and the function's OIDC token, so there is no provider key    |

### Design rules (from the redesign)

Sketches: https://claude.ai/artifact/S9jBJBzBwqvrWneX8NKvrd. Dark and light themes as
tokens in `src/index.css`; Barlow Condensed for headings and figures, Barlow for text;
one `page-title` size. Lists with thin dividers, at most one card per screen. Brass
(`--highlight`) only for the main button, the current navigation item and small
highlights, never large surfaces. On a phone a floating pill of icons (hidden during a
workout) and a module's pages as quiet underline tabs. The sign-in page never names the
modules or shows data. Amounts sit behind one shared eye on home and the budget pages.

## Infrastructure

- **Vercel project** `tyldum-app` in team `maattss-projects` (Hobby), functions in `fra1`,
  connected to `maattss/tyldum-app`. Production address `https://tyldum.app` (renews
  2027-10-11). `www.tyldum.app`, `personal.tyldum.app`, `tyldum.space` (renews
  2027-10-10), `www.tyldum.space` and `tyldum-app.vercel.app` redirect there permanently,
  except `/api/cron/*`. `work.tyldum.app` is kept for a future work app, as a separate
  project with its own database and sign-in.
- **Neon** `tyldum-os`, free plan, `fra1`, through the Vercel Marketplace. Each preview
  deployment gets its own Neon branch, and `PRODUCTION_DATABASE_HOST` (Preview) lets a
  preview build prove it is not on production before migrating. Local development uses
  the branch `development` (a copy of production's data from 2026-10-10) through
  `DEVELOPMENT_DATABASE_URL`, set in Vercel's Development environment only;
  `server/db/url.ts` prefers it and derives the direct host for migrations. The e2e
  account (`e2e@tyldum-os.test`, password in the gitignored `.env.e2e`) lives only there.
- **AI Gateway:** paid credits (2026-10-11); the coach's model is one line in
  `server/modules/training/ai/prompts.ts`.
- **CI:** `.github/workflows/ci.yml` runs check, test and build on Node 24 for every push
  to `main` and every pull request. Vercel deploys regardless, so merge only when it is
  green.
- **Env:** `BETTER_AUTH_SECRET` (all environments, generated, never printed),
  `BETTER_AUTH_URL=https://tyldum.app` and `CRON_SECRET` (Production).
  `VEGVESEN_API_KEY` in all environments.

## Gotchas found so far

- **Safari opens the passkey dialog only shortly after the tap.** Better Auth's
  `signIn.passkey()` fetches the challenge after the tap; with the function and Neon's
  database asleep that took long enough for Safari to refuse ("did not work", then fine on
  the second try). `src/lib/passkey.ts` fetches it ahead and keeps it fresh;
  `e2e/passkey.spec.ts` checks the dialog opens without waiting on the server.
- **A passkey belongs to one domain**: the ones made on tyldum.space or
  tyldum-os.vercel.app do not work on tyldum.app, and a preview reached by its deployment
  URL cannot use the branch host's passkeys (the password still works).
- **Imports need `.js` extensions** in anything the API imports. Vercel compiles function
  files one by one without bundling, so Node resolves imports at runtime.
  `tsconfig.server.json` (`module: nodenext`) makes a missing extension a type error.
- **Vercel type-checks the API function with an older lib**, so `Array.at()` and the like
  in anything the API imports fail its check (the build still deploys). Index instead.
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
- **`vercel dev` applies rewrites to Vite's module requests**, so the SPA rewrite skips
  paths with a file extension or a leading `@`.
- **`vercel-build` runs twice per deploy** (static output and function); the second
  migration run is a no-op.
- **SSB publishes the house price index quarterly**, weeks after the quarter ends, so
  a home's estimate moves in quarterly steps and lags the market slightly.
- **Neon's integration shares one `DATABASE_URL` across all three environments**, so a
  Development-only database needs its own variable (`DEVELOPMENT_DATABASE_URL`), and
  changing the integration can leave that variable with an old password.
- **On a phone-sized screen the sign-in page hides the password form** behind a link, so
  e2e tests sign in at desktop size and resize afterwards.
- **`vercel integration add` drops agent skills into the repo** (`.claude/`, `.agents/`,
  `skills-lock.json`). Delete them unless wanted (the Neon skill was kept on purpose).

## Reference

**Loading or replacing a program in production** (dry run without `--apply`;
`--replace` only works while no workout is logged on it):

```bash
vercel env pull "$TMPDIR/prod.env" --environment=production --yes
npx dotenv -e "$TMPDIR/prod.env" -- npx tsx scripts/load-training-program.ts --email ma.tyldum@gmail.com --program winter-2026 --apply --replace
rm "$TMPDIR/prod.env"
```

**Resuming:**

```bash
cd ~/Developer/tyldum-app
npm install
vercel env pull .env.local --yes
npm test && npm run check
vercel dev --listen 5299
```

Check each changed page on a phone-sized screen in both languages before merging. Saldo's
own history (phases 0–9) is in this repo up to `39cbd66`.
