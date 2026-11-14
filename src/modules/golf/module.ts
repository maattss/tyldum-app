import { redirect } from "react-router";
import { BookOpen, Flag, Ruler, Stethoscope, Video } from "lucide-react";
import type { AppModule } from "../types";

export const golfModule: AppModule = {
  id: "golf",
  path: "/golf",
  icon: Flag,
  name: { en: "Golf", no: "Golf" },
  description: {
    en: "Find out why the ball does what it does, and the drills that fix it.",
    no: "Finn ut hvorfor ballen gjør som den gjør, og drillene som fikser det.",
  },
  nav: [
    {
      path: "",
      label: { en: "Fault finder", no: "Feilsøking" },
      icon: Stethoscope,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.golfProfileQuery)])),
    },
    { path: "/drills", label: { en: "Drills", no: "Drills" }, icon: BookOpen },
    {
      path: "/swings",
      label: { en: "Swings", no: "Svinger" },
      icon: Video,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.swingsQuery)])),
    },
    {
      path: "/bag",
      label: { en: "Bag", no: "Bag" },
      icon: Ruler,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.golfBagQuery)])),
    },
  ],
  routes: [
    {
      index: true,
      lazy: async () => ({ Component: (await import("./pages/faults")).FaultsPage }),
    },
    {
      path: "faults/:id",
      lazy: async () => ({ Component: (await import("./pages/fault")).FaultPage }),
    },
    {
      path: "drills",
      lazy: async () => ({ Component: (await import("./pages/drills")).DrillsPage }),
    },
    {
      path: "drills/:id",
      lazy: async () => ({ Component: (await import("./pages/drill")).DrillPage }),
    },
    {
      path: "swings",
      lazy: async () => ({ Component: (await import("./pages/swings")).SwingsPage }),
    },
    {
      path: "swings/video/:key",
      lazy: async () => ({ Component: (await import("./pages/swing-video")).SwingVideoPage }),
    },
    {
      path: "swings/:id",
      lazy: async () => ({ Component: (await import("./pages/swing")).SwingPage }),
    },
    {
      path: "bag",
      lazy: async () => ({ Component: (await import("./pages/bag")).BagPage }),
    },
    // The bag's page was "profile" until 2026-11-14; old links and saved tabs land on it.
    { path: "profile", loader: () => redirect("/golf/bag") },
  ],
};
