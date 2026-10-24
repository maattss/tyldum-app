# tyldum.app plan

One personal app for budget, training, golf and more, built as modules on Saldo's stack.
Work goes through a pull request: its preview gets its own database branch, CI checks it,
and merging to `main` deploys. Done work lives in git history and the PRs; this file keeps
what the app is now and what is left.

## Status — 2026-10-17

**Live:** https://tyldum.app (Mats signs in as `ma.tyldum@gmail.com`). The app is for
Mats alone: programs, profile and content are his, not a product for others.

- **Budget:** assets and liabilities with monthly values and an ownership share;
  automatic estimates (SSB's house price index, Vegvesen for the car); stock and fund
  accounts priced from their trades and the day's closes (Yahoo, Norges Bank, weekday
  cron); fixed items ("Faste poster": income from the payslip, costs, savings, monthly,
  quarterly or yearly); loans split into interest and principal from their terms; the
  month page with budget against actual; the rental flat with its result, tax, equity and
  return. Amounts hidden behind one eye. Mats's loans, fixed items and rental are entered
  (2026-10-17); prices arrive by the weekday cron.
- **Training:** Mats's rotation (program → phases → sessions A, B, optional C/K), next
  session with suggested weights across phases and deloads, the workout logger with a
  rest timer and undo, log, program, exercise library, and a coach on
  `anthropic/claude-haiku-5.5` through AI Gateway that can propose a session's
  exercises. Mid-session the coach opens in a sheet from the logger, sees what is
  logged, and a proposal can change today only (`training_workout_exercises`) or the
  program. **Vinter 2026/27** from 20 October (Volum, Tung styrke 1 from 1 December,
  Lett uke (jul) from 21 December, Tung styrke 2 from 28 December, Overgang og fart from
  1 March); loaded in production.
- **Golf:** fault finder with Mats's focus points first, 34 drills (4–10 per fault),
  the bag with carry, gaps and wedge ½/¾ swings, profile
  (handicap 15, main fault slice), and swing videos read for their phases and a few
  measurements (`/golf/swings`).
- **Huskeliste:** a to-do list without due dates, with undo (`/todo`); the first five
  open ones show on home and can be ticked off there.
- **Baby:** the countdown to the due date (7 June 2027), with the pregnancy week, how big
  the baby is in cm and grams ("under 1 g" before week 8; with a drawing that grows with
  its length) and how far along (`/baby`).
- **On a phone:** one tab bar at the bottom (the modules on home, home plus the module's
  pages inside one); rows and buttons answer a tap; 44 px controls; toasts at the top.
- **Account:** language, theme, passkeys, password, other devices, AI credits left.

## Next steps, in order

Reordered 2026-10-19: performance first, then the desktop, then pose analysis and the
swing coach. Practice and round logging is dropped for now. Steps 1 to 4 are built.
Reordered again 2026-10-20: **next is step 5**, a training coach that remembers, then
step 6, fine-tuning the swing analysis and coach (begun 2026-10-20: reading again, moving
a phase, the stuck reading; the rest wants the iPhone).

**Bug to look at first:** on 2026-10-20 the share prices still stopped at 16 October.
The market cron runs on weekdays at 22:30 UTC, so Monday the 19th should have added a
close. Either that run failed (Yahoo, a timeout, the cron secret) or stored nothing.
Read the cron's logs for 19 and 20 October in Vercel (`/api/cron/market-prices` returns
`failed` per symbol), and check the `parseCloses` change from 16 October against what
Yahoo answers now. Yahoo is not reachable from the coding sandbox, so this wants the
logs or a run from Vercel. Since 2026-10-20 the cron runs every hour on weekdays from
07:00 to 20:00 UTC (the day's price as it moves, stored as that day's close until the
real one replaces it), three times after New York closes (21:30, 22:30, 23:30) and
Saturday at 07:00 for Friday's fund prices. A failed run is caught by the next. The
Hobby plan allows a cron job once a day only, so these are 18 daily jobs on the same
path rather than one hourly job; Hobby runs each within its hour, not on the minute.

**A crash while finishing a workout (2026-10-23):** on the iPhone the whole app went
black on the way to finishing a session and had to be opened again; the sets were saved,
the workout was not finished. Nothing reached Vercel (a crash in the page never reaches
the server). The cause is not known. Since 2026-10-24 the app keeps a crash log on the
phone (`src/lib/crash-log.ts`): pages visited, failed requests, errors with their stack
and component, and whether the last run ended in view without leaving (Safari's process
dying). An error shows "Noe gikk galt" with "Åpne igjen" and "Kopier diagnose" instead
of a black screen; the next start after a crash says so in a toast with the log a tap
away, and the account page can copy it at any time. When it happens again, copy the log
and read it before changing code.

**Coach chat (asked 2026-10-24, built the same day):** it was not smooth mid-session:
the reply arrived whole after up to a minute (a forced tool call), and the sheet sat
wrongly over an iPhone's keyboard (the page showed between the message box and the
keyboard's bar, which are see-through around the keys). Now the reply streams as it is
written (`streamText`; POST `/coach` answers with lines of JSON, `coach-stream.ts`), a
change comes as a call to a "propose" tool, and the message sent shows at once. Closing
the sheet mid-reply does not lose it: the server still saves it. The coach's page and its
two sheets are one component, and both reach down behind the keyboard with the content
padded clear of it (`overKeyboard` in `typing.ts`). TanStack AI was considered: 1.0 came
out 2026-10-22, with a Vercel AI Gateway adapter, but it solves nothing the AI SDK
already in the app does not. Left: check the keyboard and the streaming on the iPhone.

**Menu and home (2026-10-20):** the modules are in the order that matters now: to-do,
training, baby, budget, golf. The sidebar, the tab bar and home follow it. Home has
the to-dos first, then the training card, then the baby countdown. The net worth and
handicap rows are gone.

### 1. Performance and smoothness review (M)

How fast and smooth the app is on the phone, and what to fix first.

Done in the first round (2026-10-19), from the build and the code; nothing measured on a
phone yet:

- The shared start (everything before a page) is about 190 kB compressed, mostly React
  DOM, React Router and TanStack Query, and every page already loads on its own.
- The budget's copy pulled the contract's schemas, and with them zod (25 kB compressed),
  onto the home page; the two form messages now live where no schema is imported.
- Recharts (90 kB compressed) loads only when a chart is on screen: the overview's and
  the asset page's charts are lazy with a placeholder of the same height, and the
  assets list's sparklines are plain SVG.
- Logging a set shows at once (optimistic, rolled back on an error), the rest timer
  starts with the tap, and the save is retried on a network error or a 5xx and held
  while the phone is offline. A logged set waiting for the server cannot be edited or
  deleted until it has an id.
- Vercel Speed Insights is in the app (`<SpeedInsights />` in `src/main.tsx`).

Left:

- [ ] **Switch on Speed Insights** in Vercel (project → Speed Insights → Enable; the
      Hobby plan includes it) and read the numbers after a week of use.
- [ ] **Measure on the phone:** Lighthouse on throttled 4G for home, the workout logger,
      the month page and the asset page (LCP, INP, CLS).
- [ ] **Cold starts and slow routes** from Vercel's logs (the function and Neon both
      sleep).
- [ ] **Offline beyond an open app:** a set logged offline is lost if the app is closed
      before the connection returns; persisting paused mutations would fix that, if it
      turns out to matter.

### 2. Desktop polish (M)

Done (2026-10-19), from screenshots of every page at 1280 and 1440 px, light and dark,
over test data:

- Every page sits in the middle of the room beside the sidebar (`*:mx-auto` in the app
  layout), in one of three widths: `max-w-xl` for one card (home, to-do, baby, golf
  profile), `max-w-3xl` for lists and forms, `max-w-5xl` for overviews (budget overview,
  assets, an asset, the workout logger).
- The month page puts cash flow and the budget side by side from `lg`; the workout
  logger shows its exercises in two columns from `lg`; the program shows a phase's
  sessions in two columns from `lg`.
- Rows that answered a tap but not a hover now do both (the training card on home, the
  program's phases, the bag, the fault page's causes).
- The estimate card's "Turn on" sits on the selects' line (see Gotchas, Radix select).
- Keyboard focus was checked on home, assets, the fault finder and the log: visible
  everywhere tabbed to.

Left: nothing known; look again once pose analysis adds its pages.

### 3. Golf: pose analysis

Done (2026-10-19), built and checked on Mats's own swing (down the line, 4K HEVC, 30 fps,
backlit):

- **Swings** (`/golf/swings`): add a video from the camera or the library; it stays on
  the phone in IndexedDB (`src/modules/golf/lib/video-store.ts`). A player with 0.25×,
  0.5× and 1×, a frame at a time, a scrubber and the four phases a tap away.
- **Reading** (`lib/pose.ts`) starts as soon as a video is added, with a way to choose
  another instead. MediaPipe's pose landmarker ("full" model) in the browser, in two
  passes: a quick look at 10 frames a second for where the swing is, then every frame of
  the swing (identical frames skipped), each drawn to a 720 px canvas first. About 130
  readings for a 6 s clip instead of 390; about 7 s on Mats's iPhone once the frame
  canvas stayed on the GPU and a 30 fps video was read at 30. Read from a hidden copy of
  the video, and the player gets a new `<video>` once read (an iPhone left it black).
  The runtime is bundled from `@mediapipe/tasks-vision` (pinned at 1.0.1); the model comes
  from Google's storage, pinned to version 1. Both load only when a swing is read.
- **Phases and measurements** (`domain/swing.ts`, tested on the recorded landmarks in
  `domain/fixtures/`): address, top, impact (the frame of impact, checked frame by
  frame), finish; spine angle at address and impact, hips toward the ball, head
  movement, and the hands' path between shoulder and hip height (over the top, the
  median of nine heights). Signs past a coach's line link to their cause in the fault
  finder (`?cause=`).
- **Noise, measured:** two readings of the same video differ by about 3 cm in the hands'
  path (wrists half hidden and blurred at 30 fps); at one height it was 15 against 5 cm,
  hence the band and a line at 8 cm. Spine angle, hips and head agreed within 1° and
  1 cm.
- **Saved swings** (`golf_swings`): date, club, camera angle, phases, measurements, notes
  and four 240 px keyframes; the video stays on the phone.

Left:

- [ ] **Try it on the iPhone** with a few more swings, face on as well: reading speed,
      HEVC seeking in Safari, and whether the lines hold for other clubs and light.
- [ ] Hip and shoulder turn were dropped: MediaPipe's depth from one camera read the
      shoulder turn at the top as 23°. Revisit only with a second camera angle or a
      better model.
- [ ] Left-handed swings are untested (the down-the-line direction is read from the
      hands at address, so they should work).

### 4. Golf: AI swing coach

Done (2026-10-19):

- **The swing coach** (`server/modules/golf/ai.ts`): a saved swing's measurements, its
  four keyframes, the club, the player's notes, handicap and main fault go to Claude
  Sonnet 5.5 (`anthropic/claude-sonnet-5.5` through AI Gateway). It answers with a
  summary, up to four points and up to three drills from the library by id (any other id
  is dropped). Saved with the swing (`golf_swings.coaching`); asked at once after saving,
  and again on a tap.
- **The training coach sees the golf** (`server/modules/golf/summary.ts`): handicap, main
  fault and what the latest swing analysis found, so it can serve rotation, mobility and
  power where the golf needs them.

Left:

- [ ] Try the swing coach in production on a few swings: whether its points are useful,
      and what a reading costs in AI Gateway credits.

### 5. Training: a coach that remembers, for the most progress (next)

Asked for 2026-10-20. The goal: the coach knows the training as a whole and steers the
next sessions by it. That means past sessions, what Mats has written to it, his notes,
and how a session felt. Before this step it saw much less:

- the last 6 workouts with their sets and effort (RPE), but not the workouts' notes or
  the notes on single sets;
- the last 20 messages of one conversation, which "Clear conversation" wipes;
- nothing from before those, and nothing it learnt along the way.

To do:

- [x] **How a session went** (2026-10-20): finishing asks one thing, "how did the
      session go?" from 1 to 6, and notes (`training_workouts.rating`). Energy, sleep
      and pain were asked at first and dropped the same day as too much to fill in. The
      coach's recent training shows the rating and notes, with the notes on single sets
      and their RPE, over the last 10 workouts instead of 6.
- [x] **Memory** (2026-10-20): `training_coach_memory`, plain text in five sections
      (lifts, body, how sessions go, preferences, goals and dates), rewritten by the
      training model after every finished or skipped workout and every exchange with
      the coach, after the response (`defer`, Vercel's `waitUntil`). It goes into every
      coach prompt; the coach page shows it (the brain button) to read and correct.
- [x] Clearing the conversation keeps the memory.
- [x] **Before the session** (2026-10-20): "Ask the coach about today" on the next
      session opens the coach, asked at once how today's should go. It sees the session
      with today's weights by the rule, the memory, the last sessions with their ratings
      and notes, and the progress per lift. A proposal starts the session with the change
      for today only ("Start with this") or goes into the program. A weight in a change
      for today is the weight to lift (the logger shows it as "from the coach, today");
      in the program it only sets where an exercise starts.
- [x] **Progress per lift** (2026-10-20): each lift's best set per workout as an
      estimated one-rep max (Epley, sets of 1 to 12 reps), over 16 weeks, and its trend
      (rising, stalled since, down since). On the log page and in every coach prompt.
- [x] Review (2026-10-21): two memory updates at once (two quick messages, or a
      correction meanwhile) read the same memory and the last save dropped the other's
      event. A rewrite now saves only over the memory it read (`replaceMemory`) and
      starts again from the newer one, up to three times.
- [ ] Try it all on real sessions: whether the memory stays useful and short, and what
      the coach's suggestions before a session are worth.

### 6. Golf: fine-tune the swing analysis and coach

Asked for 2026-10-19: it works, but not well enough, with many bugs. Start by going
through it on the iPhone with Mats and listing what goes wrong before changing code.
Known so far:

- [ ] The video on screen went black or froze after reading (the lines still moved);
      fixed by a new player element, but it came back twice in different forms, so
      check it on every change.
- [ ] "Hands outside" is noisy: 0.1, 3.6 and 4.9 cm for the same video depending on
      how it was read. Below the 8 cm line, but not a number to trust on its own.
- [ ] Phases and lines need checking on more swings: face on, other clubs, other light,
      a longer clip with walking up and waggles.
- [ ] The coach's answers and its waiting screen need trying on real swings, and its
      cost per reading measuring.
- [x] Read a video again ("Read again"), and move a phase by hand to the frame showing
      ("Move a phase here", only where the phases stay in order); the measurements
      follow, and the keyframes are made again on saving (2026-10-20).
- [x] A reading stuck at 1 % (2026-10-19): the player now clears its `src` once its
      element has left the page (also the one replaced after a reading), and a reading
      stops with "Try again" after three seeks in a row time out (2026-10-20). Check on
      the iPhone that it does not come back.
- [ ] The save form on the iPhone looks off: the club select's options have too much
      space, and a field sits outside its box. The date field now fills its box with the
      value at the left (Safari's own width and centring); check both against a
      screenshot from the phone.
- [x] Review of the swing pages (2026-10-20), fixed: a reading could hang for ever on a
      video that never loaded (now 15 s, and the model 60 s); the player held a second
      decoder of the same 4K video while reading (now a placeholder until read); the
      automatic retry waits a second; one pose model for every reading (each new one took
      a WebGL context); frames from seeks that gave up are skipped; saving could post a
      swing twice, and made keyframes from the player on screen (now a hidden copy, and
      none rather than a broken image); readings are kept apart from the videos in
      IndexedDB (version 2), so a moved phase no longer rewrites the 4K clip, and saves
      run one after another; adding a video says "Adding…" and hands the page the file
      itself; the save form's columns, date field and club list on a phone; frame steps
      no longer collapse when tapped fast; the coach is not asked again on a reload.
- [x] **Diagnostics** (2026-10-20): the swing pages note what happens (video picked,
      loaded, read, stalled, failed, player errors) on the phone; "Copy diagnostics" at
      the bottom of Swings and of a video copies it with the phone's browser, to paste
      to Claude.
- [ ] "Hands outside" is still computed from raw wrist midpoints with no regard for
      visibility; smooth the path and weigh by visibility, checked against Mats's test
      videos (he is to send 5 to 10 originals: down the line and face on, driver and
      irons, sun and cloud, one long clip with walking up and waggles).

### 7. Budget: shares and funds as one holding

Asked for 2026-10-20. On the net worth overview, every share and fund account (each
stock account, fund account, or whatever account it sits in) should add up to one line,
"Aksjer og fond", with its value and development over time. Following them now means
opening three views. Open it to see each account and instrument under it, with today's
change and the return since bought. The accounts stay as they are underneath; only the
overview groups them.

Built (2026-10-20), checked over mocked data on a phone and at 1280 px, not yet on
Mats's own accounts:

- [x] The overview's "What you own" shows every `stock` account as one line, "Aksjer og
      fond", with the number of accounts and today's change, where the first one stood.
- [x] `/budget/stocks` (`pages/stocks.tsx`, `domain/stocks.ts`): value now, today's
      change and the return since bought, the development over 12 months, and each
      account with its instruments (value, today's change, return). Every figure is the
      user's share, so instruments add up to their account and accounts to the total.
- [x] Today's change is the latest close against the one before, each at its own
      currency rate, on the units held now; on a weekend it is Friday's. The API now
      sends the close before the latest as well as the month ends (`monthEnds`).
- [x] The development day by day over 1 month, 3 months or a year, its axis fitted to
      the values (a line without the area wash); the API sends every close of the last
      year, and month ends before that (2026-10-21).
- [ ] Look at it on the phone with real prices: whether today's change matches the
      bank's, and whether the funds (a day behind, see Gotchas) read sensibly.

**Assets keep themselves up to date** (asked for 2026-10-20, built 2026-10-21):

- [x] An account with trades goes by its holdings: a value typed for a month no longer
      wins over the prices (it stands in only before the first trade or without a price).
      Values typed earlier are kept, not deleted.
- [x] The month page asks only for what is entered by hand (bank accounts, cash, other,
      and homes, cars and loans without an estimate or terms, with a link to set one up).
      Shares and funds, loans with terms and homes or cars with an estimate show their
      value and where it comes from (`isAutomatic`, `automaticSetup` in `portfolio.ts`).
- [x] "Override value" on an asset's page sets this month's value of a home, car or
      loan (the estimate or the repayment carries on from it), with a way back to the
      automatic value; "Update value" for one entered by hand.
- [x] "Adjust count" on each holding: the count the bank shows, saved as a purchase or
      sale today; a purchase needs what it cost, so the return stays right.
- [x] **Every value chart in detail** (2026-10-21): net worth on the overview, each asset
      and the shares and funds share one chart (`components/value-chart.tsx`): 1 month,
      3 months, 1 year or all, a point a day (a week over 400 days), an axis fitted to the
      values and the change over the period. Shares and funds move by the day; homes,
      cars and loans step with their month's estimate or repayment
      (`Portfolio.valueOn`, `totalOn`). An asset's chart now shows its estimates and
      prices, not only the values typed.
- [ ] Check on production which homes and cars have an estimate turned on, and that the
      loans have their terms.

### Later, maybe

- Golf video tools beyond what pose analysis needs: drawing on the video (lines, angles,
  a circle, a head-position box, a plane line) and two swings side by side, synced by a
  chosen frame.
- Golf practice and rounds (dropped 2026-10-19; the Practice page and its four session
  templates were removed 2026-10-20, as the drills page holds every drill): log a
  practice session with a timer; rounds with score, fairways (hit, missed left,
  missed right), greens in regulation, putts and penalties; trends, especially "drives
  missed right". Mulligan (`~/Developer/mulligan`) stays the scoring app.
- Chart market values on the asset page (the value history and trend show only typed
  values).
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
fields included. Controls are 44 px high on a phone, 36 px from `md` up.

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
