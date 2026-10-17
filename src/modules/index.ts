import { babyModule } from "./baby/module";
import { budgetModule } from "./budget/module";
import { golfModule } from "./golf/module";
import { todoModule } from "./todo/module";
import { trainingModule } from "./training/module";
import type { AppModule } from "./types";

/** Every module, in the order they appear in navigation. */
export const modules: AppModule[] = [
  budgetModule,
  trainingModule,
  golfModule,
  todoModule,
  babyModule,
];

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

export type { AppModule, ModuleNavItem } from "./types";
