# tyldum.app plan

One personal app for budget, training, golf and more, built as modules on Saldo's stack.
Work goes through a pull request: its preview gets its own database branch, CI checks it,
and merging to `main` deploys. Done work lives in git history and the PRs; this file keeps
what the app is now and what is left.

## Status — 2026-11-06

**Live:** https://tyldum.app (Mats has the only account). The app is for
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
  rest timer and undo (reps and kilos only since 2026-11-12: how the session felt goes in
  the finish's notes, not an RPE per set), an overview of the session and "Do now", how each exercise is
  done (an ExerciseDB animation or cues, a tap away), sets kept on the phone until saved, log, program, exercise library, and a coach on
  `anthropic/claude-haiku-5.5` through AI Gateway that can propose a session's
  exercises. The coach's reply streams as it is written; it remembers (a memory
  rewritten after every workout and exchange), sees the ratings, notes and progress per
  lift, and can be asked before a session or mid-session from a sheet, where a proposal
  can change today only (`training_workout_exercises`) or the program. After every
  finished workout the coach looks at it (2026-11-07, `ai/review.ts`, after the memory
  is rewritten): what the progression rule cannot see (RPE, notes, rating, what hurts, how
  long it took) may hold a weight, lighten the day, swap an exercise or shorten the
  session with supersets; Mats asked for it as tailored and time-efficient as it can be.
  The review (`training_coach_reviews`, one per user) shows on the next session as a
  change to start with or put in the program, or a note that it goes as planned, and is
  said in the conversation; the page says the coach is looking for up to 90 s.
  Cable and machine exercises use the weights the gym's stacks have
  (`domain/weight-stacks.ts`, from photos, 2026-11-07): the cable tower per handle (2.5
  to 17.5 in 2.5s, then 3.75s to 47.5) for face pulls, Pallof, pushdowns, crunches,
  woodchops and flyes, the lat pulldown (5 to 50 in 7.5s, then 10s to 130; photo,
  2026-11-08), the station (5 + 7n to 138, with a 2.5 add-on) for rows, the leg curl (5 to 25 in 5s, then
  7s to 95; photo, 2026-11-15),
  the leg press and leg extension (15 to 195 in 10s), and kettlebells for lunges (8 to 48 in
  4s, per hand, 2026-11-12). An increase is the stack's next weight, other weights its nearest, and the
  coach is told them.
  The coach and the review also see what was planned but not done over the last four
  weeks (`describeCoverage`): each session's count and last day, what was left out the
  last time each was done, and exercises not done at all, so a skipped exercise is
  carried into a later session and an optional run left for weeks is raised. Neste økt
  shows when each other session was last done.
  Runs count as much as lifts (2026-12-23): time, distance and pace reach the coach, the
  review and the memory, show under progress, and the last run shows in the logger. Rest
  comes after a superset's round, not between its exercises, and not after a run. The
  rest, removed sets and the finish's rating and notes are kept on the phone
  (`workout-keep.ts`) until the workout ends, and the screen stays on while it is open.
  The aim shown is 3 a week for `winter-2027`, else 2-3; the streak counts from 2. The
  session's overview is folded under a bar of the sets done.
  **Vinter 2026/27** from 20 October (Volum, Tung styrke 1 from 1 December,
  Lett uke (jul) from 21 December, Tung styrke 2 from 28 December, Overgang og fart from
  1 March); loaded in production. **Vinter 2027: muskel og kondis** (`winter-2027`, asked
  for on 7 December: looks and fitness first, golf a bonus, three days a week, running)
  takes over from 28 December in its place: three full-body sessions A, B, C, each ending
  with a run (intervals, easy, tempo), main lifts 6-8 and the rest 8-15, abs twice a
  week (cable crunch in B, hanging leg raises in C, added the same evening), one golf
  exercise a session, a light week from 8 February and a second block from 15 February;
  the weights carry over from the heavy block. Load it in production (Reference).
- **Golf:** fault finder with Mats's focus points first, 34 drills (4–10 per fault),
  the bag (`/golf/bag`, the "Bag" tab; it was "Profile" at `/golf/profile` until
  2026-11-14, which now redirects) with carry, a bar per club against the longest (ticks
  at a wedge's ½ and ¾), gaps and wedge ½/¾ swings, and swing videos read for their
  phases and a few measurements (`/golf/swings`). Handicap and main fault (14.8, slice)
  are edited in a dialog from the pencil on the fault finder, where they are used. New
  wedges 2026-11-14: Vokey SM11 48.12F, 52.12F, 56.12D (their carries guessed until Mats
  gives his).
- **Huskeliste:** a to-do list without due dates, with undo (`/todo`); the first five
  open ones show on home and can be ticked off there.
- **Baby** (hidden until needed): a countdown to a due date set in the app, with the
  pregnancy week, how big the baby is in cm and grams ("under 1 g" before week 8) and how
  far along (`/baby`). A drawing grows with its length; on the page it floats, its heart
  beats at the week's typical rate (Radiopaedia's figures, `domain/heart-rate.ts`), it
  kicks now and then and blinks once its eyes are open (week 28). The one loop in the
  app; less motion stops it, and home keeps the still drawing. Under it, how the mother
  may feel at that stage (`content/mother.ts`, from NHI, Helsedirektoratet and NHS). It
  starts hidden like golf; turn it on on the account page.
- **On a phone:** one tab bar at the bottom (the modules on home, home plus the module's
  pages inside one); rows and buttons answer a tap; 44 px controls; toasts at the top.
- **Instant start** (2026-11-06): a service worker (vite-plugin-pwa, Workbox, set up in
  `vite.config.ts`) keeps each deploy's app, code, styles and Latin fonts on the phone and
  opens the app from them at once. A newer deploy installs behind it and waits; the next
  page change loads that page afresh, and the start takes the waiting deploy before
  anything draws (`src/lib/service-worker.ts`). The last API answers are kept in
  IndexedDB for a week (`src/lib/query-persist.ts`): a page shows them at once and the
  thin line at the top shows while fresh ones are fetched (after 30 s, `staleTime`).
  They are dropped when the API or the queries change (`scripts/data-version.ts`, a hash
  of `server/`, contracts and queries), so a deploy of pages only keeps them; signing out
  drops them too. Offline, a line over the page says so and how old the data is; a
  change made offline waits while the app is open, and a toast says so. `/api` never
  goes through the worker. A failed session check no longer counts as signed out. No
  push yet.
- **Account:** language, theme, passkeys, password, other devices, AI credits left, and
  the crash log to copy.
- **Home** (2026-11-06): a card each, two abreast from `md` up: the
  training week (a dot per day trained, the weeks in a row at two or more, the next
  session to start), the baby countdown, the budget (net worth and its change, free to
  spend this month, and "Close October" until last month is recorded) and the to-dos.
- **Modules out of focus:** the account page shows or hides each module in the menu, the
  tab bar and on home, on the device (`src/lib/hidden-modules.ts`); golf and baby start
  hidden.
  A hidden module keeps its pages and data.
- **Order:** to-do, training, baby, budget, golf, in the sidebar and the tab bar; home has
  its own (`HOME_ORDER`).

## Next steps, in order

### Code review (2026-11-09)

A read of the whole repo (Mats asked "should anything be improved?"); every route scopes
its data to the signed-in user. Fixed 2026-11-10, each with a test that failed first
where one fits:

- A typed next set is no longer wiped when the set before it saves: the row is keyed on
  that set's numbers (`previousSetKey`), not its id, which changes from the temporary one
  to the real one. Seen in e2e (`e2e/workout.spec.ts`): the old key cleared an RPE typed
  while set 1 was saving.
- The set outbox is sent after any set that saves, every 15 s while something waits
  (one bar in the gym still counts as online), and before a finish; a finish waits until
  the workout's sets are saved (`SetsNotSavedError`), so the coach's memory and review see
  them. "Done" leaves as soon as the server answers, not after a refetch.
- zod 4.6.7 (GHSA-mrhx-c7xc-m3w5) and undici by `npm audit fix`. Left: esbuild (moderate)
  under drizzle-kit, a migration tool, fixed only by a breaking downgrade.
- Answers kept on the phone are dropped when the first session check says signed out.
- The market cron answers 500 when something was held and nothing could be stored, and a
  symbol Yahoo does not know counts as failed; its query aggregates trades and closes
  each on its own before the join.
- A trade can be changed (date, side, units, amount; not what was traded) and is refused
  if a sale would then exceed what is held. When the first trade lies before the first
  stored close or rate, prices are fetched again from that trade, not carried on from the
  latest, so moving a trade back in time fills the months before (2026-11-12).
- `GET /api/golf/swings` lists without keyframes; each swing's come from
  `GET /api/golf/swings/:id` (the list's thumbnails too, and the swing page).
- A finish sent twice is answered with the workout as it is, without running the memory
  and the review again. A set needs its `setNumber`, and a known exercise (shared or the
  user's own), else 422.
- `maxDuration` 300 s for the function in `vercel.json` (Hobby's most); a late service
  worker takeover no longer reloads an app already drawn.
- README up to date; the screenshots taken while working are untracked and ignored.

Left:

- [ ] Check in production's logs that the coach's memory is rewritten after a chat message:
      `waitUntil` called from inside the stream's callbacks may do nothing there.
- [ ] Run the new e2e (`e2e/workout.spec.ts`) against `vercel dev` with the e2e account;
      it passed against a local server (the API over PGlite, the built SPA), not yet
      against Neon.

Not read: the budget pages in depth, the golf pose and video code, Better Auth's
internals, and Vercel's live settings.

### 0. An exceptional app (asked 2026-11-06)

Mats was tired of the UI. He chose a refreshed brass look over a colour per module or a
light default; golf hidden (data kept); home with the training week, the budget this
month and to-dos; the month closed by confirming what the budget filled in. The
weather in Bergen was built and then dropped (Mats: not needed). Done: cards with a
hairline, a soft shadow and a sheen in the dark (`.bg-card.rounded-card`), larger page
titles, `eyebrow`, `figure` and `section-title` (section headings in the condensed face),
the new home, the next session and net worth as their page's card, and the month's cash
flow filled in from the budget ("Confirm month"). Then sharper and darker (Mats): radii
from 20 to 14 px on cards and 12 px elsewhere, buttons and the tab bar no longer pills,
the dark page near black (`#030404`) with cards a step up and a crisp hairline instead of
shadow and sheen. Then: net worth's chart in brass (one line, nothing to tell apart; the
charts with several series keep their contrasting colours), the overview's tiles on the
latest recorded month with "Close October" instead of a notice of zeros, the change on
home as a percentage too (shown with the amounts hidden, since the month it last moved),
and one "Ask the coach" on the next session instead of two. A review of every page
after that: the coach's chat (bubbles, the box, the sheet), chips and badges were still
pills and got the same corners; round stays only for dots, ticks, switches, progress bars
and the avatar. Left:

- [ ] Mats checks the instant and offline start on the iPhone (open the app once online,
      then again, then in flight mode).
- [ ] Mats checks it on the iPhone; the rest of the pages in the same refreshed look,
      page by page.
- [ ] Training: what to change there (Mats asked "anything we can fix?"); ideas in the PR.
- [ ] Budget has five tabs on a phone (Overview, Month, Items, Rental, Assets); Rental
      could move under Assets or Items. Mats to choose.
- [ ] Asset values on the month page are still typed one by one; a bank account that
      did not change could be kept with one tap.

Pruned 2026-10-24: what is built is in the status above, git history and the PRs; only
what is left stays here.

### 1. Smooth and professional, like Vercel's apps (asked 2026-11-05)

Mats: the app should feel as fast and smooth as Vercel's dashboard, and the menu is the
worst: it stutters. Done 2026-11-05 before this: the exercise animations and the
iPhone checks (both checked by Mats), and sets logged without a connection now survive
closing the app (`src/modules/training/set-outbox.ts`).

**What makes it stutter now** (read from the code, not yet measured on the phone):

- **Every page's code loads on the tap.** Routes are lazy and nothing fetches them ahead,
  so a tab does nothing visible until its chunk has downloaded, then the page appears.
- **Every page is mounted anew and slides in** (`key={pathname}` with `animate-page`,
  260 ms), and then shows skeletons while its data loads: two changes per tap.
- **The tab bar is rebuilt when you go into a module or out** (keyed by the module, with
  a 300 ms fade), and its tabs change from the modules to the module's pages.
- **The bar blurs what scrolls under it** (`backdrop-blur`), which is costly on an
  iPhone while scrolling.

**Plan, in order** (each step its own PR, checked on the iPhone before the next):

1. **The menu.** One tab bar that is never rebuilt: the current tab marked by an
   indicator that slides to it (transform only, ~200 ms), no fade, a solid background
   with a hairline border instead of the blur. Mats chooses first between:
   - (a) the bar as today, changing to the module's pages inside a module, or
   - (b) the modules always in the bar, and a module's pages as a row of tabs at the top
     of the page (as Vercel's own phone layout does), so the bar never changes.
2. **Pages that are there when you tap.** Fetch every page's code once the app has
   started and is idle; on the touch of a link (before the tap ends), fetch that page's
   data. Keep the current page on screen until the next is ready, with a thin progress
   line at the top only if it takes over 150 ms. Drop the slide-in; at most a short
   cross-fade (the View Transitions API, where Safari has it).
3. **Nothing jumps.** Skeletons shaped like what replaces them, shown only after
   150 ms; fixed heights for rows, figures with `tabular-nums`; check CLS in Speed
   Insights.
4. **A review of every page** (first pass 2026-11-05, from screenshots of every page at
   iPhone size against the real API over PGlite with example data, both themes):
   - Done: page actions (add, the amounts eye) always at the top right of the title,
     the subtitle under both (`PageHeader`), instead of wrapping under a long subtitle
     on some pages; the budget overview's eye in its title row as on the other budget
     pages ("Fyll inn" short on a phone); the workout's way back says "Trening", as
     every other says where it goes.
   - Done (Mats chose it): one add on every page, the standard brass button at the top
     right of the title opening a dialog (fixed items, rental, assets, exercises,
     swings); the assets' inline form is now a dialog, the rental's add is in the
     header also before the first unit. The to-do list keeps its input at the top.
   - The tab bar could stay hidden after leaving a page with a field focused (Safari
     sends no focusout for a removed field, so `data-typing` stayed on); every page
     change now puts the keyboard away and looks again (`leaveTyping`).
5. **Measure.** Speed Insights (on since 2026-11-05; read it from 2026-11-12) and
   Lighthouse on throttled 4G: INP under 200 ms, CLS under 0.05, LCP under 2.5 s.

Mats chose Vercel's _feel_ only: the app keeps its look (Barlow, brass, the dark theme),
with small adjustments where they help (its colours too since 2026-12-23). The menu keeps its layout (a) for now.

Steps 1 and 2 done 2026-11-05: the tab bar is never rebuilt, one pill slides to the
current tab and follows the tap at once, with a solid background instead of the blur;
every page's code is fetched 1.5 s after the start; pages no longer slide in; a tab's
data is fetched when a finger touches it (on hover in the sidebar,
`ModuleNavItem.prefetch`); a thin line shows at the top when a page takes over 150 ms.
Step 3 begun: skeletons hold their place at once but show only after 150 ms. Left of
it: skeletons shaped like what replaces them, found page by page in step 4.

### 2. Performance on the phone

The start is about 190 kB compressed, pages load on their own, charts load when shown,
and a logged set shows at once (retried and held while offline). Left:

- [ ] Read Speed Insights (switched on 2026-11-05) from 2026-11-12.
- [ ] Lighthouse on throttled 4G for home, the workout logger, the month page and the
      asset page (LCP, INP, CLS).
- [ ] Cold starts and slow routes from Vercel's logs (the function and Neon both sleep).

### 3. Golf: fine-tune the swing analysis and coach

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

| Area      | Choice                                                                                                                              |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Base      | A clone of saldo-web with its history (Saldo is retired)                                                                            |
| Stack     | Saldo's: Vite+ SPA, React Router, TanStack Query, shadcn/ui, Hono in one Vercel Function, Drizzle                                   |
| Database  | Neon (`tyldum-db`, free, `fra1`)                                                                                                    |
| Auth      | Better Auth, password and passkeys, no sign-up                                                                                      |
| Modules   | `src/modules/<id>` and `server/modules/<id>`; the shell is built from `src/modules/index.ts`                                        |
| Ownership | Every `user_id` is `owner()` (references `auth_users`, cascade); single rows go through `server/db/owned.ts`, as in work.tyldum.app |
| API       | Each module under `/api/<id>`; the budget cron at `/api/cron/house-price-index`                                                     |
| Languages | English and Norwegian Bokmål, copy next to the code as `{ en, no }`, chosen on the account page                                     |
| Training  | Mats's rotation; programs are data in the repo (`src/modules/training/programs/`), loaded with a script                             |
| Golf      | Content is typed data in the repo (`src/modules/golf/content/`); only the profile lives in the database                             |
| Golf      | Swing videos stay on the phone; only measurements, keyframes and notes will reach the database                                      |
| AI        | AI Gateway with a "provider/model" string and the function's OIDC token, so there is no provider key                                |

### Design rules (from the redesign)

Sketches: https://claude.ai/artifact/S9jBJBzBwqvrWneX8NKvrd. Dark and light themes as
tokens in `src/index.css`; Barlow Condensed for headings and figures, Barlow for text;
one `page-title` size. Lists with thin dividers; home is cards (2026-11-06), other pages at
most one card per screen. Sharp
colours after Vercel and Linear (Mats, 2026-12-23, in place of brass and warm tones):
neutral black, white and greys, the main button black (white in the dark), and one blue
(`--highlight`) only for the current navigation item and small highlights, never large
surfaces. The app icon is black
with a white T in a blue ring; work.tyldum.app's has a violet ring around its W. On a phone one floating tab bar (hidden during a
workout): the modules on home, home plus the module's pages inside one; tapping the
current tab scrolls to the top. Rows answer a tap with `tap`, buttons with `press`;
nothing relies on hover. The sign-in page never names the
modules or shows data. Amounts sit behind one shared eye on home and the budget pages,
fields included. Controls are 44 px high on a phone, 36 px from `md` up. Every page sits
in the middle beside the sidebar in one of three widths: `max-w-xl` for one card,
`max-w-3xl` for lists and forms, `max-w-5xl` for overviews.

## Shared with work.tyldum.app

work.tyldum.app (`maattss/work-tyldum-app`) is built on the same stack and methods, and the
two are meant to stay alike: a pattern that works in one is copied to the other with the
same file name, and its PLAN.md lists the same. Shared now (2026-11-06):

- **Start:** the service worker, answers in IndexedDB dropped by `scripts/data-version.ts`,
  query defaults, the offline line.
- **Failures:** the crash log, crash notice and error screen, the reload of stale code.
- **API:** `onError` as JSON with Hono's refusals let through, `no-store` unless a route
  says otherwise, `csrf()`, the security headers in `vercel.json`.
- **Data:** `server/db/owned.ts` and `server/db/columns.ts`, tests against PGlite.
- **UI:** the shadcn primitives, the `index.css` utilities, `PageHeader`, `BackLink`,
  `HomeCard`, `NavigationProgress`, the tab bar; work uses violet where this app uses blue.
- **CI and ops:** check, migrations match the schema, test, build; Neon preview-branch
  cleanup; Speed Insights.

Only in work: `useApiMutation` with optimistic rows and `useAutosave`; here the lists add
and re-sort rows and free text has Save buttons, so they did not fit.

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
  production before migrating. Preview branches without an open PR are deleted when a PR
  closes, nightly and on demand (`.github/workflows/neon-branch-cleanup.yml`, with the
  org API key in the repository secret `NEON_API_KEY`); the job fails if Neon refuses
  the key. Preview deployments are kept for one day as a fallback. Local development uses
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
- **Security headers** (2026-11-06, as work.tyldum.app has had since 2026-10-12): a CSP
  in `vercel.json` with no inline scripts (the theme script is `public/theme.js`), no
  framing, `'wasm-unsafe-eval'` and `storage.googleapis.com` for the golf model, `blob:`
  for swing videos; nosniff, no-referrer, Permissions-Policy, COOP and HSTS. Every `/api`
  answer is `no-store` unless the route sets its own caching, and Hono's `csrf()` refuses
  form posts and bodiless requests from other origins, `work.tyldum.app` included.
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

- **Tests need a user row** since every `user_id` references `auth_users`: the test
  sign-in (`server/test/app.ts`) creates whoever `x-test-user` names, and tests that call
  repositories directly use `ensureTestUser` (`server/test/database.ts`).

- **`onError` must let Hono's own refusals through.** It answered every error as a 500,
  so the CSRF check's 403 (an `HTTPException`) came out as a 500; it now returns
  `error.getResponse()` for those.
- **One CSP refusal is expected:** zod checks whether `eval` is allowed
  (`Function("")` in a try) and validates without it when not. Harmless; work.tyldum.app
  shows the same.

- **A new service worker must not take over an open app.** Workbox removes the old
  deploy's files when the new worker activates, so a page the open app had not loaded yet
  then fails ("react error", and a crash notice on the next start). The new worker waits
  until the next page change, which loads that page afresh; the start then takes it
  before anything draws.
- **A top-level await in `main.tsx` doubles the start's files** (24 to 50: the bundler
  splits the shared code differently). Chain on a promise instead.
- **TanStack Query assumes online at the start** and hears only of changes after, so an
  app opened offline believes it is online; `main.tsx` sets it from `navigator.onLine`.
- **Test the service worker against `vp preview` with `/api` mocked**: the preview
  answers `/api` with index.html, which the app reads as signed out. Its answers carry
  `Vary: Origin`, so a cache lookup needs `ignoreVary`. A rebuild that changes only a
  comment changes no file, so no new worker.

- **A grid item's minimum width is its content's**, so one `truncate`d line inside a card
  on home widened the page past the phone's screen (and so did a glow positioned outside
  it). Home's grid uses `minmax(0, 1fr)` and `min-w-0`; check `scrollWidth` against the
  viewport on a phone-sized screen after layout changes.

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
  away (`min-width`, `appearance`, the dialog's grid: all tried 2026-10-24, and the field
  still ran past its dialog). `DateInput` (`src/components/ui/date-input.tsx`)
  draws the box and the value itself, with the native field invisible over it and clipped
  by it, so a tap still opens the phone's picker. `scripts/date-fields.test.ts` fails on a
  bare `type="date"` or `type="month"` anywhere else.
- **`Button asChild` takes exactly one child** (Radix Slot): nothing may render beside
  it, not even `false`.
- **A rejected Neon API key looked like success** until 2026-11-05: the cleanup job read
  Neon's 401 as "no branch", preview branches piled up to the free plan's ten, and
  every preview failed to get a database. The job now fails on any refused call.
- **The answers kept on the phone are written a second behind** (the persister's
  throttle), and a restored answer younger than 30 s is not fetched again, so a reload
  within a second of a change can show the page from before it. An e2e test that reloads
  waits for that (`e2e/workout.spec.ts`).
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
npx tsx scripts/load-training-program.ts --email <your email> --program winter-2027 --apply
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
