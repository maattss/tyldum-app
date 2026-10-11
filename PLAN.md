# tyldum.app plan

One personal app for budget, training and golf, built as modules on Saldo's stack. One
commit per phase, reviewed between phases.

## Status — 2026-10-11

**Live:** https://tyldum.app (Mats signs in as `ma.tyldum@gmail.com`). The app is for
Mats alone: programs, profile and content are his, not a product for others.

| Step                              | State                             |
| --------------------------------- | --------------------------------- |
| 0. Foundation                     | Done                              |
| 1. Training module (port)         | Done, then reworked in 1b         |
| 1b. Training as Mats's rotation   | Done (`4ab46aa`), programs loaded |
| 2. Golf: library and fault finder | Done (`14acd1e`)                  |
| Polish and review, first round    | Done (`1ba3031`)                  |
| UI redesign                       | Done (PR #11)                     |
| **Now: 2b. Golf made Mats's**     | Built, in review                  |
| **Then: polish, second round**    | After a real gym session          |
| 3. Golf: swing video tools        | Planned                           |
| 4. Golf: pose analysis            | Planned                           |
| 5. Golf: AI swing coach           | Planned                           |
| 6. Golf: practice and rounds      | Planned                           |

In production for `ma.tyldum@gmail.com`: **Sesong 2026** (A, B, C, K; 8 workouts of history)
until 19 October, then **Vinter 2026/27** (program 4, with the K run session; nothing
logged yet, so it can still be replaced).

## Next steps, in order

### 1. Mats: answers and accounts (no code)

- [x] **Winter program** (answered 2026-10-11): split the heavy phase with a light week
      over Christmas (done: Tung styrke 1 from 1 December, Lett uke (jul) from
      21 December, Tung styrke 2 from 28 December); the gym has a medicine ball and a Smith
      machine; nothing else to change. After this PR merges, reload it in production with
      `--replace`.
- [ ] **A real gym session** with the rotation: start, log, rest timer, finish, and the
      next session's suggested weights. Note anything awkward on the phone.
- [ ] **AI Gateway credits** and a budget; then the model goes back to
      `openai/gpt-5.6-terra` (one line in `server/modules/training/ai/prompts.ts`). The
      free model answers but is slow (~70 s), long-winded and got a date wrong.
- [ ] **Neon:** untick Development on the integration (Vercel → Storage → tyldum-os →
      Projects), so `.env.local` stops holding the production password. Local development
      already uses `DEVELOPMENT_DATABASE_URL`, so nothing else changes.
- [x] **Supabase and the old apps:** the train-smart project deleted, and the saldo-web and
      train-smart deployments retired (2026-10-11).
- [x] **Golf bag details** (2026-10-11): see the bag in 2b.
- [ ] **New passkey on tyldum.app:** a passkey belongs to one domain, so the
      one made on tyldum.space stops working with the move. Sign in with the password
      once and add a new passkey on the account page.

### 2. Polish, second round (small, one PR)

- [ ] **Holding a weight during a deload:** the rule suggests +2.5 kg after bench 65 × 8 × 3
      even mid-deload. Decide: a "hold until" on a session exercise, or keep overriding by
      hand at the gym.
- [ ] **Training sub-navigation** has five tabs (Neste, Logg, Program, Coach, Øvelser) and
      scrolls on a phone; consider folding Øvelser into Program, or Logg into Neste.
- [ ] Anything the real gym session turns up.

The home page now shows the next session (done in the redesign).

### 3. 2b. Golf made Mats's (one PR, in review)

See the 2b section under Phases: profile and focus points, content for his own diagnosis
(grip, posture, arm-driven swing), his four practice templates, and the bag page.

### 4. Then the golf phases 3-6 as planned

Swing video tools, pose analysis, the AI swing coach, practice and rounds.

## Reference

**Loading or replacing a program in production** (dry run without `--apply`;
`--replace` only works while no workout is logged on it):

```bash
vercel env pull "$TMPDIR/prod.env" --environment=production --yes
npx dotenv -e "$TMPDIR/prod.env" -- npx tsx scripts/load-training-program.ts --email ma.tyldum@gmail.com --program winter-2026 --apply --replace
rm "$TMPDIR/prod.env"
```

## Done

**2026-10-11**

- Renamed to tyldum-app: GitHub repo, Vercel project and folder (PR #12);
  `tyldum-app.vercel.app` added to the project and redirected to tyldum.app.
- Mats's account email changed to `ma.tyldum@gmail.com`.
- UI redesign built and merged (PR #11).

- `training-rotation` merged (`4ab46aa`), migrations 0006-0008 applied in production.
- Both programs loaded into production: Sesong 2026 (8 workouts, 68 sets of history) and
  Vinter 2026/27; the winter program replaced with the K session after the polish PR.
- Polish, first round (`1ba3031`):
  - Checked every page on a phone in English and in dark mode: fine. Session names stay
    Norwegian in English, since they are Mats's program, not app copy.
  - The coach tried on the free model with the real program: answers from the real log.
  - `training:load --replace`; an optional K session (run + mobility) in each winter phase.
  - Added weight reads "+5 kg" for pull-ups, chins and dips; the logger can add an
    exercise the session does not list; discarding a workout returns to the front page.
  - e2e for training and golf; leftovers from the port removed; README brought up to date;
    `Array.at()` removed from API code (Vercel's type check of the function rejects it).

## Decisions

| Area      | Choice                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Base      | A clone of saldo-web with its history; Saldo keeps running untouched until tyldum.app replaces it       |
| Stack     | Saldo's: Vite+ SPA, React Router, TanStack Query, shadcn/ui, Hono in one Vercel Function, Drizzle       |
| Database  | A new Neon database (`tyldum-os`, free, `fra1`), not Saldo's and not Supabase                           |
| Auth      | Better Auth, password and passkeys, no sign-up                                                          |
| Modules   | `src/modules/<id>` and `server/modules/<id>`; the shell is built from `src/modules/index.ts`            |
| API       | Each module under `/api/<id>`; the budget cron stays at `/api/cron/house-price-index`                   |
| Languages | English and Norwegian Bokmål, copy next to the code as `{ en, no }`, chosen in the account page         |
| Phone     | Bottom tab bar (home, one tab per module, account) and a row of the module's pages instead of a sidebar |
| Training  | Started as a port of train-smart, rebuilt as Mats's own rotation; programs are data in the repo         |
| Golf      | New. Swing videos stay on the phone; only measurements, keyframes and notes reach the database          |

## Infrastructure

- **Vercel project** `tyldum-app` in team `maattss-projects` (Hobby), functions in `fra1`,
  connected to `maattss/tyldum-app`. Production address `https://tyldum.app` (bought
  through Vercel 2026-10-11, renews 2027-10-11). `www.tyldum.app`, `personal.tyldum.app`,
  `tyldum.space` (renews 2027-10-10), `www.tyldum.space` and `tyldum-app.vercel.app`
  redirect there permanently, except `/api/cron/*`. `work.tyldum.app` is kept for a
  future work app, as a separate project with its own database and sign-in.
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
  `BETTER_AUTH_URL=https://tyldum.app` and `CRON_SECRET` (Production).
  `VEGVESEN_API_KEY` in all environments.

## Gotchas found so far

- **Safari opens the passkey dialog only shortly after the tap.** Better Auth's
  `signIn.passkey()` fetches the challenge after the tap; with the function and Neon's
  database asleep that took long enough for Safari to refuse ("did not work", then fine on
  the second try). `src/lib/passkey.ts` fetches it ahead and keeps it fresh;
  `e2e/passkey.spec.ts` checks the dialog opens without waiting on the server.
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
- **Vercel type-checks the API function with an older lib**, so `Array.at()` and the like
  in anything the API imports fail its check (the build still deploys). Index instead.
- **`vercel integration add` drops agent skills into the repo** (`.claude/`, `.agents/`,
  `skills-lock.json`). Delete them unless wanted.

## Open items

- [x] **Mats's account** created as `tyldum@live.no` (2026-10-10), changed to
      `ma.tyldum@gmail.com` (2026-10-11, straight in the database). Add a passkey on the
      account page at https://tyldum.space (passkeys made on tyldum-os.vercel.app
      stopped working with the move to the new domain).
- [x] **Budget data from Saldo** copied with `npm run import:saldo` (2 assets, their
      values, estimators and car details, and SSB's index). Saldo had no cash-flow months.
- [x] **Vegvesen key** copied from saldo-web to all environments.
- [x] **Preview databases**: a Neon branch per preview deployment (2026-10-10).
- [x] **Development database**: Neon branch `development`, as `DEVELOPMENT_DATABASE_URL`
      (2026-10-10). It was copied from `main`, so it holds a copy of the real data. The e2e
      test account `e2e@tyldum-os.test` (password in the gitignored `.env.e2e`) lives
      only there now, with both programs loaded; it was deleted from production.
- [x] **Retire the old apps** and the Supabase project (2026-10-11).
- [x] **Clerk-era claim code** removed; `create-user.ts` only creates the account now.
- [ ] **Norwegian copy review** (Mats): skim the translated budget screens, especially
      SSB's housing-type names ("Småhus", "Blokkleilighet").

## Phases

### 0. Foundation — done, live

- [x] Clone saldo-web; GitHub repo, Vercel project and a new Neon database.
- [x] Budget code moved into `src/modules/budget` and `server/modules/budget`; API under
      `/api/budget`, pages under `/budget`.
- [x] Module registry; home page with a card per module; sidebar grouped by module; phone
      tab bar and module sub-navigation.
- [x] Renamed to Tyldum OS: titles, sign-in, passkey name, icon. Later Tyldum Space, on
      `tyldum.space`, then tyldum.app (2026-10-11); the repo, Vercel project and folder
      were renamed from `tyldum-os` to `tyldum-app` the same day.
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

### 1b. Training as Mats's rotation — done, live

Train-smart's model (fixed weekdays, AI-generated blocks) did not fit 2-3 sessions a week
that must survive missed days, so the module was rebuilt around a rotation:

- [x] **Model:** program → phases → sessions (A, B, optional C) → exercises with targets;
      a workout is one session done on a date. The current program is the latest started,
      so the winter program takes over on 20 October by itself.
- [x] **Next session:** the one after the last required session done, whatever the day;
      optional sessions do not move the rotation. A warning when the last session was
      yesterday (A then B on consecutive days has cost B reps twice).
- [x] **Progression rule built in:** keep the weight until every set makes the top of the
      rep target, then the exercise's increment (2.5 kg by default). Sets without reps
      prove nothing. Only history from the same phase counts, so a new phase starts from
      its own targets.
- [x] **Programs as data** in `src/modules/training/programs/`, loaded with
      `npm run training:load`: the season program (A, B, C, evening session) with Mats's
      log from 15 August to 6 October, and a proposed winter program (U1, O1, U2, O2 in
      volume, heavy and transition phases).
- [x] AI program generation removed; the coach now proposes one session's exercises.
- [x] Check-in once per calendar week, on the front page.
- [x] Twelve exercises added to the library (seated row, dumbbell shoulder press, chins,
      woodchop, open book, med ball throw…), all with Norwegian names.

### UI redesign — done, live

Direction chosen 2026-10-11 on the sketch canvas
(https://claude.ai/artifact/S9jBJBzBwqvrWneX8NKvrd), which now holds only the chosen
sketches, dark and light. It started from a louder "Kraft" layout with a "Skog + messing"
palette; Mats found that too much, so it was toned down: darker, calmer and simpler.

- **Look:** Barlow Condensed for headings and figures, Barlow for text. Headings in
  normal case at about 32 px, no giant numbers or background letters. Lists with thin
  dividers rather than a card for everything; at most one card per screen (e.g. the next
  session on home). Sub-navigation as quiet tabs with an underline.
- **Brass sparingly:** only the main button, the current item in the navigation (with a
  small dot) and small highlights such as "+5" or a link. No large brass surfaces.
- **Dark theme:** background `#0A0E0C`, surface `#121815`, line `#1D2521`, text
  `#E6E4DD`, muted `#8B958F`, highlight (brass) `#C9A758`, main button `#C9A758` with
  `#0A0E0C` text.
- **Light theme:** background `#F5F4F0`, surface `#FFFFFF`, line `#E3E1DA`, text
  `#151A17`, muted `#5F6661`, highlight `#8A6A1E` (darker brass, for contrast), main
  button `#18211D` with `#F5F4F0` text. Same layout; only the tokens differ. Dark,
  light or system, chosen on the account page.
- **Navigation on the phone:** a floating pill with icons only (home and one per
  module); the account behind the initials on home. Hidden during a workout.
- **Screens sketched:** home, next session, workout in progress (a quiet rest row with a
  thin progress line, steppers for reps and kilos), workout done (RPE 1-10, notes),
  budget, golf, account, sign-in.
- **Sign-in:** the wordmark "tyldum.app" (".app" in brass) with a small "Privat", "Én app. Én bruker." (the second
  line in brass) and one line under it; passkey as the main button, email and password
  as the quiet alternative. Never list or name the modules there, since they will
  change, and never show data, not even blurred.
- **Amounts** hidden behind one eye, on home and the budget pages, until tapped.

Steps:

- [x] Sketch every screen, dark and light (2026-10-11).
- [x] **Foundation:** both themes as tokens in `src/index.css` (shadcn's variables plus
      `--highlight` for brass), Barlow and Barlow Condensed in place of Geist, round
      buttons, one `page-title` size, the floating pill navigation in place of the tab bar
      (hidden during a workout), quiet underline tabs for a module's pages.
- [x] **Sign-in page** as sketched, phone and desktop; on a phone the password form waits
      behind "Use email and password".
- [x] **Home:** the day and greeting, then each module's own summary (`home` on the
      module: training a card with the next session and a start button, budget net worth
      hidden behind an eye, golf the handicap); the account behind the initials.
- [x] **Next session** as sketched; the rest timer as a quiet bar with a thin progress line.
- [x] **Workout logger:** one set open at a time, reps and kilos with steppers (kilos by the
      exercise's increment), the sets after it waiting quietly; logged sets in one line.
- [x] **Workout done** is a page of its own: sets logged, RPE 1-10 as a quiet scale,
      notes, Done.
- [x] **The rest of the pages:** golf's main fault as the one card with the others as a
      list; the account as plain sections with sign-out at the bottom (a phone had none);
      every card without a border; budget's figures in quiet tiles. The other pages take
      the tokens as they are.
- [x] **Amounts** hidden behind one eye shared by home and every budget page (charts drop
      their axis figures while hidden); shown, they stay shown for the visit. The month
      page, where values are typed, shows them as typed.
- [x] Coach bubbles, selected filters and the scale picker without large brass surfaces.

### 2b. Golf made Mats's

From his own notes (handicap 15, slice, inconsistent contact, putting distance; lead hand
grip slides into the palm; loses posture in the backswing; arm-driven swing with too
little chest rotation):

- [ ] **Profile filled in** (Mats, after merge): handicap 15 and main fault Slice on the
      profile page.
- [x] **Focus points** on the fault finder, each with its cue and drills
      (`content/focus.ts`): lead hand in the fingers, posture to the top, turn the chest,
      putting distance.
- [x] Content for his diagnosis: an "inconsistent contact" fault (standing up in the
      backswing, grip sliding into the palm, arms steering, low point; migration 0009 adds
      `contact` to the `golf_fault` enum); "arms without the body" as a slice cause, and
      the grip sliding into the palm as a sign of a weak grip; four new drills: grip check
      before the round, stick down the spine, club across the chest, foot spray.
- [x] His four practice templates on a new Practice page (`content/practice.ts`):
      putting 20, range 45-60, short game 30, simulator 45-60, each block with how to vary
      it and its drills; the extras for the longer sessions marked; the simulator lists
      what to watch (face to path, club path, strike, carry spread) and a 7- or 9-wood test.
- [x] **The bag** on the profile page (`content/bag.ts`), with gaps of 20 m or more and
      clubs 5 m or less apart marked (`domain/bag.ts`), and the rest of the gear:

      | Club                              | Carry |
      | --------------------------------- | ----- |
      | Driver: Cobra DS-Adapt Max-K      | 225   |
      | 5-wood: Callaway Rogue ST Max     | 195   |
      | 4-hybrid: Cobra DS-Adapt          | 175   |
      | Irons: Cobra Darkspeed 5, 6, 7, 8, 9 | 160, 155, 145, 135, 125 |
      | Pitching wedge (Darkspeed)        | 115   |
      | Cobra King X 50°                  | 100   |
      | Cobra King X 56°                  | 80    |
      | Putter: Spider Tour X             | –     |

      Wedge bounce unknown (an odd variant with fairly large bounce, he says). Ball:
      TaylorMade Speedsoft or Callaway Supersoft. The gaps (10 m in the irons, 20 m from
      hybrid to 5-wood and 5-wood to driver, 15-20 m in the wedges) are worth showing; a
      7- or 9-wood has been considered for the long gap.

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
cd ~/Developer/tyldum-app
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
