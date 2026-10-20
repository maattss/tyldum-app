import { QueryClientProvider } from "@tanstack/react-query";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { ClearCacheOnUserChange } from "@/components/clear-cache-on-user-change";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LocaleProvider } from "@/lib/i18n/provider";
import { createQueryClient } from "@/lib/query-client";
import { ThemeProvider } from "@/lib/theme/provider";
import { watchTyping } from "@/lib/typing";
import { router } from "@/router";
import "./index.css";

const queryClient = createQueryClient();

watchTyping();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <LocaleProvider>
        <QueryClientProvider client={queryClient}>
          <ClearCacheOnUserChange />
          <TooltipProvider>
            <RouterProvider router={router} />
            <Toaster position="top-center" />
            {/* Web Vitals from real visits; switched on per project in Vercel. */}
            <SpeedInsights />
          </TooltipProvider>
        </QueryClientProvider>
      </LocaleProvider>
    </ThemeProvider>
  </StrictMode>,
);
