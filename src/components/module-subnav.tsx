import { NavLink, useLocation } from "react-router";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { isCurrent, moduleForPath } from "@/modules";

/** On phones, where the sidebar is hidden: the current module's pages as a row of pills. */
export function ModuleSubnav() {
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const module = moduleForPath(pathname);

  if (module === undefined || module.nav.length < 2) {
    return null;
  }

  return (
    <nav className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] md:hidden">
      <div className="flex w-max gap-2">
        {module.nav.map(({ path, label, icon: Icon }) => {
          const to = module.path + path;
          const current = isCurrent(pathname, to, path === "");

          return (
            <NavLink
              key={to}
              to={to}
              end={path === ""}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap",
                current
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {label[locale]}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
