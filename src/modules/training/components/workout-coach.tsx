import { MessageCircle, Sparkles, X } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { overKeyboard, useKeyboard, useVisibleArea } from "@/lib/typing";
import { trainingMessages } from "../messages";
import { useCoachMessages } from "../queries";
import { CoachChat } from "./coach-chat";

const en = {
  open: "Coach",
  title: "Ask the coach",
  description: "About this session, between sets. A change can be for today only.",
  close: "Close",
  ahead: "Ask the coach about today",
  aheadTitle: "Today's session",
  aheadDescription:
    "The coach looks at how the last sessions went and what it remembers, and adjusts today's if it should.",
  aheadQuestion:
    "How should today's session go? Adjust it if the last sessions, how they felt or anything sore say so.",
};

const no: typeof en = {
  open: "Coach",
  title: "Spør coachen",
  description: "Om økten, mellom settene. En endring kan gjelde bare i dag.",
  close: "Lukk",
  ahead: "Spør coachen om dagens økt",
  aheadTitle: "Dagens økt",
  aheadDescription:
    "Coachen ser på hvordan de siste øktene gikk og det den husker, og justerer dagens om den bør.",
  aheadQuestion:
    "Hvordan bør dagens økt gå? Juster den hvis de siste øktene, hvordan de føltes eller noe som er vondt tilsier det.",
};

const messages = { en, no };

/**
 * The coach mid-session, in a sheet over the workout: the same conversation as the coach
 * page, with the open workout in view, so a sore shoulder or a weight that feels wrong
 * can be dealt with without leaving the logger.
 */
export function WorkoutCoach({ workoutId }: { workoutId: number }) {
  const t = useMessages(messages);

  return (
    <CoachSheet
      title={t.title}
      description={t.description}
      trigger={
        <Button variant="outline" size="sm">
          <MessageCircle />
          {t.open}
        </Button>
      }
      chat={{ workoutId }}
    />
  );
}

/**
 * The coach before a session: asked at once how today's should go, from how the last
 * ones went and what it remembers. A change can start the session or go into the program.
 */
export function SessionCoach({ sessionId }: { sessionId: number }) {
  const t = useMessages(messages);

  return (
    <CoachSheet
      title={t.aheadTitle}
      description={t.aheadDescription}
      trigger={
        <Button variant="outline" size="cta">
          <Sparkles />
          {t.ahead}
        </Button>
      }
      chat={{ sessionId, opening: t.aheadQuestion }}
    />
  );
}

function CoachSheet({
  title,
  description,
  trigger,
  chat,
}: {
  title: string;
  description: string;
  trigger: ReactNode;
  chat: { workoutId?: number; sessionId?: number; opening?: string };
}) {
  const t = useMessages(messages);
  // All that is visible, less a gap at the top, keyboard or not: its header stays put as
  // the keyboard comes and goes, and only its bottom moves. At 85% of the screen its top
  // jumped up when the keyboard came, and back down when it went.
  const visible = useVisibleArea();
  const keyboard = useKeyboard();
  // Where the page was: the keyboard can leave it scrolled elsewhere when the sheet closes.
  const scrolled = useRef(0);

  return (
    <Sheet
      onOpenChange={(open) => {
        if (open) {
          scrolled.current = window.scrollY;
        } else {
          requestAnimationFrame(() => window.scrollTo(0, scrolled.current));
        }
      }}
    >
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        // The page's own colour, so the sheet runs on into what shows below it with the
        // keyboard up, without an edge.
        className="bg-background mx-auto max-w-2xl gap-0 rounded-t-2xl p-0"
        style={overKeyboard(visible, 12)}
      >
        <SheetHeader className="flex-row items-start justify-between gap-3">
          <div className="min-w-0">
            <SheetTitle>{title}</SheetTitle>
            {/* The description gives way to the conversation while typing. */}
            {!keyboard && <SheetDescription>{description}</SheetDescription>}
          </div>
          <SheetClose asChild>
            <Button variant="secondary" size="sm" className="shrink-0">
              <X />
              {t.close}
            </Button>
          </SheetClose>
        </SheetHeader>
        <Conversation {...chat} />
      </SheetContent>
    </Sheet>
  );
}

/** Loaded when the sheet opens, not with every workout. */
function Conversation(chat: { workoutId?: number; sessionId?: number; opening?: string }) {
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

  return <CoachChat saved={history.data} {...chat} />;
}
