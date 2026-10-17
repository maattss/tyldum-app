import { HomeFigure, HomeRow } from "@/components/home-row";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { today } from "../../training/domain/dates";
import { pregnancyOn } from "../domain/pregnancy";
import { babyMessages } from "../messages";
import { useDueDate } from "../queries";

/** Days to the due date, on the home page; just the name until a date is set. */
export default function BabyHomeRow() {
  const dueDate = useDueDate();
  const t = useMessages(babyMessages);
  const status = dueDate.data ? pregnancyOn(dueDate.data, today()) : null;

  return (
    <HomeRow to="/baby" label={t.dueDate}>
      {dueDate.isPending ? (
        <Skeleton className="h-6 w-20" />
      ) : status && status.daysLeft >= 0 ? (
        <HomeFigure>{t.days(status.daysLeft)}</HomeFigure>
      ) : null}
    </HomeRow>
  );
}
