import { Suspense, useState } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { useSignedInUser } from "@/lib/session-hint";
import { modules } from "@/modules";

/** Home's own order: the next session and the due date at a glance, then the to-dos. */
const HOME_ORDER = ["training", "baby", "todo"];

/**
 * The front page: the day, then what each module wants to say, in HOME_ORDER: a card for
 * what to do next, or a row with a figure. A module with nothing for home is not on it.
 */
export function HomePage() {
  const { user } = useSignedInUser();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  // Read once: the page is not left open across midnight often enough to matter.
  const [today] = useState(() => new Date());
  const name = user?.name ?? "";
  const firstName = name.split(" ")[0] ?? "";
  const day = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(today);

  // Rows next to each other share a list; a card stands on its own between them.
  const groups: { kind: "card" | "row"; modules: typeof modules }[] = [];

  for (const module of HOME_ORDER.flatMap((id) => modules.filter((each) => each.id === id))) {
    const kind = module.home?.kind;
    const last = groups.at(-1);

    if (kind === undefined) {
      continue;
    }

    if (kind === "row" && last?.kind === "row") {
      last.modules.push(module);
    } else {
      groups.push({ kind, modules: [module] });
    }
  }

  return (
    <div className="max-w-xl space-y-7">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm first-letter:uppercase">{day}</p>
          <h1 className="page-title">{firstName ? t.greeting(firstName) : t.home}</h1>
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

      {groups.map((group) =>
        group.kind === "card" ? (
          group.modules.map((module) => {
            const Component = module.home!.Component;

            return (
              <Suspense key={module.id} fallback={<Skeleton className="h-24 rounded-card" />}>
                <Component />
              </Suspense>
            );
          })
        ) : (
          <div key={group.modules[0]!.id} className="divide-y">
            {group.modules.map((module) => {
              const Component = module.home!.Component;

              return (
                <Suspense key={module.id} fallback={<Skeleton className="my-4 h-6" />}>
                  <Component />
                </Suspense>
              );
            })}
          </div>
        ),
      )}
    </div>
  );
}
