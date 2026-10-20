import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { useKeyboardInset } from "@/lib/typing";
import { trainingMessages } from "../messages";
import { useCoachMessages } from "../queries";
import { CoachChat } from "./coach-chat";

const en = {
  open: "Coach",
  title: "Ask the coach",
  description: "About this session, between sets. A change can be for today only.",
};

const no: typeof en = {
  open: "Coach",
  title: "Spør coachen",
  description: "Om økten, mellom settene. En endring kan gjelde bare i dag.",
};

const messages = { en, no };

/**
 * The coach mid-session, in a sheet over the workout: the same conversation as the coach
 * page, with the open workout in view, so a sore shoulder or a weight that feels wrong
 * can be dealt with without leaving the logger.
 */
export function WorkoutCoach({ workoutId }: { workoutId: number }) {
  const t = useMessages(messages);
  // Lifted above an iPhone's keyboard, which otherwise covers the bottom of the sheet.
  const keyboard = useKeyboardInset();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <MessageCircle />
          {t.open}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="mx-auto h-[85dvh] max-w-2xl gap-0 rounded-t-3xl p-0"
        style={
          keyboard > 0
            ? { bottom: keyboard, height: `calc(100dvh - ${keyboard}px - 1rem)` }
            : undefined
        }
      >
        <SheetHeader className="pr-14">
          <SheetTitle>{t.title}</SheetTitle>
          <SheetDescription>{t.description}</SheetDescription>
        </SheetHeader>
        <Conversation workoutId={workoutId} />
      </SheetContent>
    </Sheet>
  );
}

/** Loaded when the sheet opens, not with every workout. */
function Conversation({ workoutId }: { workoutId: number }) {
  const common = useMessages(trainingMessages);
  const history = useCoachMessages();

  if (history.isPending) {
    return (
      <div className="space-y-3 px-4">
        <Skeleton className="h-16" />
        <Skeleton className="ml-auto h-10 w-2/3" />
      </div>
    );
  }

  if (history.isError) {
    return <p className="text-destructive px-4 text-sm">{common.loadFailed}</p>;
  }

  return <CoachChat saved={history.data} workoutId={workoutId} docked />;
}
