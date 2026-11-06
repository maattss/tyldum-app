import { useQueryClient } from "@tanstack/react-query";
import { Home } from "lucide-react";
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigation } from "react-router";
import { useFocusedPage } from "@/lib/focused";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { cn } from "@/lib/utils";
import { QuickActions } from "@/components/quick-actions";
import { isCurrent, moduleForPath, prefetchPage, useVisibleModules } from "@/modules";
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
 *
 * Smooth as a native bar: it is never rebuilt, the current tab is marked by one pill
 * that slides to it, and it follows the tap at once (the page being opened, not the one
 * still shown while it loads).
 *
 * In glass (2026-11-06, Mats chose "B"): a capsule of icons where only the current tab
 * carries its name, in a brass lens, and beside it on home and the modules' level a round
 * button for what is done most (QuickActions). Blur stuttered on the old full-width bar; this one is smaller and on a
 * layer of its own, and has to be checked on the iPhone.
 */
export function MobileTabBar() {
  const location = useLocation();
  const navigation = useNavigation();
  // Where the tap goes, while its page is still on its way.
  const pathname = navigation.location?.pathname ?? location.pathname;
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  const focused = useFocusedPage();
  const module = moduleForPath(pathname);
  const modules = useVisibleModules();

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
      <div className="mx-auto flex max-w-md items-center gap-2.5">
        <Tabs set={inModule ? module.id : "modules"}>
          <TabLink tab={home} />
          {/* Inside a module, home is the way out rather than one of its pages. */}
          {inModule && <span aria-hidden className="bg-foreground/15 h-6 w-px shrink-0" />}
          {tabs.map((tab) => (
            <TabLink key={tab.to} tab={tab} />
          ))}
        </Tabs>
        {/* Inside a module its own pages need the room. */}
        {!inModule && <QuickActions />}
      </div>
    </nav>
  );
}

/**
 * The bar, with the pill under the current tab. The pill slides from tab to tab; when the
 * tabs themselves change (into a module or out) it moves without sliding, as sliding
 * between two different sets of tabs would point at nothing.
 */
function Tabs({ set, children }: { set: string; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; width: number; set: string } | null>(null);
  const slide = pill !== null && pill.set === set;

  // After every render (a tap changes which tab is current) and when the bar changes
  // size (turning the phone); set only when it moved, or it would render forever.
  useLayoutEffect(() => {
    const element = bar.current;

    if (!element) {
      return;
    }

    const measure = () => {
      const current = element.querySelector<HTMLElement>('[aria-current="page"]');
      const next = current ? { x: current.offsetLeft, width: current.offsetWidth, set } : null;

      setPill((before) =>
        before?.x === next?.x && before?.width === next?.width && before?.set === next?.set
          ? before
          : next,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  });

  const style: CSSProperties | undefined = pill
    ? { width: pill.width, transform: `translateX(${pill.x}px)` }
    : undefined;

  return (
    <div
      ref={bar}
      className="glass relative flex h-15 min-w-0 flex-1 items-center gap-0.5 rounded-full px-1.5"
    >
      {pill && (
        <span
          aria-hidden
          style={style}
          className={cn(
            "glass-lens absolute top-1.5 left-0 h-12 rounded-full",
            slide &&
              "transition-[transform,width] duration-200 ease-out motion-reduce:transition-none",
          )}
        />
      )}
      {children}
    </div>
  );
}

function TabLink({ tab: { to, label, icon: Icon, current } }: { tab: Tab }) {
  const client = useQueryClient();

  return (
    // Link, not NavLink: NavLink marks /training current on /training/log too, and the
    // pill must find exactly one current tab.
    <Link
      to={to}
      aria-current={current ? "page" : undefined}
      // The page's data on its way while the finger is still down (see prefetchPage).
      onPointerDown={() => prefetchPage(client, to)}
      onClick={(event) => {
        // As in iOS apps: tapping the tab you are on takes you to the top, not nowhere.
        if (current && window.location.pathname === to) {
          event.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }}
      aria-label={current ? undefined : label}
      className={cn(
        // Above the pill, which marks the current one. The others are an icon wide; the
        // current one takes the rest, for its name.
        "press relative flex h-12 items-center justify-center gap-1.5 rounded-full transition-colors",
        current
          ? "text-highlight min-w-0 flex-1 px-3.5"
          : "text-foreground/75 active:bg-foreground/10 w-11 shrink-0",
      )}
    >
      <Icon className="size-[22px] shrink-0" />
      {current && (
        <span className="animate-in fade-in truncate text-sm font-semibold duration-200">
          {label}
        </span>
      )}
    </Link>
  );
}
