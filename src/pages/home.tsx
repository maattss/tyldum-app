import { Suspense, useState } from "react";
import { Link } from "react-router";
import { HomeRow } from "@/components/home-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { modules } from "@/modules";

/**
 * The front page: the day, then what each module wants to say. A module with something to
 * do next shows a card at the top; the rest show one figure each in a list under it.
 */
export function HomePage() {
  const { data: session } = useSession();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  // Read once: the page is not left open across midnight often enough to matter.
  const [today] = useState(() => new Date());
  const name = session?.user.name ?? "";
  const firstName = name.split(" ")[0] ?? "";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  const day = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(today);

  const cards = modules.filter((module) => module.home?.kind === "card");
  const rows = modules.filter((module) => module.home?.kind !== "card");

  return (
    <div className="mx-auto max-w-xl space-y-7">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm first-letter:uppercase">{day}</p>
          <h1 className="page-title">{firstName ? t.greeting(firstName) : t.home}</h1>
        </div>
        {/* The account lives here on a phone, where the tab bar has no room for it. */}
        <Link
          to="/account"
          aria-label={t.account}
          className="hover:border-highlight flex size-11 shrink-0 items-center justify-center rounded-full border text-[13px] font-semibold md:hidden"
        >
          {initials}
        </Link>
      </div>

      {cards.map((module) => {
        const Component = module.home!.Component;

        return (
          <Suspense key={module.id} fallback={<Skeleton className="h-44 rounded-[20px]" />}>
            <Component />
          </Suspense>
        );
      })}

      <div className="divide-y">
        {rows.map((module) => {
          const Component = module.home?.Component;

          return Component ? (
            <Suspense key={module.id} fallback={<Skeleton className="my-4 h-6" />}>
              <Component />
            </Suspense>
          ) : (
            <HomeRow key={module.id} to={module.path} label={module.name[locale]} />
          );
        })}
      </div>
    </div>
  );
}
