import { Eraser } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { BackLink } from "@/components/back-link";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/lib/i18n/context";
import { BEHIND_KEYBOARD, overKeyboard, useKeyboard } from "@/lib/typing";
import { cn } from "@/lib/utils";
import { CoachChat } from "../components/coach-chat";
import { CoachMemory } from "../components/coach-memory";
import { trainingMessages } from "../messages";
import { useClearCoach, useCoachMessages, useToday } from "../queries";

const en = {
  back: "Training",
  title: "Coach",
  subtitle: "Ask about your program, or ask for it to change.",
  clear: "Clear conversation",
  clearTitle: "Clear the conversation?",
  clearBody:
    "The conversation is cleared. Your program, and what the coach remembers about your training, stay as they are.",
};

const no: typeof en = {
  back: "Trening",
  title: "Coach",
  subtitle: "Spør om programmet ditt, eller be om å endre det.",
  clear: "Tøm samtalen",
  clearTitle: "Tømme samtalen?",
  clearBody:
    "Samtalen tømmes. Programmet ditt, og det coachen husker om treningen din, blir som før.",
};

const messages = { en, no };

export function CoachPage() {
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const program = useToday();
  const history = useCoachMessages();
  const clear = useClearCoach();

  if (program.isPending || history.isPending) {
    return (
      <Screen>
        <div className="space-y-3 p-4">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-16" />
          <Skeleton className="ml-auto h-10 w-2/3" />
        </div>
      </Screen>
    );
  }

  if (program.isError || history.isError) {
    return (
      <Screen>
        <p className="text-destructive p-4 text-sm">{common.loadFailed}</p>
      </Screen>
    );
  }

  if (program.data.program === null) {
    return (
      <Screen>
        <p className="text-muted-foreground p-4 text-sm">{common.noProgram}</p>
      </Screen>
    );
  }

  return (
    <Screen>
      {/* As PageHeader under a BackLink on other pages: the same margins and title. */}
      <header className="flex items-end justify-between gap-2 border-b px-5 pb-3 md:px-0">
        <div className="min-w-0">
          <BackLink to="/training" label={t.back} history />
          <h1 className="page-title">{t.title}</h1>
          <p className="text-muted-foreground mt-1 hidden text-sm md:block">{t.subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center">
          <CoachMemory />
          {history.data.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t.clear}>
                  <Eraser />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t.clearTitle}</AlertDialogTitle>
                  <AlertDialogDescription>{t.clearBody}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{common.cancel}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      clear.mutate(undefined, { onError: () => toast.error(common.saveFailed) })
                    }
                  >
                    {t.clear}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </header>

      <CoachChat saved={history.data} page />
    </Screen>
  );
}

/**
 * The coach as a phone's messages app: the screen to itself, a header at the top, the
 * conversation scrolling between it and the message box, and the box at the bottom, over
 * the keyboard when it is up. Nothing scrolls under anything. Beside the sidebar on a
 * wider screen, the same in the page's room.
 */
function Screen({ children }: { children: ReactNode }) {
  const keyboard = useKeyboard();

  return (
    <div
      // The same room at the top as every other page (app-layout's main), so the way back
      // and the title sit where they do elsewhere.
      className={cn(
        "bg-background fixed inset-x-0 bottom-0 z-40 flex h-dvh max-w-3xl flex-col pt-[max(env(safe-area-inset-top),2.5rem)] md:static md:h-[calc(100dvh-6.5rem)] md:pt-0",
        BEHIND_KEYBOARD,
      )}
      style={overKeyboard(keyboard)}
      data-keyboard={keyboard ? "" : undefined}
    >
      {children}
    </div>
  );
}
