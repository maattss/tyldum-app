import { babyModule } from "./baby/module";
import { budgetModule } from "./budget/module";
import { golfModule } from "./golf/module";
import { todoModule } from "./todo/module";
import { trainingModule } from "./training/module";
import type { QueryClient } from "@tanstack/react-query";
import { useHiddenModules } from "@/lib/hidden-modules";
import type { AppModule } from "./types";

/** Every module, in the order they appear in navigation. */
// In the order they matter now (2026-10-20): the menu, the tab bar and home follow it.
export const modules: AppModule[] = [
  todoModule,
  trainingModule,
  babyModule,
  budgetModule,
  golfModule,
];

/** The modules in the menu, the tab bar and on home: all but those hidden on the account page. */
export function useVisibleModules(): AppModule[] {
  const hidden = useHiddenModules();

  return modules.filter((module) => !hidden.includes(module.id));
}

/** The module a pathname belongs to, if any. */
export function moduleForPath(pathname: string): AppModule | undefined {
  return modules.find(
    (module) => pathname === module.path || pathname.startsWith(`${module.path}/`),
  );
}

/**
 * Whether a nav item is the current page. A module's front page matches only itself;
 * its other pages also match what is under them, so /budget/assets/12 highlights Assets.
 */
export function isCurrent(pathname: string, to: string, exact: boolean): boolean {
  return exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
}

/**
 * Fetch ahead the data of the page a link goes to, if it is a module's tab page (see
 * ModuleNavItem.prefetch). Called when a finger touches the link; failures are left to
 * the page, which asks again.
 */
export function prefetchPage(client: QueryClient, to: string): void {
  for (const module of modules) {
    const item = module.nav.find((candidate) => module.path + candidate.path === to);

    if (item?.prefetch) {
      void item.prefetch(client).catch(() => undefined);
      return;
    }
  }
}

export type { AppModule, ModuleNavItem } from "./types";
