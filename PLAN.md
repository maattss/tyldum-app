# Saldo rewrite plan

A React/TypeScript rewrite of the Laravel/Livewire app in `maattss/budget-app`, which
stays untouched as the reference implementation. One commit per phase, reviewed between
phases.

## Decisions

| Area       | Choice                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Toolchain  | Vite+ (`vp`): Vite dev/build, Vitest, Oxlint, Oxfmt, type checks via `vp check`                         |
| App shape  | React SPA served as static files, plus Vercel Functions under `api/` returning JSON                     |
| Routing    | Client-side router (chosen in phase 3)                                                                  |
| UI         | Tailwind v4, shadcn/ui (Radix), light/dark toggle                                                       |
| Charts     | shadcn charts (Recharts). Unrecorded months render as gaps, never as zero                               |
| Database   | Neon Postgres via the Vercel Marketplace, Drizzle ORM and drizzle-kit migrations                        |
| Auth       | Clerk via the Vercel Marketplace, sign-ups restricted. Every function verifies the Clerk session itself |
| Money      | Stored as integer øre (`bigint`), not decimals                                                          |
| Validation | zod schemas shared by the SPA forms and the functions                                                   |
| Tests      | Vitest for domain logic and function handlers, Playwright smoke test                                    |
| Data       | No import from the Laravel app; a seed script provides demo data                                        |

## Phases

0. **Scaffold** — Vite+ React TS, Tailwind v4, shadcn, Saldo icons, SPA rewrite in
   `vercel.json`.
1. **Domain in pure TypeScript** — `AssetType` (liability flag, chart slot), money
   formatting and parsing (`1 234 kr`, `12k`, Norwegian input), carry-forward
   `valueAt`, `Portfolio` (totals, net worth, allocation), the 12-month window. Port
   `MoneyTest`, `PortfolioTest`, `ChartTest`, `CarryForwardTest`.
2. **Database and API** — Drizzle schema for `monthly_finances`, `assets`,
   `asset_values` with unique `(user, year, month)` and `(asset, year, month)`. Vercel
   Functions for reads and writes, every query scoped to the Clerk user id.
3. **Auth and shell** — Clerk sign-in, router, sidebar layout, theme toggle, `/` →
   dashboard.
4. **Month screen** — `?year=&month=` navigation, cash flow form with derived savings,
   per-asset values grouped owned/owed, blank deletes, thousands grouping while typing.
5. **Assets** — list with add, edit (rename/re-type), delete, sparklines; detail page
   with value history chart and recorded values table.
6. **Dashboard** — tiles, net worth area chart, income & spending columns, allocation
   bar, recent months.
7. **Deploy** — Vercel project, Neon and Clerk from the Marketplace, migrations on
   deploy, restrict Clerk sign-ups.
