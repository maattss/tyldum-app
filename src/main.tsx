import { ClerkProvider } from "@clerk/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { ClearCacheOnUserChange } from "@/components/clear-cache-on-user-change";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { clerkAppearance } from "@/lib/clerk-appearance";
import { ThemeProvider } from "@/lib/theme/provider";
import { router } from "@/router";
import "./index.css";

const publishableKey = import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!publishableKey) {
  throw new Error(
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is not set; run `vercel env pull .env.local`.",
  );
}

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ClerkProvider
        publishableKey={publishableKey}
        appearance={clerkAppearance}
        // Clerk navigates through React Router rather than reloading the page.
        routerPush={(to) => router.navigate(to)}
        routerReplace={(to) => router.navigate(to, { replace: true })}
        signInUrl="/sign-in"
        signInFallbackRedirectUrl="/dashboard"
        afterSignOutUrl="/sign-in"
      >
        <QueryClientProvider client={queryClient}>
          <ClearCacheOnUserChange />
          <TooltipProvider>
            <RouterProvider router={router} />
            <Toaster />
          </TooltipProvider>
        </QueryClientProvider>
      </ClerkProvider>
    </ThemeProvider>
  </StrictMode>,
);
