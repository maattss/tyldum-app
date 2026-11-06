import { Suspense, useState } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { useSignedInUser } from "@/lib/session-hint";
import { cn } from "@/lib/utils";
import { useVisibleModules } from "@/modules";
import { WeatherCard } from "@/modules/weather/components/weather-card";

/**
 * Home's own order (2026-11-06): the training week first, then the baby and the budget
 * side by side where there is room, then the to-dos.
 */
const HOME_ORDER = ["training", "baby", "budget", "todo"];

/**
 * The front page: the day and the weather, then a card from each shown module in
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
        className="from-highlight/10 pointer-events-none absolute -inset-x-8 -top-24 -z-10 h-64 rounded-full bg-radial to-transparent to-70% blur-2xl"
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

      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2 lg:col-span-1">
          <WeatherCard />
        </div>
        {cards.map((module) => {
          const { Component, wide } = module.home!;

          return (
            <div
              key={module.id}
              className={cn(
                wide && "md:col-span-2",
                // Beside the weather from lg up, the training card is the row's other half.
                module.id === "training" && "lg:col-span-1",
              )}
            >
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
