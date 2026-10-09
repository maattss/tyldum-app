import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Card } from "@/components/ui/card";
import { useSession } from "@/lib/auth-client";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { modules } from "@/modules";

/** The front page: a card per module, with shortcuts to its pages. */
export function HomePage() {
  const { data: session } = useSession();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  const firstName = session?.user.name.split(" ")[0] ?? "";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {firstName ? t.greeting(firstName) : t.home}
        </h1>
        <p className="text-muted-foreground">{t.homeSubtitle}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {modules.map((module) => (
          <Card key={module.id} className="gap-0 overflow-hidden py-0">
            <Link
              to={module.path}
              className="hover:bg-accent/50 flex items-center gap-4 p-5 transition-colors"
            >
              <span className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-2xl">
                <module.icon className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{module.name[locale]}</span>
                <span className="text-muted-foreground block text-sm">
                  {module.description[locale]}
                </span>
              </span>
              <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-label={t.open} />
            </Link>
            <div className="flex flex-wrap gap-2 border-t px-5 py-3">
              {module.nav
                .filter(({ path }) => path !== "")
                .map(({ path, label, icon: Icon }) => (
                  <Link
                    key={path}
                    to={module.path + path}
                    className="bg-muted text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                  >
                    <Icon className="size-3.5" />
                    {label[locale]}
                  </Link>
                ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
