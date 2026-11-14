import { CalendarHeart, Heart, Pencil, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, type Locale, useLocale, useMessages } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { fromIsoDate, today } from "../../training/domain/dates";
import { BabyFigure } from "../components/baby-figure";
import { motherForWeek } from "../content/mother";
import { sizeForWeek } from "../content/sizes";
import { heartRateAt } from "../domain/heart-rate";
import { type PregnancyStatus, pregnancyOn } from "../domain/pregnancy";
import { babyMessages } from "../messages";
import { useDueDate, useRemoveDueDate, useSaveDueDate } from "../queries";

const en = {
  title: "Baby",
  dueOn: (date: string) => `Due ${date}`,
  daysLeft: "days to go",
  dayLeft: "day to go",
  dueToday: "Due today",
  overdue: (days: string) => `${days} past the due date`,
  week: (week: number) => `Week ${week}`,
  along: (weeks: number, days: number) => `${weeks}+${days}`,
  trimester: (trimester: number) =>
    `${trimester === 1 ? "First" : trimester === 2 ? "Second" : "Third"} trimester`,
  sizeOf: "About the size of",
  about: (length: string, weight: string | null) =>
    weight === null ? `about ${length}` : `about ${length} and ${weight}`,
  under: "under",
  heart: (bpm: number) => `The heart beats about ${bpm} times a minute`,
  mother: "Mother now",
  progress: "How far along",
  weekOf: (week: number) => `Week ${Math.min(week, 40)} of 40`,
  notYet: "The count begins 40 weeks before the due date.",
  empty: "Set the due date to start the countdown.",
  setDate: "Set the due date",
  change: "Change the due date",
  dialogHint: "From the scan or the midwife. It can be changed again later.",
  date: "Due date",
  save: "Save",
  cancel: "Cancel",
  saved: "Due date saved",
  saveFailed: "Could not save it. Try again.",
  remove: "Remove the due date",
  removed: "Due date removed",
  removeFailed: "Could not remove it. Try again.",
  invalid: "Choose a date.",
  loadFailed: "Could not load the due date. Try reloading.",
};

const no: typeof en = {
  title: "Baby",
  dueOn: (date: string) => `Termin ${date}`,
  daysLeft: "dager igjen",
  dayLeft: "dag igjen",
  dueToday: "Termin i dag",
  overdue: (days: string) => `${days} over termin`,
  week: (week: number) => `Svangerskapsuke ${week}`,
  along: (weeks: number, days: number) => `${weeks}+${days}`,
  trimester: (trimester: number) => `${trimester}. trimester`,
  sizeOf: "På størrelse med",
  about: (length: string, weight: string | null) =>
    weight === null ? `ca. ${length}` : `ca. ${length} og ${weight}`,
  under: "under",
  heart: (bpm: number) => `Hjertet slår ca. ${bpm} ganger i minuttet`,
  mother: "Mor nå",
  progress: "Hvor langt på vei",
  weekOf: (week: number) => `Uke ${Math.min(week, 40)} av 40`,
  notYet: "Nedtellingen starter 40 uker før termin.",
  empty: "Legg inn termindatoen for å starte nedtellingen.",
  setDate: "Legg inn termindato",
  change: "Endre termindato",
  dialogHint: "Fra ultralyden eller jordmor. Den kan endres igjen senere.",
  date: "Termindato",
  save: "Lagre",
  cancel: "Avbryt",
  saved: "Termindatoen er lagret",
  saveFailed: "Kunne ikke lagre. Prøv igjen.",
  remove: "Fjern termindatoen",
  removed: "Termindatoen er fjernet",
  removeFailed: "Kunne ikke fjerne den. Prøv igjen.",
  invalid: "Velg en dato.",
  loadFailed: "Kunne ikke hente termindatoen. Prøv å laste inn siden på nytt.",
};

const messages = { en, no };

/**
 * The countdown to the due date: days left, the pregnancy week, how big the baby is and
 * how far along, all worked out from the one date the user enters.
 */
export function BabyPage() {
  const dueDate = useDueDate();
  const { locale } = useLocale();
  const t = useMessages(messages);

  return (
    <div className="max-w-xl">
      <PageHeader
        title={t.title}
        subtitle={dueDate.data ? t.dueOn(formatDate(dueDate.data, locale)) : undefined}
      >
        {dueDate.data && <DueDateDialog dueDate={dueDate.data} />}
      </PageHeader>

      {dueDate.isPending ? (
        <Skeleton className="h-72 rounded-card" />
      ) : dueDate.isError ? (
        <p className="text-destructive text-sm">{t.loadFailed}</p>
      ) : dueDate.data === null ? (
        <div className="bg-card rounded-card flex flex-col items-start gap-4 p-5">
          <CalendarHeart className="text-highlight size-6" />
          <p>{t.empty}</p>
          <DueDateDialog dueDate={null} />
        </div>
      ) : (
        <Countdown dueDate={dueDate.data} />
      )}
    </div>
  );
}

function Countdown({ dueDate }: { dueDate: string }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(babyMessages);
  // Read once: the page is not left open across midnight often enough to matter.
  const [day] = useState(today);
  const status = pregnancyOn(dueDate, day);

  if (status === null) {
    return <p className="text-muted-foreground text-sm">{t.notYet}</p>;
  }

  return (
    <div className="space-y-6">
      <section>
        {status.daysLeft > 0 ? (
          <p className="flex items-baseline gap-3">
            <span className="font-heading text-[4.5rem] leading-none font-bold tabular-nums">
              {status.daysLeft}
            </span>
            <span className="text-muted-foreground text-lg">
              {status.daysLeft === 1 ? t.dayLeft : t.daysLeft}
            </span>
          </p>
        ) : (
          <p className="font-heading text-[2.75rem] leading-none font-bold">
            {status.daysLeft === 0 ? t.dueToday : t.overdue(common.days(-status.daysLeft))}
          </p>
        )}
        <p className="text-muted-foreground mt-3 text-[15px]">
          {t.week(status.pregnancyWeek)} · {t.along(status.weeks, status.days)} ·{" "}
          {t.trimester(status.trimester)}
        </p>
      </section>

      <Size status={status} locale={locale} />
      <Mother status={status} locale={locale} />
      <Progress status={status} />
    </div>
  );
}

function Size({ status, locale }: { status: PregnancyStatus; locale: Locale }) {
  const t = useMessages(messages);
  const size = sizeForWeek(status.pregnancyWeek);

  if (size === null) {
    return null;
  }

  const number = (value: number) =>
    new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 }).format(value);
  // Too little to weigh in the table's early weeks, but still worth a figure.
  const weight =
    size.weightG === null
      ? `${t.under} 1 g`
      : size.weightG >= 1000
        ? `${number(size.weightG / 1000)} kg`
        : `${number(size.weightG)} g`;

  const heartRate = heartRateAt(status.weeks + status.days / 7);

  return (
    <section className="bg-card rounded-card p-5 text-center">
      <BabyFigure
        pregnancyWeek={status.pregnancyWeek}
        lengthCm={size.lengthCm}
        heartRate={heartRate}
        animated
        className="mx-auto size-44 sm:size-56"
      />
      <p className="text-muted-foreground mt-4 text-[13px]">{t.sizeOf}</p>
      <p className="font-heading mt-0.5 text-[2rem] leading-tight font-bold">{size.like[locale]}</p>
      <p className="text-muted-foreground mt-1 text-sm">
        {t.about(`${number(size.lengthCm)} cm`, weight)}
      </p>
      {heartRate && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm">
          <Heart className="text-highlight size-4 fill-current" aria-hidden />
          {t.heart(heartRate)}
        </p>
      )}
    </section>
  );
}

/** How the mother may feel at this stage. */
function Mother({ status, locale }: { status: PregnancyStatus; locale: Locale }) {
  const t = useMessages(messages);
  const text = motherForWeek(status.pregnancyWeek);

  if (text === null) {
    return null;
  }

  return (
    <section>
      <h2 className="eyebrow">{t.mother}</h2>
      <p className="mt-2 text-[15px] leading-relaxed">
        {/* Keep a range of weeks ("9–10") on one line. */}
        {text[locale].replace(/(\d)–(\d)/g, "$1\u2060–\u2060$2")}
      </p>
    </section>
  );
}

/** A bar from week 0 to 40, with marks where the second and third trimesters begin. */
function Progress({ status }: { status: PregnancyStatus }) {
  const t = useMessages(messages);

  return (
    <section aria-label={t.progress}>
      <div className="flex justify-between text-sm">
        <span>{t.weekOf(status.pregnancyWeek)}</span>
        <span className="text-muted-foreground tabular-nums">
          {Math.round(status.progress * 100)} %
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(status.progress * 100)}
        className="bg-muted relative mt-2 h-2 overflow-hidden rounded-full"
      >
        <div
          className="bg-highlight h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${status.progress * 100}%` }}
        />
        {[14, 28].map((week) => (
          <span
            key={week}
            aria-hidden
            className="bg-background absolute inset-y-0 w-0.5"
            style={{ left: `${(week / 40) * 100}%` }}
          />
        ))}
      </div>
      <div className="text-muted-foreground mt-1.5 grid grid-cols-[14fr_14fr_12fr] text-xs">
        {[1, 2, 3].map((trimester) => (
          <span
            key={trimester}
            className={cn(trimester === status.trimester && "text-foreground font-medium")}
          >
            {trimester}.
          </span>
        ))}
      </div>
    </section>
  );
}

function DueDateDialog({ dueDate }: { dueDate: string | null }) {
  const t = useMessages(messages);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(dueDate ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = useSaveDueDate();
  const remove = useRemoveDueDate();

  function submit(event: FormEvent) {
    event.preventDefault();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft)) {
      setError(t.invalid);
      return;
    }

    save.mutate(draft, {
      onSuccess: () => {
        toast.success(t.saved);
        setOpen(false);
      },
      onError: () => toast.error(t.saveFailed),
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Start from the saved date each time, not from an abandoned edit.
        if (next) {
          setDraft(dueDate ?? "");
          setError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {dueDate === null ? (
          <Button>
            <CalendarHeart />
            {t.setDate}
          </Button>
        ) : (
          <Button variant="outline" size="icon-lg" aria-label={t.change}>
            <Pencil />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={submit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>{dueDate === null ? t.setDate : t.change}</DialogTitle>
            <DialogDescription>{t.dialogHint}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="due-date">{t.date}</Label>
            <DateInput
              id="due-date"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setError(null);
              }}
              aria-invalid={error !== null}
            />
            {error && <p className="text-destructive text-sm">{error}</p>}
          </div>
          {/* Above the footer, as on the golf bag: a quiet button rather than a third in a
              stacked pile. No confirm step: the date is easy to set again. */}
          {dueDate !== null && (
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => {
                    toast.success(t.removed);
                    setOpen(false);
                  },
                  onError: () => toast.error(t.removeFailed),
                })
              }
              pending={remove.isPending}
              disabled={save.isPending}
              className="text-destructive hover:text-destructive -ml-3"
            >
              <Trash2 />
              {t.remove}
            </Button>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t.cancel}</Button>
            </DialogClose>
            <Button type="submit" pending={save.isPending} disabled={remove.isPending}>
              {t.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function formatDate(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(fromIsoDate(iso));
}
