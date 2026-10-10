import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { ScalePicker } from "../components/scale-picker";
import { formatNumber } from "../format";
import { trainingMessages } from "../messages";
import { useCheckIns, useSaveCheckIn } from "../queries";
import { NoProgram } from "./this-week";

const en = {
  title: "Check-in",
  subtitle: (week: number, program: string) => `Week ${week} · ${program}`,
  intro: "How is the week going? The coach reads this when it adjusts what comes next.",
  fatigue: "How tired are you?",
  fresh: "Fresh",
  exhausted: "Exhausted",
  sleep: "How have you slept?",
  badly: "Badly",
  well: "Well",
  days: "Days you can train next week",
  notes: "Anything else",
  notesPlaceholder: "Travel, a cold, a niggle in the knee…",
  save: "Save check-in",
  update: "Update check-in",
  saved: "Check-in saved.",
  fatigueRequired: "Say how tired you are first.",
  history: "Earlier check-ins",
  historyRow: (week: number) => `Week ${week}`,
  fatigueShort: "tired",
  sleepShort: "sleep",
  daysShort: (days: number) => (days === 1 ? "1 day" : `${days} days`),
};

const no: typeof en = {
  title: "Innsjekk",
  subtitle: (week: number, program: string) => `Uke ${week} · ${program}`,
  intro: "Hvordan går uka? Coachen leser dette når den justerer det som kommer.",
  fatigue: "Hvor sliten er du?",
  fresh: "Uthvilt",
  exhausted: "Utslitt",
  sleep: "Hvordan har du sovet?",
  badly: "Dårlig",
  well: "Godt",
  days: "Dager du kan trene neste uke",
  notes: "Noe annet",
  notesPlaceholder: "Reise, forkjølelse, et vondt kne…",
  save: "Lagre innsjekk",
  update: "Oppdater innsjekk",
  saved: "Innsjekk lagret.",
  fatigueRequired: "Si først hvor sliten du er.",
  history: "Tidligere innsjekker",
  historyRow: (week: number) => `Uke ${week}`,
  fatigueShort: "sliten",
  sleepShort: "søvn",
  daysShort: (days: number) => (days === 1 ? "1 dag" : `${days} dager`),
};

const messages = { en, no };

type CheckInData = NonNullable<ReturnType<typeof useCheckIns>["data"]>;

export function CheckInPage() {
  const checkIns = useCheckIns();
  const common = useMessages(trainingMessages);

  return (
    <div className="max-w-2xl">
      {checkIns.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-72" />
        </div>
      ) : checkIns.isError ? (
        <p className="text-destructive text-sm">{common.loadFailed}</p>
      ) : checkIns.data.week === null ? (
        <NoProgram />
      ) : (
        <CheckInForm data={checkIns.data} />
      )}
    </div>
  );
}

function CheckInForm({ data }: { data: CheckInData }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const existing = data.checkIn;
  const [fatigue, setFatigue] = useState<number | null>(existing?.fatigueLevel ?? null);
  const [sleep, setSleep] = useState<number | null>(existing?.sleepQuality ?? null);
  const [days, setDays] = useState<number | null>(existing?.availableDays ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const save = useSaveCheckIn();
  const week = data.week!;
  const earlier = data.history.filter((entry) => entry.weekId !== week.id);

  function submit() {
    if (fatigue === null) {
      toast.error(t.fatigueRequired);
      return;
    }

    save.mutate(
      {
        weekId: week.id,
        fatigueLevel: fatigue,
        sleepQuality: sleep,
        availableDays: days,
        notes: notes.trim() || null,
      },
      { onSuccess: () => toast.success(t.saved), onError: () => toast.error(common.saveFailed) },
    );
  }

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-muted-foreground text-sm">
          {t.subtitle(week.weekNumber, week.programName)}
        </p>
      </div>

      <div className="bg-card space-y-6 rounded-xl border p-5">
        <p className="text-muted-foreground text-sm">{t.intro}</p>
        <ScalePicker
          label={t.fatigue}
          value={fatigue}
          onChange={setFatigue}
          allowClear={false}
          lowLabel={t.fresh}
          highLabel={t.exhausted}
        />
        <ScalePicker
          label={t.sleep}
          value={sleep}
          onChange={setSleep}
          lowLabel={t.badly}
          highLabel={t.well}
        />
        <ScalePicker label={t.days} value={days} onChange={setDays} min={0} max={7} />
        <label className="block">
          <span className="mb-2 block text-sm font-medium">{t.notes}</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder={t.notesPlaceholder}
            rows={3}
            maxLength={1000}
            className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 w-full rounded-lg border bg-transparent px-2.5 py-2 text-base outline-none focus-visible:ring-3 md:text-sm"
          />
        </label>
        <Button onClick={submit} disabled={save.isPending}>
          <Check />
          {existing ? t.update : t.save}
        </Button>
      </div>

      {earlier.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold">{t.history}</h2>
          <ul className="divide-y rounded-xl border">
            {earlier.map((entry) => (
              <li key={entry.id} className="px-4 py-3 text-sm">
                <p className="font-medium">{t.historyRow(entry.weekNumber)}</p>
                <p className="text-muted-foreground tabular-nums">
                  {[
                    `${t.fatigueShort} ${formatNumber(entry.fatigueLevel, locale)}/10`,
                    entry.sleepQuality !== null ? `${t.sleepShort} ${entry.sleepQuality}/10` : null,
                    entry.availableDays !== null ? t.daysShort(entry.availableDays) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {entry.notes && <p className="text-muted-foreground mt-1">{entry.notes}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
