import { Navigate, Outlet, useLocation } from "react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useSession } from "@/lib/auth-client";

/**
 * The signed-in shell: sidebar, header and the current page.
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

  if (session === null) {
    return <Navigate to={`/sign-in?redirect=${encodeURIComponent(pathname + search)}`} replace />;
  }

  return (
    <SidebarProvider>
      <AppSidebar user={session.user} />
      <SidebarInset>
        <header className="flex h-12 items-center border-b px-4">
          <SidebarTrigger />
        </header>
        <main className="p-4 md:p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
