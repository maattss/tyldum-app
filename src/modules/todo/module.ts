import { ListTodo } from "lucide-react";
import { lazy } from "react";
import type { AppModule } from "../types";

export const todoModule: AppModule = {
  id: "todo",
  path: "/todo",
  icon: ListTodo,
  name: { en: "To-do", no: "Huskeliste" },
  description: {
    en: "Things to remember to do, so they are not forgotten.",
    no: "Ting å huske på, så de ikke blir glemt.",
  },
  home: { kind: "row", Component: lazy(() => import("./components/home-row")) },
  nav: [
    {
      path: "",
      label: { en: "To-do", no: "Huskeliste" },
      icon: ListTodo,
      prefetch: (client) =>
        import("./queries").then((q) => Promise.all([client.prefetchQuery(q.todosQuery)])),
    },
  ],
  routes: [
    {
      index: true,
      lazy: async () => ({ Component: (await import("./pages/todo")).TodoPage }),
    },
  ],
};
