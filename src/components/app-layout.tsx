import { Show } from "@clerk/react";
import { Navigate, Outlet, useLocation } from "react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

/**
 * The signed-in shell: sidebar, header and the current page.
 *
 * Signed-out visitors are sent to /sign-in and brought back afterwards. This is a
 * convenience, not the security boundary: the API checks the session on every request,
 * so a page rendered without one would get nothing but 401s.
 */
export function AppLayout() {
  const { pathname, search } = useLocation();
  // Clerk's <RedirectToSignIn> ran twice under StrictMode and nested the return URL inside
  // itself; a router redirect with one plain redirect_url is predictable.
  const signIn = `/sign-in?redirect_url=${encodeURIComponent(pathname + search)}`;

  return (
    <Show when="signed-in" fallback={<Navigate to={signIn} replace />}>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <header className="flex h-12 items-center border-b px-4">
            <SidebarTrigger />
          </header>
          <main className="p-4 md:p-6">
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </Show>
  );
}
