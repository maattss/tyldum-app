import { Suspense, useState } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { useSignedInUser } from "@/lib/session-hint";
import { cn } from "@/lib/utils";
import { useVisibleModules } from "@/modules";

/**
 * Home's own order (2026-11-06): the training week first, then the baby and the budget
 * side by side where there is room, then the to-dos.
 */
const HOME_ORDER = ["training", "baby", "budget", "todo"];

/**
 * The front page: the day, then a card from each shown module in
 * HOME_ORDER. Cards sit two abreast from md up; a wide one takes the whole row.
 */
export function HomePage() {
  const { user } = useSignedInUser();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  const visible = useVisibleModules();
  // Read once: the page is not left open across midnight often enough to matter.
  const [today] = useState(() => new Date());
  const name = user?.name ?? "";
  const firstName = name.split(" ")[0] ?? "";
  const day = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(today);
  const cards = HOME_ORDER.flatMap((id) =>
    visible.filter((module) => module.id === id && module.home),
  );

  return (
    <div className="relative isolate max-w-5xl">
      {/* A faint brass glow behind the greeting, the one flourish on the page. */}
      <div
        aria-hidden
        className="from-highlight/10 pointer-events-none absolute inset-x-0 -top-24 -z-10 h-64 rounded-full bg-radial to-transparent to-70% blur-2xl"
      />
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm first-letter:uppercase">{day}</p>
          <h1 className="page-title">
            {firstName ? t.greeting(firstName, today.getHours()) : t.home}
          </h1>
        </div>
        {/* The account lives here on a phone, where the tab bar has no room for it. */}
        <Link
          to="/account"
          aria-label={t.account}
          className="press hover:ring-highlight ring-offset-background shrink-0 rounded-full ring-offset-2 hover:ring-2 md:hidden"
        >
          <Avatar className="size-11" />
        </Link>
      </div>

      {/* minmax(0, 1fr): a long line in a card is cut short rather than widening the page. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        {cards.map((module) => {
          const { Component, wide } = module.home!;

          return (
            <div key={module.id} className={cn("min-w-0", wide && "md:col-span-2")}>
              <Suspense fallback={<Skeleton className="h-40 rounded-card" />}>
                <Component />
              </Suspense>
            </div>
          );
        })}
      </div>
    </div>
  );
}
