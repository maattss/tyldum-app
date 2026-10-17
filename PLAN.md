# tyldum.app plan

One personal app for budget, training and golf, built as modules on Saldo's stack. Work
goes through a pull request: its preview gets its own database branch, CI checks it, and
merging to `main` deploys.

## Status — 2026-10-17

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
  sessions, the bag with carry and gaps (clubs renamed, added, removed and their carry
  changed on the profile page; saved in `golf_profiles.bag`; wedges with ½, ¾ and full
  swing and a ladder of short distances), profile (handicap 15, main fault slice).
- **Huskeliste:** a to-do list without due dates (`/todo`).
- **Baby:** the countdown to the due date, with the pregnancy week, how big the baby is
  and how far along (`/baby`).
- **Motion:** pages ease in, presses give a little, sections fold open, the logged set
  and the rest timer arrive softly; none with reduced motion (`src/index.css`).
- **Account:** language, theme, passkeys, password, other devices, AI credits left.
- **On a phone** (#38, #39, 2026-10-16): rows and buttons answer a tap (`tap` and `press`;
  a phone never sees hover), controls a thumb can hit, a spinner on a button while it
  saves, toasts at the top. One tab bar at the bottom: the modules on home, and home plus
  the module's pages inside one. New pages open at the top, and tapping the tab you are on
  scrolls up. Asset rows open the asset, where it is edited and deleted.

## Next steps, in order

### 1. Mats (no code)

- [x] **A real gym session** with the rotation: start, log, rest timer, finish, and the
      next session's suggested weights. Note anything awkward on the phone. Before
      19 October if possible.
- [x] **Neon, Development** (2026-10-16): the integration's connection covers Production
      and Preview only (Vercel → Storage → tyldum-os → Projects → Update Project
      Connection), so production's database variables no longer reach `.env.local`; the
      lines `vercel env pull` kept were removed by hand. The `development` branch survived
      the change this time (migrated, the app loads).
- [x] **Neon, development branch** (2026-10-11): changing the integration replaced the
      `development` branch with a new one (from production, 20:19), so
      `DEVELOPMENT_DATABASE_URL` pointed at a deleted endpoint. It now points at the new
      branch; migrated, with the e2e account (new password in `.env.e2e`) and both
      programs loaded.
- [ ] **Neon, preview branches:** every PR's preview makes a branch, and the free plan
      allows ten. The Vercel-managed integration deletes one only when Vercel deletes the
      preview's last deployment; merging deletes nothing, so on 2026-10-17 the cap was
      reached and previews failed ("Resource provisioning failed"). Now:
      preview deployments are kept for 1 day (Vercel → Settings → Build and Deployment →
      Deployment Retention), and `.github/workflows/neon-branch-cleanup.yml` deletes
      `preview/<branch>` through Neon's API when a PR is merged or closed.
      **Mats:** create a Neon API key (Neon → Account settings → API keys) and add it as
      the repository secret `NEON_API_KEY` (GitHub → Settings → Secrets and variables →
      Actions); until then the workflow does nothing. And delete the merged PRs' branches
      by hand once (Neon → Branches, the `preview/…` ones; never `main` or `development`).
- [x] **AI Gateway budget:** $15 of credits bought on 2026-10-11; set a spend limit. The
      balance shows on the account page.
- [x] **Norwegian copy review:** skim the budget screens, especially SSB's housing-type
      names ("Småhus", "Blokkleilighet").

### 2. Polish, second round

From a review of the whole app on 2026-10-11, plus what the gym session turns up. Sizes
are S (an hour or less), M (a few hours).

**Training, before Tung styrke 1 on 1 December** (PR `training-polish`):

- [x] **Start weights across phases.** A phase without a target weight starts from the
      last working weight in an earlier phase ("from the last phase"); phases have a
      `deload` flag (migration 0010 sets it on Lett uke (jul)), where the suggestion is
      85 % of the last weight from a phase that was not a deload, rounded to the increment,
      and never rises. Tung styrke 2 picks up Tung styrke 1, skipping the light week.
- [x] **Opening a workout again keeps its notes and RPE**; they change only when sent.
- [x] **A finished workout shows only its logged sets** (still correctable), and "Done"
      goes to `/training`.
- [x] **At most one workout in progress** (migration 0011, a partial unique index): two
      taps start one workout, and opening an old one while another is open is a 409.
- [x] **Coach proposals keep what they leave out** (increment, superset, rest, RPE,
      notes); the prompt has the library and each exercise's increment, rest, RPE and
      notes; a proposal naming an exercise outside the library is dropped and the reply
      says so; nothing is created in the library any more.
- [x] **The coach keeps the message when the call fails**: it goes back in the box.
- [x] **Four tabs:** Øvelser is under Program (`/training/program/exercises`).
- [x] **Tung styrke 1's squat note** now says to start at the last weight of the phase
      before, as the logger suggests (migration 0012 changes the loaded program); the
      light week has only "Lett: ca. 85 % av sist."

**Speed and robustness** (PR `speed-robustness`):

- [x] **Queries:** no retry on a 4xx (a missing workout says so at once), at most two on a
      5xx or network error, 30 s `staleTime`; a 401 asks Better Auth for the session
      again, so the app layout sends the visitor to sign-in (`src/lib/query-client.ts`).
- [x] **Session check without a database read:** Better Auth's `session.cookieCache`
      (5 min). A session signed out elsewhere keeps working here for up to five minutes.
- [x] **Training front page:** programs listed once (current and upcoming picked from
      the list), the program tree's three queries at once, the workout detail's three
      queries at once.
- [x] **Outside calls:** timeouts on Vegvesen (10 s), SSB (30 s) and the AI call (60 s,
      `maxOutputTokens` 4000); a JSON `onError` instead of a bare 500; Vegvesen answers
      502 when it fails, and the asset's owner and type are checked before asking it.
- [x] **Program page after a delete:** back to the current program, the error state
      instead of a skeleton forever, `key={program.id}` on the view.
- [x] **CI catches schema drift:** `drizzle-kit generate` must find nothing new.
- [x] **SSB cron weekly** (Mondays). Still the whole table: estimates can reach back to
      any purchase date, and 6,600 rows a week is nothing.

**Simpler and tidier** (PR `simpler-tidier`):

- [x] **One way to build pages:** `PageHeader` (title, subtitle, actions) on every list
      page, `BackLink` (with `history`, back to wherever the visitor came from; the
      workout's says "Back"), `Chips` (44 px high, five copies replaced), `ListRow` (log,
      other sessions, faults, drills), `Notice` for cautions.
- [x] **The redesign's rules:** lists without cards (log, exercises, drills, other
      programs, program phases, the check-in), budget's panels and the asset page's
      sections as plain sections; no brass surfaces (logged-set ticks, session labels, drill
      step numbers, difficulty dots); a `--warning` token for the two amber boxes.
- [x] **Small UI fixes:** `AlertDialog` when discarding a workout; `aria-label` on the
      module sub-navigation; `useAssets`' `select` hoisted out of the hook.
- [x] **Deleted:** `scripts/import-saldo.ts`, `scripts/seed.ts` with the demo data and
      their npm scripts, `ui/card.tsx`, the breadcrumb; one `cn` import; the no-secret
      fallback in `api/index.ts` (it now refuses to start without the secret).
- [x] **One test app:** `server/test/app.ts`, `testApp(db, overrides)`.
- [x] **Leftovers from Saldo:** comments and test hosts, the Clerk-era comment on user
      ids, `.trim()` in `loadProgram`.

### 3. Budget: prices, a real budget and the rental

October 2026 is in production (2026-10-11): the two homes at the bank's estimates, three
stock and fund accounts, two mortgages and the student loan, plus the car, and October's cash
flow (net pay plus rent in; fixed costs plus 10 000 of other spending out). Mats enters
asset values by hand each month from screenshots of the bank apps. The aim: type only
what changes (a trade, a new loan term), and see each month what is left over,
for the household and for the rental flat on its own. Amounts are data in the app, never
in the repo.

**Ownership share (S-M), first:**

- [x] **`ownership_share_bp` on each asset** (migration 0014, default 100 %), set in the
      asset's edit dialog. Values are recorded for the whole asset; net worth, totals,
      allocation and the month page's sums count the share; lists show the share ("Bolig ·
      55 %", "55 % of …") and the asset page says what the share is worth.
- [x] **Production data** (2026-10-12): Fabrikkgaten at 55 % and its mortgage at 50 %,
      their history scaled to the whole and "(55 %)" dropped from the names; net worth
      unchanged (checked before and after).

**Prices for stocks and funds (M-L):**

- [x] **Sources checked** (2026-10-12): all ten instruments are on Yahoo's chart endpoint:
      `SBNOR.OL`, `OUTLT.OL`, `TSLA`, `SPCX` (SpaceX, listed on Nasdaq), `AAPL`, `MSTR`,
      and the funds by Morningstar id: DNB Teknologi A `0P00000MVB.IR`, KLP AksjeGlobal
      Indeks N `0P0001OPBL.IR`, Storebrand Global Indeks N `0P0001KO90.IR`, DNB Global
      Index A `0P0000PS3V.IR`. USD/NOK from Norges Bank.
- [x] **Trades rather than holdings:** `asset_trades` (date, buy or sell, units, kroner
      paid or received) on an asset of type stock, naming a shared `instruments` row
      (provider symbol, name, currency, kind). Holdings are the sum of the trades, so the
      units held in any month are known; average cost for the return.
- [x] **Market value:** a month without a typed value is units × the last close on or
      before the month's last day × Norges Bank's rate that day (`domain/market.ts`); the
      month in progress uses the latest close. A typed value still wins. A held instrument
      with no price leaves the month to the recorded values; the tile says the close's date.
- [x] **Prices by cron:** `/api/cron/market-prices` on weekdays at 22:30 UTC stores closes
      in `instrument_prices` and rates in `currency_rates`, and a new trade fetches its
      instrument's at once. Providers behind `PriceProvider` and `RateProvider`
      (`integrations/market.ts`), Yahoo and Norges Bank today.
- [x] **On the asset page:** holdings with value, return (kroner and per cent) and the
      close's date; a trade dialog (search by name, ticker or ISIN; buy or sell; date,
      units, kroner); the trades listed under a fold, deletable unless a later sale needs
      the purchase.
- [x] **Opening positions** (2026-10-12): all ten as a purchase on 9 October at the bank's
      cost price; the funds' units are value ÷ NAV on 8 October. Market value on 9 October
      matches the bank within 4 kr per account. From now on, only trades.
- [ ] Check after a few days that the cron answers from Vercel (Yahoo can refuse
      datacentre addresses); Vercel → Logs, `/api/cron/market-prices`.
- [ ] Later, maybe: chart market values on the asset page (the value history and trend
      show only typed values).

**Budget from recurring items (M-L):**

- [x] **Recurring items** (`/budget/items`, "Faste poster"): `budget_items` (migration 0017) with name, kind (income, cost, saving), amount each time it falls due, cadence
      (monthly, every 3 months, yearly) from a start month, an optional last month, and a
      category for costs (housing, food, transport, insurance, subscriptions, loans,
      other). The page shows the average month (a quarterly item counts a third), the
      items by kind, and the next 12 months' "free to spend" with the irregular bills
      named where they fall (`domain/budget-items.ts`).
- [x] **Income from the payslip** (migration 0018, `budget_items.payslip`): monthly
      income may be entered as pay before tax, benefits in kind, tax (table amount or
      percentage) and deductions after tax; the item's amount is the net pay, worked out
      by the API. A table amount is halved in December, as the tax tables are built for;
      a percentage applies to pay plus benefits in kind every month. Holiday pay (June) is
      not modelled: enter it as a yearly income item. Rent in is a plain income item.
- [x] **Loans split into interest and principal** (migration 0019, `asset_loans`): a
      mortgage or loan may have terms (rate, annuity or serial, the term amount, a fee).
      Its balance is then paid down one term a month from the last recorded value, and
      each month's term goes into the budget as interest and fees (a cost, category loans)
      and principal (a saving), at the user's share (`domain/loan.ts`, `loanItems`). Set on
      the loan's page; listed on Faste poster, linking back to it.
- [ ] **Mats:** enter the terms of the two mortgages and the student loan, and delete any
      fixed item that already covers them, or they are counted twice.
- [x] **The month view:** the month page has a Budget section: income, spending and
      saved, budget against what was recorded in `monthly_finances`, with the month's fixed
      costs, what is free to spend and the irregular bills due. Budgeted spending is
      everything but the planned saving.
- [ ] **Mats:** enter the real fixed items (pay, rent in, fixed costs, food, savings).
- [ ] Later, maybe: import of the bank's due-payments list or transactions (CSV or open
      banking) to suggest items; not before the manual model works.

**The rental flat (M):**

- [x] **A rental unit** (`/budget/rental`, "Utleie"; migration 0020, `rental_units`):
      the property and its loan, by asset, and the fixed items marked as belonging to it
      (`budget_items.rental_unit_id`, chosen in the item dialog).
- [x] **Monthly result** (`domain/rental.ts`): rent − costs − the loan's interest and fees
      = result before tax; 22 % tax on it (ordinary income; a loss saves 22 % on other
      income, as for a second home let out in full); cash left after tax and principal;
      principal shown as equity built. Equity (the user's share of the value less their
      share of the loan) and return on equity: the last 12 months' result after tax over
      the equity, price changes not counted.
- [x] **Months without a tenant and one-off costs** (`rental_events`), recorded as they
      happen: an empty month drops that month's rent, a one-off cost adds a cost, both in
      the rental's result and in the household budget. A yearly summary for the tax
      return: rent less costs for the rental form, interest apart (it is deducted with
      the rest of one's interest), month by month.
- [ ] **Mats:** add the rental with its property and mortgage, and mark its items. Enter
      amounts as your own share of them (rent, costs), as the budget does elsewhere; the
      loan's term is already counted at its share. A loan's interest only counts from its
      first recorded balance, so record the balance at the start of the year for a full
      year's figures.

### 4. Polish, third round (S), before more golf

From using the app on the phone, 2026-10-12:

- [x] **Amounts in fields follow the eye:** while amounts are hidden, a kroner field and its
      faded ≈ figure show dots until the field is tapped (typing in it is a choice to see
      that one figure). The month page has the eye too, and its totals, "Saved" and "Net
      worth" are hidden with it.
- [x] **Fields for a thumb:** inputs, selects and buttons are 44 px high on a phone and
      36 px from `md` up (shadcn's default is 32 px), with 16 px text on a phone so iOS
      does not zoom; the search fields, bag and rename fields lost their own heights.
- [x] **The training e2e test** confirms the discard in the `AlertDialog` rather than a
      browser dialog.

### 5. Golf: wedge carries (S)

- [x] **Wedges get three carries: ½, ¾ and full swing.** A club may have `half` and
      `threeQuarter` beside `carry` (in `golf_profiles.bag`, no migration), set in the
      club's dialog and checked to rise ½ < ¾ < full. The bag shows "½ 40 · ¾ 60" under
      the full carry, and **Short distances** lists every wedge swing in one ladder,
      longest first, marking a gap of 15 m or more. The default bag has the 50° (50, 75, 100) and 56° (40, 60, 80).
- [ ] **Mats:** the real ½ and ¾ carries for the 50° and 56° (and the PW, if wanted) in
      the bag on the profile page; a bag saved before this has none, and the defaults are
      only examples.

### 6. A to-do list (S-M)

- [x] **Huskeliste** (`/todo`, its own module, 2026-10-12): things to remember to do, no
      due dates. Write one and press Enter; tap the circle to tick it off (with Undo), tap
      the text to change it or delete it; done ones under a fold, where they can be opened
      again or deleted. Optimistic, so a tick is instant. `todos` table (migration 0016);
      the home page shows how many are open.

### 7. Golf: drills by fault (S-M)

- [x] **Which drills for which fault** (2026-10-12): the drill library has a fault
      picker (`/golf/drills?fault=slice`) that gathers a fault's drills from its causes,
      the most common cause's first; each fault page ends with "All n drills for this
      fault"; library rows name the faults a drill helps with. Every fault has 4–10
      drills (a content test checks at least four); short game, bunker and mental drills
      stay outside the fault finder, as before.

### 8. Polish, fourth round (S-M)

From a review of every screen on a 375 px phone, 2026-10-16:

- [x] **Feedback on a tap** (#38): a `tap` tint on rows and cards while the finger is
      down, the press effect on buttons that open a dialog too (Radix gives their trigger
      `aria-haspopup`), an active background on ghost and outline buttons, a `pending`
      spinner on `Button`, toasts at the top, clear of the tab bar.
- [x] **Targets and overlap** (#38): `sm`, `lg` and icon buttons 40–48 px on a phone; asset
      rows are one link and edit/delete moved to the asset's page; amount tiles two plus
      one on a phone (`StatGrid`); dialogs at the top on a phone, scrolling, with a 44 px
      close button; home rows tappable across their width; drill links as pills; the
      workout's buttons on even rows, with room for the rest timer.
- [x] **One tab bar** (#39): the modules on home, home plus the module's pages inside one
      (a `short` label where the name is long); the tabs at the top are gone;
      `ScrollRestoration`; tapping the current tab scrolls to the top.
- [x] **Undo** on deleting a logged set (one tap now, no confirmation) and a to-do, as
      ticking one off has.
- [x] **Long exercise names wrap** rather than being cut off (next, program, coach).
- [x] **The bag's club dialog:** Remove out of the footer, so three buttons do not stack.
- [x] **The coach's message box** stays at the bottom in a long conversation.
- [x] **One height for a page's main button** (`Button size="cta"`, `h-13` full width)
      and one card radius (`rounded-card`, a `--radius-card` token for the `rounded-[20px]`, `rounded-2xl` and hand-built
      tiles).

### 9. Training: drop the weekly check-in (S)

The coach chat is enough; the check-in card on Neste is one more thing to fill in.

- [x] **Removed** (2026-10-17): the check-in card on Neste, its queries and contract
      types, the `/check-ins` routes and `repositories/check-ins.ts`. `ScalePicker` stays
      (the finish page's effort scale uses it).
- [x] **The coach** no longer reads check-ins; its prompt says it learns how the week
      feels by asking in the chat.
- [x] **Migration 0021 drops `training_check_ins`** (its rows were only weekly scores).

### 10. Desktop polish (M)

The phone had its review; the desktop has not had one since the redesign.

- [ ] Every page at 1280 and 1440 px, light and dark: the sidebar (current item, the
      module's pages, collapsing), page widths (`max-w-4xl` / `max-w-5xl` differ by page),
      how wide tables and forms run, empty space beside a narrow column.
- [ ] Hover and focus: rows and cards show hover where a phone shows `tap`; keyboard
      focus is visible everywhere; dialogs centred at a sensible width.
- [ ] Layouts that only make sense on a phone (stacked tiles, full-width buttons) use
      the room on a desktop: the budget overview, the month page, the workout logger.

### 11. A countdown to the due date (S-M)

Mats and his partner are expecting; the due date is 7 June 2027 for now.

- [x] **A `baby` module** (2026-10-17) with one page and a row on home ("Termin · 233
      dager"), the last tab in the phone's tab bar.
- [x] **The page:** days left and the date; the pregnancy week ("Svangerskapsuke 7 ·
      6+5 · 1. trimester"); how big the baby is ("På størrelse med et blåbær", about
      length and weight; weeks 4–40 in `content/sizes.ts`, tested to be complete and only
      growing); a progress bar with the trimesters marked; on and after the date, "Termin
      i dag" and days over.
- [x] **The due date can change:** `pregnancies` (migration 0022, one row per user), set in
      a dialog on the page (`GET`/`PUT /api/baby`).
- [x] Gestational age is 280 days less the days left, on the phone's own calendar day
      (training's `domain/dates.ts`); trimesters end at 13+6 and 27+6
      (`domain/pregnancy.ts`, tested at the boundaries).
- [ ] **Mats:** enter the due date (7 June 2027) on `/baby` in production.

### 12. Golf: swing video tools

- [ ] Record with the phone camera (`<input type="file" accept="video/*" capture>`) or
      upload. Videos stay on the device (IndexedDB); nothing large goes to the server.
- [ ] Player: 0.25×/0.5×/1×, frame stepping, a scrubber that works with a thumb.
- [ ] Drawing on the video: lines, angles, a circle, a head-position box, a plane line.
- [ ] Side by side: two swings synced by a chosen frame (e.g. address or impact).

### 13. Golf: pose analysis

- [ ] MediaPipe Pose Landmarker in the browser (WASM), on the recorded video.
- [ ] Swing phases: address, top, impact, finish, with jump-to buttons.
- [ ] Measurements: spine angle at address vs impact, hip and shoulder turn, head
      movement, early extension; for the slice, over-the-top and shoulders open at impact.
- [ ] Say plainly what video cannot measure (club face, true path); these are signs, not
      launch-monitor numbers.
- [ ] `swing_analyses` table: date, club, camera angle, measurements (jsonb), notes,
      keyframe thumbnails (small, e.g. in Vercel Blob or as data URLs).

### 14. Golf: AI swing coach

- [ ] "Analyse my swing": measurements plus four keyframes to the coach's model; feedback
      and recommended drills from the library, saved with the analysis.
- [ ] The training coach can see golf data (e.g. rotation and mobility work).

### 15. Golf: practice and rounds

- [ ] Log a practice session from the Practice page's templates, with a timer.
- [ ] Rounds: score, fairways (hit, missed left, missed right), greens in regulation, putts,
      penalties. Mulligan (`~/Developer/mulligan`) stays the scoring app for now.
- [ ] Stats: trends over time, especially "drives missed right" for the slice.

### 16. Performance and smoothness review (M)

After the golf steps and before React Native: how fast and smooth the app is on the phone,
and what to fix in the web app first. The findings also say what a native app has to do
better.

- [ ] **Measure on the phone:** Lighthouse and Web Vitals (LCP, INP, CLS) on throttled
      4G for home, the workout logger, the month page and the asset page; Vercel Speed
      Insights for real numbers over a week.
- [ ] **Bundle:** size per route; lazy-load each module and heavy libraries (charts,
      MediaPipe, the video tools) so the first load carries only what home needs.
- [ ] **Rendering:** React Profiler on the workout logger, month page and bag; what
      re-renders on each keystroke or logged set; long lists.
- [ ] **Data:** optimistic updates where a tap should feel instant (logging a set,
      ticking off), prefetching the next page, skeletons that flash; slow API routes and
      missing indexes from Vercel's logs; cold starts.
- [ ] **Motion:** transitions at 60 fps on the phone, no layout shift when data arrives,
      scrolling and sheets without jank.
- [ ] **A poor connection:** what happens in the gym with one bar or none (a set logged
      offline, a retry, a clear message).
- [ ] Fix what is cheap; list the rest, with what React Native would change.

### 17. Later, maybe: a React Native app

Not the goal, an option: the app as a React Native app (Expo), easier to use in the gym and on the
golf course (offline logging, the rest timer and swing video on the phone). The Hono API
and its contract would stay; the web app keeps working. Only if the performance review
shows the web app cannot do what the gym and the course need.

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
- **Neon** `tyldum-os`, free plan, `fra1`, through the Vercel Marketplace. Each preview
  deployment gets its own Neon branch, and `PRODUCTION_DATABASE_HOST` (Preview) lets a
  preview build prove it is not on production before migrating. Local development uses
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
- **`Button asChild` takes exactly one child** (Radix Slot): nothing may render beside
  it, not even `false`.
- **The local database falls behind:** migrations run on deploys, not on `vercel dev`, so
  run `npm run db:migrate` after pulling new ones (0019–0020 were missing on
  2026-10-16, and the assets list answered 500).
- **`vercel env pull` keeps variables Vercel no longer sends** ("defined locally"), so
  remove such lines from `.env.local` by hand.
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
