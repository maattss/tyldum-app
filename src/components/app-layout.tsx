import { Navigate, Outlet, ScrollRestoration, useLocation } from "react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { OfflineNotice } from "@/components/data-status";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { NavigationProgress } from "@/components/navigation-progress";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useSignedInUser } from "@/lib/session-hint";

/**
 * The signed-in shell: sidebar (tab bar on phones), header and the current page.
 *
 * Signed-out visitors are sent to /sign-in and brought back afterwards. This is a
 * convenience, not the security boundary: the API checks the session on every request,
 * so a page rendered without one would get nothing but 401s.
 *
 * On start-up the page draws for the last signed-in user while the session is checked,
 * rather than after (see useSignedInUser); only a first visit waits for the check.
 */
export function AppLayout() {
  const { user, isPending } = useSignedInUser();
  const { pathname, search } = useLocation();

  if (!user && isPending) {
    return <StartingUp />;
  }

  // Anything without a user (null, or an error body from a misbehaving auth endpoint) is
  // signed out, rather than a crash further down.
  if (!user) {
    return <Navigate to={`/sign-in?redirect=${encodeURIComponent(pathname + search)}`} replace />;
  }

  return (
    <SidebarProvider>
      <NavigationProgress />
      <AppSidebar user={user} />
      <SidebarInset>
        {/* Phones have no header: the page starts with its own title, under the status bar. */}
        <header className="hidden h-12 items-center px-4 md:flex">
          <SidebarTrigger />
        </header>
        <main className="px-5 pt-[max(env(safe-area-inset-top),2.5rem)] pb-32 md:px-8 md:pt-4 md:pb-10">
          {/* Keyed by the path, so each page starts afresh. No animation: the next page
              replaces this one at once, as in a native app (a slide-in on every tap read as
              stutter). Each page sets its own width (max-w-xl for one card, 3xl for lists
              and forms, 5xl for overviews) and sits in the middle beside the sidebar. */}
          <OfflineNotice />
          <div key={pathname} className="*:mx-auto">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
      <MobileTabBar />
      {/* A new page opens at the top, and Back returns to where you were; without this a
          tab opened at the previous page's scroll position. */}
      <ScrollRestoration />
    </SidebarProvider>
  );
}

/**
 * While the session is checked: the mark in the middle of the screen. It waits a moment
 * before fading in, so a quick start goes straight to the page without a flash.
 */
function StartingUp() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <img
        src="/favicon.svg"
        alt=""
        className="animate-in fade-in-0 zoom-in-95 fill-mode-backwards size-10 delay-300 duration-500"
      />
    </div>
  );
}
