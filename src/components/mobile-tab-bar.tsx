import { Home } from "lucide-react";
import { NavLink, useLocation } from "react-router";
import { useFocusedPage } from "@/lib/focused";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { cn } from "@/lib/utils";
import { isCurrent, modules } from "@/modules";

/**
 * The phone's navigation, in place of the sidebar: a floating pill of icons, home and one
 * per module. The account is reached from the initials on the home page. It steps aside
 * on a focused page (a workout), which has its own way back.
 */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  const focused = useFocusedPage();

  if (focused) {
    return null;
  }

  const tabs = [
    { to: "/", label: t.home, icon: Home, current: pathname === "/" },
    ...modules.map((module) => ({
      to: module.path,
      label: module.name[locale],
      icon: module.icon,
      current: isCurrent(pathname, module.path, false),
    })),
  ];

  return (
    <nav
      aria-label={t.navigation}
      className="fixed inset-x-6 bottom-[max(env(safe-area-inset-bottom),1.25rem)] z-40 md:hidden"
    >
      <div className="bg-card/95 supports-[backdrop-filter]:bg-card/80 mx-auto flex h-15 max-w-sm items-center justify-around rounded-full border shadow-lg shadow-black/10 backdrop-blur">
        {tabs.map(({ to, label, icon: Icon, current }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            aria-current={current ? "page" : undefined}
            className={cn(
              "press flex size-12 flex-col items-center justify-center gap-1",
              current ? "text-highlight" : "text-muted-foreground",
            )}
          >
            <Icon className="size-[22px]" />
            <span
              className={cn(
                "size-1 rounded-full bg-current transition-[scale,opacity] duration-300 ease-out",
                current ? "scale-100 opacity-100" : "scale-0 opacity-0",
              )}
            />
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
