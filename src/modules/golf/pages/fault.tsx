import { ChevronDown, ChevronRight, Eye, Lightbulb, Wrench } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { Collapse } from "@/components/collapse";
import { cn } from "@/lib/utils";
import { drillById } from "../content/drills";
import { drillsForFault, faultById } from "../content/faults";
import { DrillRow } from "../components/drill-row";
import type { Cause } from "../domain/types";
import { BackLink } from "@/components/back-link";

const en = {
  back: "Fault finder",
  notFound: "There is no such fault.",
  basics: "First, the basics",
  causes: "Likely causes, most common first",
  signs: "How to tell",
  why: "Why it happens",
  fix: "The fix",
  drills: "Drills",
  allDrills: (count: number) => `All ${count} drills for this fault`,
};

const no: typeof en = {
  back: "Feilsøking",
  notFound: "Den feilen finnes ikke.",
  basics: "Først det grunnleggende",
  causes: "Sannsynlige årsaker, de vanligste først",
  signs: "Slik kjenner du den igjen",
  why: "Hvorfor det skjer",
  fix: "Rettelsen",
  drills: "Drills",
  allDrills: (count: number) => `Alle ${count} drills for denne feilen`,
};

const messages = { en, no };

export function FaultPage() {
  const fault = faultById(useParams().id ?? "");
  const { locale } = useLocale();
  const t = useMessages(messages);
  // The cause a link asked for (a swing analysis's sign), else the most common, starts
  // open; the others are a tap away.
  const asked = useSearchParams()[0].get("cause");
  const [open, setOpen] = useState<string | null>(
    fault?.causes.find((cause) => cause.id === asked)?.id ?? fault?.causes[0]?.id ?? null,
  );

  return (
    <div className="max-w-3xl">
      <BackLink to="/golf" label={t.back} history />

      {fault === undefined ? (
        <p className="text-muted-foreground text-sm">{t.notFound}</p>
      ) : (
        <>
          <h1 className="page-title">{fault.name[locale]}</h1>
          <p className="text-muted-foreground mb-5 text-sm">{fault.symptom[locale]}</p>

          <section className="bg-muted/50 mb-6 rounded-xl p-4">
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
              <Lightbulb className="size-4" />
              {t.basics}
            </h2>
            <p className="text-sm leading-relaxed">{fault.basics[locale]}</p>
          </section>

          <h2 className="mb-3 font-semibold">{t.causes}</h2>
          <ol className="space-y-3">
            {fault.causes.map((cause, index) => (
              <li key={cause.id}>
                <CauseCard
                  cause={cause}
                  number={index + 1}
                  expanded={open === cause.id}
                  onToggle={() => setOpen(open === cause.id ? null : cause.id)}
                />
              </li>
            ))}
          </ol>

          <Link
            to={`/golf/drills?fault=${fault.id}`}
            className="hover:text-highlight mt-4 flex min-h-11 items-center gap-1.5 text-sm font-medium"
          >
            <Wrench className="size-4" />
            {t.allDrills(drillsForFault(fault.id).length)}
            <ChevronRight className="text-muted-foreground size-4" />
          </Link>
        </>
      )}
    </div>
  );
}

function CauseCard({
  cause,
  number,
  expanded,
  onToggle,
}: {
  cause: Cause;
  number: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <section className="bg-card rounded-card">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="tap hover:bg-muted/50 flex w-full items-center gap-3 rounded-card p-4 text-left"
      >
        <span className="bg-muted flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
          {number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{cause.name[locale]}</span>
          <span className="text-muted-foreground block text-sm">{cause.fix[locale]}</span>
        </span>
        <ChevronDown
          className={cn(
            "text-muted-foreground size-4 shrink-0 transition-transform duration-300",
            expanded && "rotate-180",
          )}
        />
      </button>

      <Collapse open={expanded}>
        <div className="space-y-4 border-t p-4">
          <div>
            <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
              <Eye className="size-4" />
              {t.signs}
            </h3>
            <ul className="text-muted-foreground list-disc space-y-0.5 pl-5 text-sm">
              {cause.signs[locale].map((sign) => (
                <li key={sign}>{sign}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold">{t.why}</h3>
            <p className="text-muted-foreground text-sm">{cause.why[locale]}</p>
          </div>
          <div>
            <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
              <Wrench className="size-4" />
              {t.drills}
            </h3>
            <div className="-mx-4 divide-y border-y">
              {cause.drills.map((id) => {
                const drill = drillById(id);

                return drill ? <DrillRow key={id} drill={drill} className="px-4" /> : null;
              })}
            </div>
          </div>
        </div>
      </Collapse>
    </section>
  );
}
