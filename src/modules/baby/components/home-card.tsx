import { Baby } from "lucide-react";
import { Link } from "react-router";
import { HomeCard } from "@/components/home-card";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale, useLocale, useMessages } from "@/lib/i18n/context";
import { today } from "../../training/domain/dates";
import { sizeForWeek } from "../content/sizes";
import { pregnancyOn } from "../domain/pregnancy";
import { babyMessages } from "../messages";
import { useDueDate } from "../queries";
import { BabyFigure } from "./baby-figure";

const en = {
  label: "Baby",
  daysLeft: (count: number): string => (count === 1 ? "day to go" : "days to go"),
  dueToday: "Due today",
  week: (week: number, weeks: number, days: number) => `Week ${week} · ${weeks}+${days}`,
  like: (like: string) => `About the size of ${like}`,
  setDate: "Set the due date",
};

const no: typeof en = {
  label: "Baby",
  daysLeft: (count: number) => (count === 1 ? "dag igjen" : "dager igjen"),
  dueToday: "Termin i dag",
  week: (week: number, weeks: number, days: number) => `Uke ${week} · ${weeks}+${days}`,
  like: (like: string) => `På størrelse med ${like}`,
  setDate: "Legg inn termindato",
};

const messages = { en, no };

/** The countdown on home: days to go, the week, how big, and how far along. */
export default function BabyHomeCard() {
  const dueDate = useDueDate();
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(babyMessages);
  const status = dueDate.data ? pregnancyOn(dueDate.data, today()) : null;

  if (dueDate.isPending) {
    return <Skeleton className="h-44 rounded-card" />;
  }

  if (dueDate.isError) {
    return null;
  }

  if (!status || status.daysLeft < 0) {
    return (
      <HomeCard to="/baby" icon={Baby} label={t.label}>
        <Link to="/baby" className="text-highlight text-sm underline-offset-4 hover:underline">
          {t.setDate}
        </Link>
      </HomeCard>
    );
  }

  const size = sizeForWeek(status.pregnancyWeek);
  const due = new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "long",
  }).format(new Date(`${dueDate.data}T12:00:00`));

  return (
    <HomeCard
      to="/baby"
      icon={Baby}
      label={t.label}
      aside={<span className="text-muted-foreground text-sm">{`${common.dueDate} ${due}`}</span>}
    >
      <Link to="/baby" className="tap -m-2 flex items-center gap-4 rounded-xl p-2">
        <div className="min-w-0 flex-1">
          {status.daysLeft === 0 ? (
            <p className="figure text-4xl">{t.dueToday}</p>
          ) : (
            <p className="flex items-baseline gap-2">
              <span className="figure text-5xl">{status.daysLeft}</span>
              <span className="text-muted-foreground">{t.daysLeft(status.daysLeft)}</span>
            </p>
          )}
          <p className="mt-2 text-sm font-medium">
            {t.week(status.pregnancyWeek, status.weeks, status.days)}
          </p>
          {size && (
            <p className="text-muted-foreground truncate text-sm">{t.like(size.like[locale])}</p>
          )}
        </div>
        {size && (
          <BabyFigure
            pregnancyWeek={status.pregnancyWeek}
            lengthCm={size.lengthCm}
            className="size-20"
          />
        )}
      </Link>
      <div
        className="bg-muted mt-4 h-1.5 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(status.progress * 100)}
      >
        <div
          className="bg-highlight h-full rounded-full"
          style={{ width: `${status.progress * 100}%` }}
        />
      </div>
    </HomeCard>
  );
}
