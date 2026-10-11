import { BookOpen, Flag, Stethoscope, UserRound } from "lucide-react";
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
    { path: "/drills", label: { en: "Drills", no: "Drills" }, icon: BookOpen },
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
      path: "drills",
      lazy: async () => ({ Component: (await import("./pages/drills")).DrillsPage }),
    },
    {
      path: "drills/:id",
      lazy: async () => ({ Component: (await import("./pages/drill")).DrillPage }),
    },
    {
      path: "profile",
      lazy: async () => ({ Component: (await import("./pages/profile")).ProfilePage }),
    },
  ],
};
