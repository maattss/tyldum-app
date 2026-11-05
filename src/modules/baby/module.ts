import { Baby } from "lucide-react";
import { lazy } from "react";
import type { AppModule } from "../types";

export const babyModule: AppModule = {
  id: "baby",
  path: "/baby",
  icon: Baby,
  name: { en: "Baby", no: "Baby" },
  description: {
    en: "The countdown to the due date, and how big the baby is this week.",
    no: "Nedtellingen til termin, og hvor stor babyen er denne uka.",
  },
  home: { kind: "row", Component: lazy(() => import("./components/home-row")) },
  // One page, so the phone's tab bar keeps the modules here.
  nav: [
    {
      path: "",
      label: { en: "Baby", no: "Baby" },
      icon: Baby,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.dueDateQuery)])),
    },
  ],
  routes: [
    {
      index: true,
      lazy: async () => ({ Component: (await import("./pages/baby")).BabyPage }),
    },
  ],
};
