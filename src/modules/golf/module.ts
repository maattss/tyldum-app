import { BookOpen, Flag, ListChecks, Stethoscope, UserRound, Video } from "lucide-react";
import { lazy } from "react";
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
  home: { kind: "row", Component: lazy(() => import("./components/home-row")) },
  nav: [
    { path: "", label: { en: "Fault finder", no: "Feilsøking" }, icon: Stethoscope },
    { path: "/practice", label: { en: "Practice", no: "Øving" }, icon: ListChecks },
    { path: "/drills", label: { en: "Drills", no: "Drills" }, icon: BookOpen },
    { path: "/video", label: { en: "Video", no: "Video" }, icon: Video },
    { path: "/profile", label: { en: "Profile", no: "Profil" }, icon: UserRound },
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
      path: "practice",
      lazy: async () => ({ Component: (await import("./pages/practice")).PracticePage }),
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
      path: "video",
      lazy: async () => ({ Component: (await import("./pages/video")).VideoPage }),
    },
    {
      // Before `video/:id`, so "compare" is not taken for a video's id.
      path: "video/compare",
      lazy: async () => ({ Component: (await import("./pages/compare")).ComparePage }),
    },
    {
      path: "video/:id",
      lazy: async () => ({ Component: (await import("./pages/swing")).SwingPage }),
    },
    {
      path: "profile",
      lazy: async () => ({ Component: (await import("./pages/profile")).ProfilePage }),
    },
  ],
};
