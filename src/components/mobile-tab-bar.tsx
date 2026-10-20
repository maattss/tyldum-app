import { Home } from "lucide-react";
import { NavLink, useLocation } from "react-router";
import { useFocusedPage } from "@/lib/focused";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { cn } from "@/lib/utils";
import { isCurrent, moduleForPath, modules } from "@/modules";
import type { ComponentType } from "react";

type Tab = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  current: boolean;
};

/**
 * The phone's only navigation, in place of the sidebar: a floating pill at the bottom.
 *
 * It follows where you are. On the home page it holds home and one tab per module;
 * inside a module with pages of its own it holds home and that module's pages instead,
 * so a phone never shows two rows of tabs (one at the top and one at the bottom, with
 * Safari's address bar under them). The account is reached from the avatar on the home
 * page. It steps aside on a focused page (a workout), which has its own way back.
 */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  const focused = useFocusedPage();
  const module = moduleForPath(pathname);

  if (focused) {
    return null;
  }

  const home: Tab = { to: "/", label: t.home, icon: Home, current: pathname === "/" };
  // A module with a single page (the to-do list) has nothing to switch between, so it
  // keeps the modules.
  const inModule = module !== undefined && module.nav.length > 1;
  const tabs: Tab[] = inModule
    ? module.nav.map(({ path, label, short, icon }) => ({
        to: module.path + path,
        label: (short ?? label)[locale],
        icon,
        current: isCurrent(pathname, module.path + path, path === ""),
      }))
    : modules.map((candidate) => ({
        to: candidate.path,
        label: candidate.name[locale],
        icon: candidate.icon,
        current: isCurrent(pathname, candidate.path, false),
      }));

  return (
    <nav
      aria-label={inModule ? module.name[locale] : t.navigation}
      // Out of the way while the keyboard is up (see typing.ts).
      className="fixed inset-x-4 bottom-[max(env(safe-area-inset-bottom),1.25rem)] z-40 in-data-typing:hidden md:hidden"
    >
      {/* Keyed by what it holds, so the tabs fade over when you go into a module or out. */}
      <div
        key={inModule ? module.id : "modules"}
        className="bg-card/95 supports-[backdrop-filter]:bg-card/80 animate-in fade-in mx-auto flex h-16 max-w-md items-center rounded-full border px-1.5 shadow-lg shadow-black/10 backdrop-blur duration-300"
      >
        <TabLink tab={home} />
        {/* Inside a module, home is the way out rather than one of its pages. */}
        {inModule && <span aria-hidden className="bg-border mx-0.5 h-7 w-px shrink-0" />}
        {tabs.map((tab) => (
          <TabLink key={tab.to} tab={tab} />
        ))}
      </div>
    </nav>
  );
}

function TabLink({ tab: { to, label, icon: Icon, current } }: { tab: Tab }) {
  return (
    <NavLink
      to={to}
      aria-current={current ? "page" : undefined}
      onClick={(event) => {
        // As in iOS apps: tapping the tab you are on takes you to the top, not nowhere.
        if (current && window.location.pathname === to) {
          event.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }}
      className={cn(
        "press flex h-13 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full transition-colors active:bg-muted/60",
        current ? "text-highlight bg-muted/60" : "text-muted-foreground",
      )}
    >
      <Icon className="size-[22px]" />
      <span
        className={cn(
          "max-w-full truncate px-0.5 text-[10px] leading-none",
          current && "font-semibold",
        )}
      >
        {label}
      </span>
    </NavLink>
  );
}
