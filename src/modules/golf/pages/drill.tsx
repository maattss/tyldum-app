import { Clock, Package } from "lucide-react";
import { Link, useParams } from "react-router";
import { Notice } from "@/components/notice";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { DifficultyDots } from "../components/drill-row";
import { drillById } from "../content/drills";
import { faultsForDrill } from "../content/faults";
import { CATEGORY_LABELS } from "../domain/kinds";
import { BackLink } from "@/components/back-link";

const en = {
  back: "Drills",
  notFound: "There is no such drill.",
  equipment: "You need",
  steps: "How to do it",
  watchFor: "Watch out for",
  helpsWith: "Helps with",
};

const no: typeof en = {
  back: "Drills",
  notFound: "Den drillen finnes ikke.",
  equipment: "Du trenger",
  steps: "Slik gjør du det",
  watchFor: "Pass på",
  helpsWith: "Hjelper mot",
};

const messages = { en, no };

export function DrillPage() {
  const drill = drillById(useParams().id ?? "");
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <div className="max-w-3xl">
      <BackLink to="/golf/drills" label={t.back} history />

      {drill === undefined ? (
        <p className="text-muted-foreground text-sm">{t.notFound}</p>
      ) : (
        <article className="space-y-6">
          <header>
            <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium tracking-wide uppercase">
              <span>{CATEGORY_LABELS[drill.category][locale]}</span>
              <DifficultyDots difficulty={drill.difficulty} withLabel />
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {drill.minutes} min
              </span>
            </p>
            <h1 className="page-title">{drill.name[locale]}</h1>
            <p className="text-muted-foreground mt-1">{drill.goal[locale]}</p>
          </header>

          {drill.equipment[locale].length > 0 && (
            <p className="flex items-center gap-2 text-sm">
              <Package className="text-muted-foreground size-4 shrink-0" />
              <span>
                <span className="font-medium">{t.equipment}:</span>{" "}
                {drill.equipment[locale].join(", ")}
              </span>
            </p>
          )}

          <section>
            <h2 className="mb-3 font-semibold">{t.steps}</h2>
            <ol className="space-y-3">
              {drill.steps[locale].map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="bg-muted flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                    {index + 1}
                  </span>
                  <span className="text-sm leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <Notice
            title={
              <span role="heading" aria-level={2}>
                {t.watchFor}
              </span>
            }
          >
            <ul className="list-disc space-y-1 pl-5">
              {drill.watchFor[locale].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Notice>

          <HelpsWith drillId={drill.id} />
        </article>
      )}
    </div>
  );
}

function HelpsWith({ drillId }: { drillId: string }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const links = faultsForDrill(drillId);

  if (links.length === 0) {
    return null;
  }

  return (
    <section>
      <h2 className="mb-2 font-semibold">{t.helpsWith}</h2>
      <ul className="flex flex-wrap gap-2">
        {links.map(({ fault, cause }) => (
          <li key={cause.id}>
            <Link
              to={`/golf/faults/${fault.id}`}
              className="press bg-muted hover:bg-muted/70 active:bg-muted/70 inline-flex min-h-11 items-center rounded-full px-4 text-sm"
            >
              {fault.name[locale]}: {cause.name[locale].toLowerCase()}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
