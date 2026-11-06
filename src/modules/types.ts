import type { QueryClient } from "@tanstack/react-query";
import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import type { Localized } from "@/lib/i18n/context";

type Icon = ComponentType<{ className?: string }>;

export type ModuleNavItem = {
  /** Relative to the module's path; "" is the module's own front page. */
  path: string;
  label: Localized;
  /** A shorter label for the phone's tab bar, where a long one does not fit. */
  short?: Localized;
  icon: Icon;
  /**
   * Fetch the page's data ahead, when a finger touches its tab (before the tap ends), so
   * it is there or on its way when the page opens. Imports the module's queries itself,
   * so the start does not carry every module's code.
   */
  prefetch?: (client: QueryClient) => Promise<unknown>;
};

/**
 * A self-contained area of the app: budget, training, golf.
 *
 * A module owns its pages, components, domain logic and copy under
 * `src/modules/<id>`, and its routes, tables and repositories under
 * `server/modules/<id>`. The shell knows a module only through this definition: it
 * mounts the routes under `path`, and builds the home page, the sidebar section and the
 * phone's tab bar (the modules, or inside a module its pages) from the rest.
 */
export type AppModule = {
  id: string;
  /** Where the module lives, e.g. "/budget". */
  path: string;
  icon: Icon;
  name: Localized;
  description: Localized;
  nav: ModuleNavItem[];
  /**
   * The module's card on home; `wide` takes the whole row where cards sit two abreast.
   * Without it, the module is not on home. Lazy, so home does not load every module's
   * code up front.
   */
  home?: { wide?: boolean; Component: ComponentType };
  /** Child routes, relative to `path`. */
  routes: RouteObject[];
};
