import { Check, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/lib/i18n/context";
import { trainingMessages } from "../messages";
import { useCheckIns, useSaveCheckIn } from "../queries";
import { ScalePicker } from "./scale-picker";

const en = {
  title: "How is the week going?",
  intro: "The coach reads this when it adjusts what comes next.",
  doneTitle: "Checked in",
  fatigue: "How tired are you?",
  fresh: "Fresh",
  exhausted: "Exhausted",
  sleep: "How have you slept?",
  badly: "Badly",
  well: "Well",
  days: "Days you can train next week",
  notes: "Anything else",
  notesPlaceholder: "Travel, a cold, a niggle in the knee…",
  save: "Check in",
  change: "Change",
  saved: "Check-in saved.",
  fatigueRequired: "Say how tired you are first.",
  summaryFatigue: (level: number) => `tired ${level}/10`,
  summarySleep: (level: number) => `sleep ${level}/10`,
  summaryDays: (days: number) => (days === 1 ? "1 day next week" : `${days} days next week`),
};

const no: typeof en = {
  title: "Hvordan går uka?",
  intro: "Coachen leser dette når den justerer det som kommer.",
  doneTitle: "Sjekket inn",
  fatigue: "Hvor sliten er du?",
  fresh: "Uthvilt",
  exhausted: "Utslitt",
  sleep: "Hvordan har du sovet?",
  badly: "Dårlig",
  well: "Godt",
  days: "Dager du kan trene neste uke",
  notes: "Noe annet",
  notesPlaceholder: "Reise, forkjølelse, et vondt kne…",
  save: "Sjekk inn",
  change: "Endre",
  saved: "Innsjekk lagret.",
  fatigueRequired: "Si først hvor sliten du er.",
  summaryFatigue: (level: number) => `sliten ${level}/10`,
  summarySleep: (level: number) => `søvn ${level}/10`,
  summaryDays: (days: number) => (days === 1 ? "1 dag neste uke" : `${days} dager neste uke`),
};

const messages = { en, no };

/**
 * This week's check-in, on the week itself: a summary once done, the form before that or
 * when changing it. Hidden until the week's check-in is known, so it never flashes empty.
 */
export function CheckInCard() {
  const checkIns = useCheckIns();
  const [editing, setEditing] = useState(false);
  const t = useMessages(messages);

  if (!checkIns.data?.week) {
    return null;
  }

  const existing = checkIns.data.checkIn;

  if (existing && !editing) {
    return (
      <section className="bg-card flex items-start justify-between gap-3 rounded-xl border p-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Check className="text-primary size-4" />
            {t.doneTitle}
          </h2>
          <p className="text-muted-foreground text-sm tabular-nums">
            {[
              t.summaryFatigue(existing.fatigueLevel),
              existing.sleepQuality !== null ? t.summarySleep(existing.sleepQuality) : null,
              existing.availableDays !== null ? t.summaryDays(existing.availableDays) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {existing.notes && <p className="text-muted-foreground mt-1 text-sm">{existing.notes}</p>}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Pencil />
          {t.change}
        </Button>
      </section>
    );
  }

  return (
    <CheckInForm
      weekId={checkIns.data.week.id}
      existing={existing}
      onSaved={() => setEditing(false)}
    />
  );
}

type Existing = NonNullable<NonNullable<ReturnType<typeof useCheckIns>["data"]>["checkIn"]>;

function CheckInForm({
  weekId,
  existing,
  onSaved,
}: {
  weekId: number;
  existing: Existing | null;
  onSaved: () => void;
}) {
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [fatigue, setFatigue] = useState<number | null>(existing?.fatigueLevel ?? null);
  const [sleep, setSleep] = useState<number | null>(existing?.sleepQuality ?? null);
  const [days, setDays] = useState<number | null>(existing?.availableDays ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const save = useSaveCheckIn();

  function submit() {
    if (fatigue === null) {
      toast.error(t.fatigueRequired);
      return;
    }

    save.mutate(
      {
        weekId,
        fatigueLevel: fatigue,
        sleepQuality: sleep,
        availableDays: days,
        notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success(t.saved);
          onSaved();
        },
        onError: () => toast.error(common.saveFailed),
      },
    );
  }

  return (
    <section className="bg-card space-y-5 rounded-xl border p-4">
      <div>
        <h2 className="font-semibold">{t.title}</h2>
        <p className="text-muted-foreground text-sm">{t.intro}</p>
      </div>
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
          rows={2}
          maxLength={1000}
          className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 w-full rounded-lg border bg-transparent px-2.5 py-2 text-base outline-none focus-visible:ring-3 md:text-sm"
        />
      </label>
      <Button onClick={submit} disabled={save.isPending}>
        <Check />
        {t.save}
      </Button>
    </section>
  );
}
