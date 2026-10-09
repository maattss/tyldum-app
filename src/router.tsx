import { createBrowserRouter, Navigate } from "react-router";
import { AppLayout } from "@/components/app-layout";
import { NotFoundPage } from "@/pages/not-found";
import { SignInPage } from "@/pages/sign-in";

/**
 * Pages load on demand, so the charting library is only downloaded once a page that
 * draws a chart is opened, not as part of the sign-in screen.
 */
export const router = createBrowserRouter([
  { path: "/sign-in", element: <SignInPage /> },
  {
    element: <AppLayout />,
    // Shown while the first lazily loaded page arrives; the page's own skeletons take over.
    HydrateFallback: () => null,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      {
        path: "dashboard",
        lazy: async () => ({ Component: (await import("@/pages/dashboard")).DashboardPage }),
      },
      {
        path: "month",
        lazy: async () => ({ Component: (await import("@/pages/month")).MonthPage }),
      },
      {
        path: "assets",
        lazy: async () => ({ Component: (await import("@/pages/assets")).AssetsPage }),
      },
      {
        path: "assets/:id",
        lazy: async () => ({ Component: (await import("@/pages/asset")).AssetPage }),
      },
      {
        path: "account",
        lazy: async () => ({ Component: (await import("@/pages/account")).AccountPage }),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
