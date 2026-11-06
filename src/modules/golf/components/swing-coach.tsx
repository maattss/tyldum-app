import { ChevronRight, MessageCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { drillById } from "../content/drills";
import { type SavedSwing, useCoachSwing } from "../queries";

const en = {
  title: "The coach",
  ask: "Ask the coach",
  again: "Ask again",
  steps: [
    "Looking at the address…",
    "Looking at the top…",
    "Looking at impact…",
    "Looking at the finish…",
    "Reading the measurements…",
    "Choosing drills…",
  ],
  waitHint: "Usually 10 to 30 seconds.",
  failed: "The coach could not answer just now. Try again in a moment.",
  drills: "Drills for this swing",
  hint: "The coach sees the numbers above and the four keyframes, with your handicap and main fault.",
};

const no: typeof en = {
  title: "Coachen",
  ask: "Spør coachen",
  again: "Spør på nytt",
  steps: [
    "Ser på adressen …",
    "Ser på toppen …",
    "Ser på treffet …",
    "Ser på finishen …",
    "Leser målingene …",
    "Velger drills …",
  ],
  waitHint: "Tar vanligvis 10 til 30 sekunder.",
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
  const navigate = useNavigate();

  function ask() {
    coach.mutate({ id: swing.id, locale }, { onError: () => toast.error(t.failed) });
  }

  // Once, when the swing was just saved and has no reading yet.
  useEffect(() => {
    if (autoAsk && swing.coaching === null && !asked.current) {
      asked.current = true;
      // Used once: left in the history entry, a reload asked the coach again.
      void navigate(".", { replace: true, state: null });
      ask();
    }
  });

  const coaching = swing.coaching;

  return (
    <section className="space-y-3">
      <h2 className="section-title">{t.title}</h2>

      {coach.isPending ? (
        <Thinking swing={swing} steps={t.steps} hint={t.waitHint} />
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

/** How long each step of the waiting shows, in milliseconds. */
const STEP_MS = 2400;

/**
 * While the coach answers: the four keyframes with the one being looked at lit, a line
 * saying what it is doing, and the shape of the answer to come, so nothing jumps when it
 * arrives. The steps are a fair account of what the model is given, not a progress report:
 * the answer comes in one piece, so the last step stays until it does.
 */
function Thinking({ swing, steps, hint }: { swing: SavedSwing; steps: string[]; hint: string }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setStep((current) => Math.min(current + 1, steps.length - 1)),
      STEP_MS,
    );

    return () => clearInterval(timer);
  }, [steps.length]);

  // The first four steps are the keyframes, in phase order.
  const looking = step < swing.keyframes.length ? step : null;

  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        {swing.keyframes.length > 0 && (
          <div className="flex shrink-0 gap-1">
            {swing.keyframes.map((frame, index) => (
              <img
                key={frame.phase}
                src={frame.image}
                alt=""
                className={cn(
                  "h-12 w-9 rounded object-cover transition duration-500",
                  looking === index ? "ring-highlight opacity-100 ring-2" : "opacity-35",
                )}
              />
            ))}
          </div>
        )}
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative flex size-2 shrink-0">
            <span className="bg-highlight absolute inline-flex size-full animate-ping rounded-full opacity-60" />
            <span className="bg-highlight relative inline-flex size-2 rounded-full" />
          </span>
          <p key={step} className="animate-in fade-in text-sm font-medium duration-500">
            {steps[step]}
          </p>
        </div>
      </div>

      <div className="space-y-2" aria-hidden>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-2/3" />
        <div className="space-y-2 pt-2 pl-5">
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>

      <p className="text-muted-foreground text-xs">{hint}</p>
    </div>
  );
}
