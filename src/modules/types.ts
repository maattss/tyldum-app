import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import type { Localized } from "@/lib/i18n/context";

type Icon = ComponentType<{ className?: string }>;

export type ModuleNavItem = {
  /** Relative to the module's path; "" is the module's own front page. */
  path: string;
  label: Localized;
  icon: Icon;
};

/**
 * A self-contained area of the app: budget, training, golf.
 *
 * A module owns its pages, components, domain logic and copy under
 * `src/modules/<id>`, and its routes, tables and repositories under
 * `server/modules/<id>`. The shell knows a module only through this definition: it
 * mounts the routes under `path`, and builds the home page card, the sidebar section,
 * the phone's tab and the module's own sub-navigation from the rest.
 */
export type AppModule = {
  id: string;
  /** Where the module lives, e.g. "/budget". */
  path: string;
  icon: Icon;
  name: Localized;
  description: Localized;
  nav: ModuleNavItem[];
  /** Child routes, relative to `path`. */
  routes: RouteObject[];
};
