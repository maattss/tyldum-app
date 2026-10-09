import { Home, UserRound } from "lucide-react";
import { NavLink, useLocation } from "react-router";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { cn } from "@/lib/utils";
import { isCurrent, modules } from "@/modules";

/** The phone's navigation, in place of the sidebar: home, one tab per module, account. */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);

  const tabs = [
    { to: "/", label: t.home, icon: Home, current: pathname === "/" },
    ...modules.map((module) => ({
      to: module.path,
      label: module.name[locale],
      icon: module.icon,
      current: isCurrent(pathname, module.path, false),
    })),
    { to: "/account", label: t.account, icon: UserRound, current: pathname === "/account" },
  ];

  return (
    <nav className="bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-lg">
        {tabs.map(({ to, label, icon: Icon, current }) => (
          <NavLink
            key={to}
            to={to}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
              current ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" />
            <span className="max-w-full truncate">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
