import { Navigate, Outlet, useLocation } from "react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { ModuleSubnav } from "@/components/module-subnav";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useSession } from "@/lib/auth-client";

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
        {/* Phones have no header: the page starts with its own title, under the status bar. */}
        <header className="hidden h-12 items-center px-4 md:flex">
          <SidebarTrigger />
        </header>
        <main className="px-5 pt-[max(env(safe-area-inset-top),2.5rem)] pb-32 md:px-8 md:pt-4 md:pb-10">
          <ModuleSubnav />
          {/* Keyed by the path, so each page eases in as it opens. */}
          <div key={pathname} className="animate-page">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
      <MobileTabBar />
    </SidebarProvider>
  );
}
