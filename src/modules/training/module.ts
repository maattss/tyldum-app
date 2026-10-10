import {
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Dumbbell,
  MessageCircle,
  Smile,
} from "lucide-react";
import type { AppModule } from "../types";

export const trainingModule: AppModule = {
  id: "training",
  path: "/training",
  icon: Dumbbell,
  name: { en: "Training", no: "Trening" },
  description: {
    en: "A training program made for you, logged set by set at the gym, with a coach to adjust it.",
    no: "Et treningsprogram laget for deg, logget sett for sett på gymmet, med en coach som justerer det.",
  },
  nav: [
    { path: "", label: { en: "This week", no: "Denne uken" }, icon: CalendarCheck },
    { path: "/program", label: { en: "Program", no: "Program" }, icon: ClipboardList },
    { path: "/coach", label: { en: "Coach", no: "Coach" }, icon: MessageCircle },
    { path: "/check-in", label: { en: "Check-in", no: "Innsjekk" }, icon: Smile },
    { path: "/exercises", label: { en: "Exercises", no: "Øvelser" }, icon: BookOpen },
  ],
  routes: [
    {
      index: true,
      lazy: async () => ({ Component: (await import("./pages/this-week")).ThisWeekPage }),
    },
    {
      path: "workouts/:id",
      lazy: async () => ({ Component: (await import("./pages/workout")).WorkoutPage }),
    },
    {
      path: "program",
      lazy: async () => ({ Component: (await import("./pages/program")).ProgramPage }),
    },
    {
      path: "coach",
      lazy: async () => ({ Component: (await import("./pages/coach")).CoachPage }),
    },
    {
      path: "check-in",
      lazy: async () => ({ Component: (await import("./pages/check-in")).CheckInPage }),
    },
    {
      path: "exercises",
      lazy: async () => ({ Component: (await import("./pages/exercises")).ExercisesPage }),
    },
    {
      path: "start",
      lazy: async () => ({ Component: (await import("./pages/start")).StartPage }),
    },
  ],
};
