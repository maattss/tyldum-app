import { Building, CalendarDays, LayoutDashboard, PiggyBank, Repeat, Wallet } from "lucide-react";
import { lazy } from "react";
import type { AppModule } from "../types";

export const budgetModule: AppModule = {
  id: "budget",
  path: "/budget",
  icon: PiggyBank,
  name: { en: "Budget", no: "Budsjett" },
  description: {
    en: "Income and spending per month, what you own and owe, and net worth over time.",
    no: "Inntekter og utgifter per måned, hva du eier og skylder, og formue over tid.",
  },
  home: { Component: lazy(() => import("./components/home-card")) },
  nav: [
    {
      path: "",
      label: { en: "Overview", no: "Oversikt" },
      icon: LayoutDashboard,
      prefetch: (client) =>
        import("./queries").then((q) =>
          Promise.all([client.prefetchQuery(q.assetsQuery), client.prefetchQuery(q.financesQuery)]),
        ),
    },
    {
      path: "/month",
      label: { en: "Month", no: "Måned" },
      icon: CalendarDays,
      prefetch: (client) =>
        import("./queries").then((q) =>
          Promise.all([
            client.prefetchQuery(q.assetsQuery),
            client.prefetchQuery(q.financesQuery),
            client.prefetchQuery(q.itemsQuery),
            client.prefetchQuery(q.rentalsQuery),
          ]),
        ),
    },
    {
      path: "/items",
      label: { en: "Fixed items", no: "Faste poster" },
      short: { en: "Items", no: "Poster" },
      icon: Repeat,
      prefetch: (client) =>
        import("./queries").then((q) =>
          Promise.all([
            client.prefetchQuery(q.assetsQuery),
            client.prefetchQuery(q.itemsQuery),
            client.prefetchQuery(q.rentalsQuery),
          ]),
        ),
    },
    {
      path: "/rental",
      label: { en: "Rental", no: "Utleie" },
      icon: Building,
      prefetch: (client) =>
        import("./queries").then((q) =>
          Promise.all([
            client.prefetchQuery(q.assetsQuery),
            client.prefetchQuery(q.itemsQuery),
            client.prefetchQuery(q.rentalsQuery),
          ]),
        ),
    },
    {
      path: "/assets",
      label: { en: "Assets", no: "Eiendeler" },
      icon: Wallet,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.assetsQuery)])),
    },
  ],
  // Pages load on demand, so the charting library is only downloaded once a page that
  // draws a chart is opened.
  routes: [
    {
      index: true,
      lazy: async () => ({ Component: (await import("./pages/dashboard")).DashboardPage }),
    },
    {
      path: "month",
      lazy: async () => ({ Component: (await import("./pages/month")).MonthPage }),
    },
    {
      path: "items",
      lazy: async () => ({ Component: (await import("./pages/items")).ItemsPage }),
    },
    {
      path: "rental",
      lazy: async () => ({ Component: (await import("./pages/rental")).RentalPage }),
    },
    {
      path: "stocks",
      lazy: async () => ({ Component: (await import("./pages/stocks")).StocksPage }),
    },
    {
      path: "assets",
      lazy: async () => ({ Component: (await import("./pages/assets")).AssetsPage }),
    },
    {
      path: "assets/:id",
      lazy: async () => ({ Component: (await import("./pages/asset")).AssetPage }),
    },
  ],
};
