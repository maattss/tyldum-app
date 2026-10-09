import { Link, Navigate, Outlet, useLocation } from "react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { ModuleSubnav } from "@/components/module-subnav";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useSession } from "@/lib/auth-client";
import { useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";

/**
 * The signed-in shell: sidebar (tab bar on phones), header and the current page.
 *
 * Signed-out visitors are sent to /sign-in and brought back afterwards. This is a
 * convenience, not the security boundary: the API checks the session on every request,
 * so a page rendered without one would get nothing but 401s.
 */
export function AppLayout() {
  const { data: session, isPending } = useSession();
  const { pathname, search } = useLocation();
  const t = useMessages(shellMessages);

  if (isPending) {
    return null;
  }

  // Anything without a user (null, or an error body from a misbehaving auth endpoint) is
  // signed out, rather than a crash further down.
  if (!session?.user) {
    return <Navigate to={`/sign-in?redirect=${encodeURIComponent(pathname + search)}`} replace />;
  }

  return (
    <SidebarProvider>
      <AppSidebar user={session.user} />
      <SidebarInset>
        <header className="flex h-12 items-center border-b px-4">
          {/* Phones navigate with the tab bar instead of the sidebar. */}
          <SidebarTrigger className="hidden md:inline-flex" />
          <Link to="/" className="flex items-center gap-2 font-semibold md:hidden">
            <img src="/favicon.svg" alt="" className="size-5" />
            {t.appName}
          </Link>
        </header>
        <main className="p-4 pb-28 md:p-6">
          <ModuleSubnav />
          <Outlet />
        </main>
      </SidebarInset>
      <MobileTabBar />
    </SidebarProvider>
  );
}
