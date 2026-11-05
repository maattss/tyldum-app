import { createBrowserRouter, type RouteObject } from "react-router";
import { AppLayout } from "@/components/app-layout";
import { RouteError } from "@/components/crash-screen";
import { modules } from "@/modules";
import { NotFoundPage } from "@/pages/not-found";

/**
 * The shell's own pages plus every module's routes, mounted under the module's path.
 * Pages load on demand, so a module's code is only downloaded once it is opened.
 */
const routes: RouteObject[] = [
  // Lazy as well: a signed-in start never needs the form or the passkey code.
  {
    path: "/sign-in",
    lazy: async () => ({ Component: (await import("@/pages/sign-in")).SignInPage }),
    HydrateFallback: () => null,
    errorElement: <RouteError />,
  },
  {
    element: <AppLayout />,
    // Any page's error, or its code failing to load, instead of a blank screen.
    errorElement: <RouteError />,
    // Shown while the first lazily loaded page arrives; the page's own skeletons take over.
    HydrateFallback: () => null,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import("@/pages/home")).HomePage }),
      },
      ...modules.map((module) => ({ path: module.path.slice(1), children: module.routes })),
      {
        path: "account",
        lazy: async () => ({ Component: (await import("@/pages/account")).AccountPage }),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes);

/**
 * Fetch every page's code once the app has started, so a tap opens its page at once
 * instead of waiting for the download (the pages stay separate files, so the start is as
 * small as before). Each import is fetched once; the router then finds it ready.
 */
export function preloadPages(list: RouteObject[] = routes): void {
  for (const route of list) {
    if (typeof route.lazy === "function") {
      void route.lazy().catch(() => {
        // Offline or a deploy in between: the tap will fetch it, as before.
      });
    }

    if (route.children) {
      preloadPages(route.children);
    }
  }
}
