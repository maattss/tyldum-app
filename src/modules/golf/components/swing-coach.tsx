import { ChevronRight, MessageCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { drillById } from "../content/drills";
import { type SavedSwing, useCoachSwing } from "../queries";

const en = {
  title: "The coach",
  ask: "Ask the coach",
  again: "Ask again",
  asking: "The coach is looking at the swing…",
  failed: "The coach could not answer just now. Try again in a moment.",
  drills: "Drills for this swing",
  hint: "The coach sees the numbers above and the four keyframes, with your handicap and main fault.",
};

const no: typeof en = {
  title: "Coachen",
  ask: "Spør coachen",
  again: "Spør på nytt",
  asking: "Coachen ser på svingen …",
  failed: "Coachen kunne ikke svare nå. Prøv igjen om litt.",
  drills: "Drills for denne svingen",
  hint: "Coachen ser tallene over og de fire nøkkelbildene, med handicapet og hovedfeilen din.",
};

const messages = { en, no };

/**
 * The swing coach's reading of a saved swing: what it shows, what to work on, and drills
 * from the library. Asked at once when the swing was just saved (`autoAsk`), else on a tap.
 */
export function SwingCoach({ swing, autoAsk }: { swing: SavedSwing; autoAsk: boolean }) {
  const t = useMessages(messages);
  const { locale } = useLocale();
  const coach = useCoachSwing();
  const asked = useRef(false);

  function ask() {
    coach.mutate({ id: swing.id, locale }, { onError: () => toast.error(t.failed) });
  }

  // Once, when the swing was just saved and has no reading yet.
  useEffect(() => {
    if (autoAsk && swing.coaching === null && !asked.current) {
      asked.current = true;
      ask();
    }
  });

  const coaching = swing.coaching;

  return (
    <section className="space-y-3">
      <h2 className="font-medium">{t.title}</h2>

      {coach.isPending ? (
        <div className="space-y-2" role="status">
          <p className="text-muted-foreground text-sm">{t.asking}</p>
          <Skeleton className="h-24" />
        </div>
      ) : coaching ? (
        <div className="space-y-4">
          <p>{coaching.summary}</p>
          <ul className="list-disc space-y-1.5 pl-5">
            {coaching.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          {coaching.drills.length > 0 && (
            <div>
              <h3 className="text-muted-foreground mb-1 text-sm font-medium">{t.drills}</h3>
              <ul className="divide-y border-y">
                {coaching.drills.map(({ id, why }) => {
                  const drill = drillById(id);

                  return drill ? (
                    <li key={id}>
                      <Link
                        to={`/golf/drills/${id}`}
                        className="tap hover:text-highlight flex min-h-14 items-center gap-3 py-3"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{drill.name[locale]}</span>
                          <span className="text-muted-foreground block text-sm">{why}</span>
                        </span>
                        <ChevronRight className="text-muted-foreground size-4 shrink-0" />
                      </Link>
                    </li>
                  ) : null;
                })}
              </ul>
            </div>
          )}
          <Button variant="outline" onClick={ask}>
            <RotateCcw />
            {t.again}
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Button size="cta" onClick={ask}>
            <MessageCircle />
            {t.ask}
          </Button>
          <p className="text-muted-foreground text-sm">{t.hint}</p>
        </div>
      )}
    </section>
  );
}
