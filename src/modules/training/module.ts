import { CalendarCheck, ClipboardList, Dumbbell, MessageCircle, ScrollText } from "lucide-react";
import { lazy } from "react";
import type { AppModule } from "../types";

export const trainingModule: AppModule = {
  id: "training",
  path: "/training",
  icon: Dumbbell,
  name: { en: "Training", no: "Trening" },
  description: {
    en: "The next session of the rotation, logged set by set, with the weight to use today.",
    no: "Neste økt i rotasjonen, logget sett for sett, med vekten du skal bruke i dag.",
  },
  home: { kind: "card", Component: lazy(() => import("./components/home-card")) },
  nav: [
    {
      path: "",
      label: { en: "Next", no: "Neste" },
      icon: CalendarCheck,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.todayQuery)])),
    },
    {
      path: "/log",
      label: { en: "Log", no: "Logg" },
      icon: ScrollText,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.workoutsQuery)])),
    },
    {
      path: "/program",
      label: { en: "Program", no: "Program" },
      icon: ClipboardList,
      prefetch: (client) =>
        import("./queries").then((q) =>
          Promise.all([client.prefetchQuery(q.programsQuery), client.prefetchQuery(q.todayQuery)]),
        ),
    },
    {
      path: "/coach",
      label: { en: "Coach", no: "Coach" },
      icon: MessageCircle,
      prefetch: (client) =>
        import("./queries").then((q) =>
          Promise.all([
            client.prefetchQuery(q.coachMessagesQuery),
            client.prefetchQuery(q.todayQuery),
          ]),
        ),
    },
  ],
  routes: [
    {
      index: true,
      lazy: async () => ({ Component: (await import("./pages/next")).NextSessionPage }),
    },
    {
      path: "workouts/:id",
      // The logger has its own way back; the tab bar steps aside.
      handle: { focused: true },
      lazy: async () => ({ Component: (await import("./pages/workout")).WorkoutPage }),
    },
    {
      path: "program",
      lazy: async () => ({ Component: (await import("./pages/program")).ProgramPage }),
    },
    {
      path: "coach",
      lazy: async () => ({ Component: (await import("./pages/coach")).CoachPage }),
      // A chat of its own, as a phone's messages app: no tab bar under the conversation.
      handle: { focused: true },
    },
    {
      // Under the program, so the Program tab stays current: four tabs fit a phone.
      path: "program/exercises",
      lazy: async () => ({ Component: (await import("./pages/exercises")).ExercisesPage }),
    },
    {
      path: "log",
      lazy: async () => ({ Component: (await import("./pages/log")).LogPage }),
    },
  ],
};
