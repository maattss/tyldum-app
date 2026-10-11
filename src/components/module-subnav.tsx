import { NavLink, useLocation } from "react-router";
import { useFocusedPage } from "@/lib/focused";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { isCurrent, moduleForPath } from "@/modules";

/**
 * On phones, where the sidebar is hidden: the current module's pages as quiet tabs with an
 * underline, scrolling sideways when they do not fit. Not during a workout.
 */
export function ModuleSubnav() {
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const module = moduleForPath(pathname);
  const focused = useFocusedPage();

  if (module === undefined || module.nav.length < 2 || focused) {
    return null;
  }

  return (
    <nav
      aria-label={module.name[locale]}
      className="-mx-5 mb-6 overflow-x-auto px-5 [scrollbar-width:none] md:hidden"
    >
      <div className="flex w-max min-w-full gap-6 border-b">
        {module.nav.map(({ path, label }) => {
          const to = module.path + path;
          const current = isCurrent(pathname, to, path === "");

          return (
            <NavLink
              key={to}
              to={to}
              end={path === ""}
              aria-current={current ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 pb-2.5 text-[15px] whitespace-nowrap",
                current
                  ? "border-foreground text-foreground font-semibold"
                  : "text-muted-foreground border-transparent",
              )}
            >
              {label[locale]}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
