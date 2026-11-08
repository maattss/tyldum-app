import { onlineManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { ClearCacheOnUserChange } from "@/components/clear-cache-on-user-change";
import { AppErrorBoundary } from "@/components/crash-screen";
import { CrashNotice } from "@/components/crash-notice";
import { OfflineSaveNotice } from "@/components/data-status";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LocaleProvider } from "@/lib/i18n/provider";
import { noteEvent, noteLeaving, noteReactError, watchCrashes } from "@/lib/crash-log";
import { createQueryClient } from "@/lib/query-client";
import { persistOptions } from "@/lib/query-persist";
import { hasNewVersion, registerServiceWorker, takeWaitingVersion } from "@/lib/service-worker";
import { ThemeProvider } from "@/lib/theme/provider";
import { SetOutboxSync } from "@/modules/training/components/set-outbox-sync";
import { leaveTyping, watchTyping } from "@/lib/typing";
import { preloadPages, router } from "@/router";
import "./index.css";

// Before React starts, so a crash while starting is noted too.
watchCrashes();

const queryClient = createQueryClient();

// TanStack Query assumes online at the start and hears only of changes after; an app
// opened without a connection (the service worker starts it) must know at once.
// navigator.onLine can claim a connection that is not there, but never the reverse.
if (!navigator.onLine) {
  onlineManager.setOnline(false);
}

const updateTyping = watchTyping();

// Every page's code, a moment after the start has drawn, so no tap waits for it.
window.addEventListener("load", () => setTimeout(() => preloadPages(), 1500), { once: true });

// The app and its files kept on the phone, so it starts without waiting on the network.
registerServiceWorker();

// Where the app goes, so a crash's log says what led up to it.
let shown = location.pathname;

let leaving = false;

router.subscribe((state) => {
  // A newer deploy is waiting: open the next page afresh instead, which starts on the new
  // deploy (takeWaitingVersion). The page changing anyway, nothing is lost.
  const next = state.navigation.location;

  if (next && hasNewVersion()) {
    if (!leaving) {
      leaving = true;
      noteLeaving();
      location.assign(next.pathname + next.search + next.hash);
    }
    return;
  }

  if (state.navigation.state === "idle" && state.location.pathname !== shown) {
    shown = state.location.pathname;

    // A field left focused on the page just left must not keep the tab bar hidden.
    leaveTyping(updateTyping);
    noteEvent("page", { path: shown });
  }
});

// A newer deploy waiting from last time takes over before anything draws. Not a top-level
// await: that splits the start's code into twice as many files.
void takeWaitingVersion().then(() =>
  createRoot(document.getElementById("root")!, {
    // Without these React reports to the console only, which a phone never shows.
    onCaughtError: (error, info) => noteReactError("react error", error, info.componentStack),
    onUncaughtError: (error, info) => noteReactError("react error", error, info.componentStack),
  }).render(
    <StrictMode>
      <AppErrorBoundary>
        <ThemeProvider>
          <LocaleProvider>
            {/* The last answers from the phone first, then fresh ones (query-persist.ts). */}
            <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
              <ClearCacheOnUserChange />
              {/* Sets logged without a connection, sent once there is one. */}
              <SetOutboxSync />
              {/* A change made offline waits for the connection; say so. */}
              <OfflineSaveNotice />
              <TooltipProvider>
                <RouterProvider router={router} />
                <Toaster position="top-center" />
                <CrashNotice />
                {/* Web Vitals from real visits; switched on per project in Vercel. */}
                <SpeedInsights />
              </TooltipProvider>
            </PersistQueryClientProvider>
          </LocaleProvider>
        </ThemeProvider>
      </AppErrorBoundary>
    </StrictMode>,
  ),
);
