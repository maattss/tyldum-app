import { useEffect, useRef } from "react";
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
  const strip = useRef<HTMLElement>(null);

  // A tab past the edge of the strip (Assets, on a phone) would be current but out of
  // sight; bring it in.
  useEffect(() => {
    strip.current
      ?.querySelector("[aria-current=page]")
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [pathname]);

  if (module === undefined || module.nav.length < 2 || focused) {
    return null;
  }

  return (
    <nav
      ref={strip}
      aria-label={module.name[locale]}
      className="-mx-5 mb-6 scroll-px-5 overflow-x-auto px-5 [scrollbar-width:none] md:hidden"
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
                // The underline grows from the middle when a tab becomes current.
                "relative flex min-h-11 items-end pb-2.5 text-[15px] whitespace-nowrap transition-colors active:text-foreground",
                "after:bg-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:transition-transform after:duration-300 after:ease-out",
                current
                  ? "text-foreground font-semibold after:scale-x-100"
                  : "text-muted-foreground hover:text-foreground after:scale-x-0",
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
