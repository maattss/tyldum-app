import { createBrowserRouter, Navigate } from "react-router";
import { AppLayout } from "@/components/app-layout";
import { AssetsPage } from "@/pages/assets";
import { DashboardPage } from "@/pages/dashboard";
import { MonthPage } from "@/pages/month";
import { NotFoundPage } from "@/pages/not-found";
import { SignInPage } from "@/pages/sign-in";

export const router = createBrowserRouter([
  // Clerk's sign-in flow has several steps, each on its own sub-path.
  { path: "/sign-in/*", element: <SignInPage /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "month", element: <MonthPage /> },
      { path: "assets", element: <AssetsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
