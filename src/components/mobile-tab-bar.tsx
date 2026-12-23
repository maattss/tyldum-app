import { useQueryClient } from "@tanstack/react-query";
import { Home } from "lucide-react";
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigation } from "react-router";
import { useFocusedPage } from "@/lib/focused";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { cn } from "@/lib/utils";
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
 * still shown while it loads). A solid background, as blurring what scrolls under it
 * made scrolling stutter on an iPhone.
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
      <Tabs set={inModule ? module.id : "modules"}>
        <TabLink tab={home} />
        {/* Inside a module, home is the way out rather than one of its pages. */}
        {inModule && <span aria-hidden className="bg-border mx-0.5 h-7 w-px shrink-0" />}
        {tabs.map((tab) => (
          <TabLink key={tab.to} tab={tab} />
        ))}
      </Tabs>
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
      className="bg-card relative mx-auto flex h-16 max-w-md items-center rounded-2xl border border-(--card-border) px-1.5 shadow-lg shadow-black/20"
    >
      {pill && (
        <span
          aria-hidden
          style={style}
          className={cn(
            "bg-muted absolute top-1.5 left-0 h-13 rounded-xl",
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
      className={cn(
        // Above the pill, which marks the current one.
        "press relative flex h-13 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors",
        current ? "text-highlight" : "text-muted-foreground active:bg-muted/40",
      )}
    >
      <Icon className="size-[22px]" />
      <span
        className={cn(
          "max-w-full truncate px-0.5 text-[11px] leading-[1.3]",
          current && "font-semibold",
        )}
      >
        {label}
      </span>
    </Link>
  );
}
