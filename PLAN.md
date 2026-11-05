# tyldum.app plan

One personal app for budget, training, golf and more, built as modules on Saldo's stack.
Work goes through a pull request: its preview gets its own database branch, CI checks it,
and merging to `main` deploys. Done work lives in git history and the PRs; this file keeps
what the app is now and what is left.

## Status — 2026-10-24

**Live:** https://tyldum.app (Mats signs in as `ma.tyldum@gmail.com`). The app is for
Mats alone: programs, profile and content are his, not a product for others.

- **Budget:** assets and liabilities with monthly values and an ownership share;
  automatic estimates (SSB's house price index, Vegvesen for the car); stock and fund
  accounts priced from their trades and the day's closes (Yahoo, Norges Bank, weekday
  cron); fixed items ("Faste poster": income from the payslip, costs, savings, monthly,
  quarterly or yearly); loans split into interest and principal from their terms; the
  month page with budget against actual; the rental flat with its result, tax, equity and
  return; shares and funds as one holding (`/budget/stocks`); every value chart day by
  day with a period to choose; assets with trades, terms or an estimate keep themselves
  up to date. Amounts hidden behind one eye. Mats's loans, fixed items and rental are entered
  (2026-10-17); prices arrive by the weekday cron.
- **Training:** Mats's rotation (program → phases → sessions A, B, optional C/K), next
  session with suggested weights across phases and deloads, the workout logger with a
  rest timer and undo, log, program, exercise library, and a coach on
  `anthropic/claude-haiku-5.5` through AI Gateway that can propose a session's
  exercises. The coach's reply streams as it is written; it remembers (a memory
  rewritten after every workout and exchange), sees the ratings, notes and progress per
  lift, and can be asked before a session or mid-session from a sheet, where a proposal
  can change today only (`training_workout_exercises`) or the program. **Vinter 2026/27** from 20 October (Volum, Tung styrke 1 from 1 December,
  Lett uke (jul) from 21 December, Tung styrke 2 from 28 December, Overgang og fart from
  1 March); loaded in production.
- **Golf:** fault finder with Mats's focus points first, 34 drills (4–10 per fault),
  the bag with carry, gaps and wedge ½/¾ swings, profile
  (handicap 15, main fault slice), and swing videos read for their phases and a few
  measurements (`/golf/swings`).
- **Huskeliste:** a to-do list without due dates, with undo (`/todo`); the first five
  open ones show on home and can be ticked off there.
- **Baby:** the countdown to the due date (set in the app), with the pregnancy week, how big
  the baby is in cm and grams ("under 1 g" before week 8; with a drawing that grows with
  its length) and how far along (`/baby`).
- **On a phone:** one tab bar at the bottom (the modules on home, home plus the module's
  pages inside one); rows and buttons answer a tap; 44 px controls; toasts at the top.
- **Account:** language, theme, passkeys, password, other devices, AI credits left, and
  the crash log to copy.
- **Order:** to-do, training, baby, budget, golf, in the sidebar, the tab bar and on
  home (to-dos, the next session, the baby countdown).

## Next steps, in order

Pruned 2026-10-24: what is built is in the status above, git history and the PRs; only
what is left stays here.

**Bug to look at first:** on 2026-10-20 the share prices still stopped at 16 October.
Either the market cron failed (Yahoo, a timeout, the cron secret) or stored nothing.
Read the cron's logs in Vercel (`/api/cron/market-prices` returns `failed` per symbol)
and check `parseCloses` against what Yahoo answers now; Yahoo is not reachable from the
coding sandbox. The cron runs every hour on weekdays 07:00–20:00 UTC, at 21:30, 22:30 and
23:30, and Saturday at 07:00, as 18 daily jobs on one path (Hobby allows a job once a
day); a failed run is caught by the next.

**A crash while finishing a workout (2026-10-23):** the whole app went black on the
iPhone on the way to finishing a session; the sets were saved, the workout was not
finished. Cause unknown. The app now keeps a crash log on the phone
(`src/lib/crash-log.ts`), shows "Noe gikk galt" instead of a black screen, and the next
start after a crash offers the log. When it happens again, copy the log and read it
before changing code. The log from 24 October to 5 November (workouts 13–18, all
finished) showed no crash in a workout. It showed two other things, both handled: a page
whose code a deploy had replaced ("Importing a module script failed.", now reloaded once
by itself) and three starts with nothing after them, read as crashes, which were most
likely iOS starting the app out of view (the start line now says whether it was
visible, and a hidden start is not counted). A sign-out on 31 October (401s) is
unexplained; watch for it again.

### 1. Training: the workout logger on the phone (asked 2026-10-24)

Two wishes from using it in the gym. Not built yet.

**How an exercise is done: animations from a library (Mats's choice).** A tap away during
the session, in a sheet as the coach is, for when in doubt; not on screen all the time.
It must look good in the app.

- First, compare a few licensed libraries of exercise animations (ExerciseDB is one; find
  others) on: how they look, above all on the dark theme (a GIF on a white background
  would sit badly in a dark card; a transparent or dark background, or a video that can
  be framed, is better); the licence for a personal app and its price; how many of the
  ~60 built-in exercises they cover and how their names map to ours; and whether the
  files can be stored or must be fetched from them. Show Mats a few side by side before
  choosing.
- Map each library exercise to ours once (a column on `training_exercises`, or a table),
  reviewed by Mats, rather than matching names at run time.
- An exercise without an animation (Mats's own, or one the library lacks) shows a few
  short cues in text instead, so the sheet always says something.
- Load an animation only when the sheet opens; the logger stays as light as now.

**An overview of the whole session, and doing it in another order.** The scrolling is
not the problem; seeing the session at a glance is. And a machine or bench is often
taken, so the order of the day changes.

- Today the logger is one card per exercise with a row per planned set, and the
  "current" exercise (the main button) is simply the first with sets left, so doing
  them in another order puts the highlight on the wrong one.
- Ideas, to choose from:
  - **An overview at the top:** the session as a short list (each exercise in one line
    with sets done of planned, ticked when done), a tap scrolling to that exercise.
  - **Choose what is next:** "Do now" on any exercise makes it the current one, rather
    than the first unfinished; supersets move as a pair.
  - **Reorder for today:** drag in the overview, or "Move later" when a machine is busy,
    saved for this workout only (`training_workout_exercises` already holds a plan for
    today) and never in the program.
  - Finished exercises fold to one line, so what is left stands out.
- Keep the air between things; the page should still look calm.

### 2. Check on the iPhone what was built without it

- [ ] The coach: the reply streaming in production (through Vercel) and the sheet with
      the keyboard up, mid-session and before one.
- [ ] Date fields (`DateInput`): the due date dialog first, then the other date and month
      fields; a tap must open the phone's picker.
- [ ] Shares and funds (`/budget/stocks`) with real prices: today's change against the
      bank's, and the funds a day behind.
- [ ] Which homes and cars have an estimate turned on, and that the loans have their
      terms.
- [ ] The coach's memory and its suggestions before a session, over real sessions:
      whether the memory stays useful and short.

### 3. Performance on the phone

The start is about 190 kB compressed, pages load on their own, charts load when shown,
and a logged set shows at once (retried and held while offline). Left:

- [ ] Switch on Speed Insights in Vercel (project → Speed Insights → Enable) and read the
      numbers after a week.
- [ ] Lighthouse on throttled 4G for home, the workout logger, the month page and the
      asset page (LCP, INP, CLS).
- [ ] Cold starts and slow routes from Vercel's logs (the function and Neon both sleep).
- [ ] A set logged offline is lost if the app is closed before the connection returns;
      persisting paused mutations would fix that, if it matters.

### 4. Golf: fine-tune the swing analysis and coach

It works, but not well enough. Start by going through it on the iPhone with Mats and
listing what goes wrong before changing code. Diagnostics can be copied from Swings and
from a video. Known so far:

- [ ] Try it with more swings, face on as well: reading speed, HEVC seeking in Safari,
      whether phases and lines hold for other clubs, light and a long clip with walking up
      and waggles; left-handed swings are untested.
- [ ] The video on screen went black or froze after reading (fixed by a new player
      element, but it came back twice), and a reading stuck at 1 %: check both on every
      change.
- [ ] "Hands outside" is noisy (0.1, 3.6 and 4.9 cm for one video) and uses raw wrist
      midpoints: smooth the path and weigh by visibility, checked against Mats's test
      videos (5 to 10 originals: down the line and face on, driver and irons, sun and
      cloud, one long clip).
- [ ] The save form on the iPhone: the club select's options have too much space; check
      against a screenshot.
- [ ] The swing coach's answers, its waiting screen and its cost per reading in AI
      Gateway credits, on real swings.
- [ ] Hip and shoulder turn were dropped (one camera read 23° at the top); only with a
      second angle or a better model.

### Later, maybe

- Golf video tools beyond what pose analysis needs: drawing on the video (lines, angles,
  a circle, a head-position box, a plane line) and two swings side by side, synced by a
  chosen frame.
- Golf practice and rounds (dropped 2026-10-19; the Practice page and its four session
  templates were removed 2026-10-20, as the drills page holds every drill): log a
  practice session with a timer; rounds with score, fairways (hit, missed left,
  missed right), greens in regulation, putts and penalties; trends, especially "drives
  missed right". Mulligan (`~/Developer/mulligan`) stays the scoring app.
- Import the bank's due-payments list or transactions (CSV or open banking) to suggest
  fixed items, once the manual model works.
- A React Native app (Expo), only if the performance review shows the web app cannot do
  what the gym and the course need. The Hono API and its contract would stay.

## Decisions

| Area      | Choice                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Base      | A clone of saldo-web with its history (Saldo is retired)                                                |
| Stack     | Saldo's: Vite+ SPA, React Router, TanStack Query, shadcn/ui, Hono in one Vercel Function, Drizzle       |
| Database  | Neon (`tyldum-db`, free, `fra1`)                                                                        |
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
highlights, never large surfaces. On a phone one floating tab bar (hidden during a
workout): the modules on home, home plus the module's pages inside one; tapping the
current tab scrolls to the top. Rows answer a tap with `tap`, buttons with `press`;
nothing relies on hover. The sign-in page never names the
modules or shows data. Amounts sit behind one shared eye on home and the budget pages,
fields included. Controls are 44 px high on a phone, 36 px from `md` up. Every page sits
in the middle beside the sidebar in one of three widths: `max-w-xl` for one card,
`max-w-3xl` for lists and forms, `max-w-5xl` for overviews.

## Infrastructure

- **Vercel project** `tyldum-app` in team `maattss-projects` (Hobby), functions in `fra1`,
  connected to `maattss/tyldum-app`. Production address `https://tyldum.app` (renews
  2027-10-11). `www.tyldum.app`, `personal.tyldum.app`, `tyldum.space` (renews
  2027-10-10), `www.tyldum.space` and `tyldum-app.vercel.app` redirect there permanently,
  except `/api/cron/*`. `work.tyldum.app` is kept for a future work app, as a separate
  project with its own database and sign-in.
- **Neon** `tyldum-db` (called `tyldum-os` until 2026-10-17; the ID, `snowy-dream-30721980`,
  is unchanged), free plan, `fra1`, through the Vercel Marketplace. Each preview
  deployment gets its own Neon branch (`preview/<git branch>`; the free plan allows ten),
  and `PRODUCTION_DATABASE_HOST` (Preview) lets a preview build prove it is not on
  production before migrating. A PR's branch is deleted when the PR closes
  (`.github/workflows/neon-branch-cleanup.yml`, with the org API key in the repository
  secret `NEON_API_KEY`), and preview deployments are kept for one day as a fallback. Local development uses
  the branch `development` (a copy of production's data from 2026-10-10) through
  `DEVELOPMENT_DATABASE_URL`, set in Vercel's Development environment only (the
  integration's own variables reach Production and Preview only);
  `server/db/url.ts` prefers it and derives the direct host for migrations. The e2e
  account (`e2e@tyldum-os.test`, password in the gitignored `.env.e2e`) lives only there.
- **AI Gateway:** paid credits (2026-10-11); the coach's model is one line in
  `server/modules/training/ai/prompts.ts`.
- **CI:** `.github/workflows/ci.yml` runs check, test and build on Node 24 for every push
  to `main` and every pull request. Vercel deploys regardless, so merge only when it is
  green.
- **Secrets are sensitive** (2026-10-17): Neon's password was rotated and the
  integration's variables are Secret in Production and Preview, in tyldum-app and
  work-tyldum-app alike, so the dashboard and `vercel env pull` no longer show them. Only
  Development's `BETTER_AUTH_SECRET` and `VEGVESEN_API_KEY` stay Config (Vercel allows no
  sensitive variables there). Rotating again: Vercel → Storage → the database → Settings
  → Rotate Secrets, then redeploy production at once, or it keeps the old password.
- **Env:** `BETTER_AUTH_SECRET` (all environments, generated, never printed),
  `BETTER_AUTH_URL=https://tyldum.app` and `CRON_SECRET` (Production).
  `VEGVESEN_API_KEY` in all environments.

## Gotchas found so far

- **A blob's object URL must not be revoked in a plain effect cleanup** while the URL
  comes from a memo: React's strict mode unmounts and mounts again in development, so the
  video loads a revoked URL (error 4) and never plays. `useObjectUrl` in
  `src/modules/golf/lib/use-object-url.ts` revokes a moment later instead.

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
- **Yahoo's daily bars can trail the quote.** After the cron on 2026-10-16 the
  Oslo-listed shares (SBNOR, OUTLT) had the day before's close while US shares had the
  day's. `parseCloses` now takes the quote (`regularMarketPrice` at `regularMarketTime`)
  as the close for its own day. Yahoo was not reachable when this was written, so check
  the shares' latest date on the asset page after the first cron following the deploy.
  Funds are a day behind by nature (NAV comes out the next morning).
- **SSB publishes the house price index quarterly**, weeks after the quarter ends, so
  a home's estimate moves in quarterly steps and lags the market slightly.
- **Neon's integration shares one `DATABASE_URL` across all three environments**, so a
  Development-only database needs its own variable (`DEVELOPMENT_DATABASE_URL`), and
  changing the integration can leave that variable with an old password.
- **e2e is slow against `vercel dev`** (about 1.5 minutes, one test at a time because
  sign-in is rate-limited). Run it before merging bigger changes, not on every edit;
  `npm test` and `npm run check` are the quick loop.
- **On a phone-sized screen the sign-in page hides the password form** behind a link, so
  e2e tests sign in at desktop size and resize afterwards.
- **A phone never sees `hover:`** (Tailwind v4 applies it only where the pointer can
  hover, and the tap flash is off), so anything that only changes on hover gives no
  feedback on a phone and anything hidden until hover is never seen. Use `tap` or
  `press`.
- **Radix dialog triggers carry `aria-haspopup="dialog"`**, so a style excluding
  `aria-haspopup` skips every button that opens a dialog. `Button` excludes only menus and
  listboxes.
- **A Radix select leaves a hidden native `<select>` after its trigger**, so in a
  `space-y-*` wrapper the trigger gets a bottom margin and sits 8 px above a button on
  the same line. Use `grid gap-*` for a label and a select beside a button.
- **Chromium (and Playwright's) cannot play HEVC**, the iPhone's video format. To test
  swing reading in Chromium, convert first:
  `ffmpeg -i IMG.mov -vf scale=720:-2 -c:v libvpx-vp9 -b:v 3M -an swing.webm`.
- **On an iPhone, `willReadFrequently` on a canvas a video is drawn into is very slow**:
  the canvas lives in memory, so each 4K frame is copied off the GPU and scaled on the
  CPU. Reading a swing went from minutes to 7 s without it; read back only a small copy.
- **An iPhone can leave the video on screen black or frozen** (the lines drawn over it
  still move) after a swing is read, even from a second, hidden video element. Only a new
  `<video>` element recovers it, so the player is remounted once the reading is done.
- **A video served without range requests cannot seek**, so every seek lands on the first
  frame. A Blob URL (as the app uses) is fine; a plain static server is not.
  `readPoses` refuses an unseekable video.
- **The sign-in page shows the email form at once from md up** (the "Use email and
  password" link is phone-only); `e2e/sign-in.ts` handles both.
- **Safari gives a native date or month field a width of its own** that no CSS took
  away (`min-width`, `appearance`, the dialog's grid: all tried 2026-10-24, and the due
  date still ran past its dialog). `DateInput` (`src/components/ui/date-input.tsx`)
  draws the box and the value itself, with the native field invisible over it and clipped
  by it, so a tap still opens the phone's picker. `scripts/date-fields.test.ts` fails on a
  bare `type="date"` or `type="month"` anywhere else.
- **`Button asChild` takes exactly one child** (Radix Slot): nothing may render beside
  it, not even `false`.
- **The local database falls behind:** migrations run on deploys, not on `vercel dev`, so
  run `npm run db:migrate` after pulling new ones (0019–0020 were missing on
  2026-10-16, and the assets list answered 500).
- **Sensitive variables cannot be pulled**, not even for Production; anything run locally
  against production's database takes its address from the Neon console (see Reference).
- **`vercel env pull` keeps variables Vercel no longer sends** ("defined locally"), so
  remove such lines from `.env.local` by hand.
- **`vercel integration add` drops agent skills into the repo** (`.claude/`, `.agents/`,
  `skills-lock.json`). Delete them unless wanted (the Neon skill was kept on purpose).

## Reference

**Loading or replacing a program in production** (dry run without `--apply`;
`--replace` only works while no workout is logged on it):

Production's database address can no longer be pulled from Vercel (its variables are
sensitive), so copy the connection string from Neon (console.neon.tech → tyldum-db →
Connect, branch `main`) and paste it when `read` waits; it is neither echoed nor saved:

```bash
read -rs DATABASE_URL && export DATABASE_URL
npx tsx scripts/load-training-program.ts --email ma.tyldum@gmail.com --program winter-2026 --apply --replace
unset DATABASE_URL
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
