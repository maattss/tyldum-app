import { Eraser } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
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
import { CoachChat } from "../components/coach-chat";
import { CoachMemory } from "../components/coach-memory";
import { trainingMessages } from "../messages";
import { useClearCoach, useCoachMessages, useToday } from "../queries";

const en = {
  title: "Coach",
  subtitle: "Ask about your program, or ask for it to change.",
  clear: "Clear conversation",
  clearTitle: "Clear the conversation?",
  clearBody:
    "The conversation is cleared. Your program, and what the coach remembers about your training, stay as they are.",
};

const no: typeof en = {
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
      <div className="max-w-3xl space-y-3">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-16" />
        <Skeleton className="ml-auto h-10 w-2/3" />
      </div>
    );
  }

  if (program.isError || history.isError) {
    return <p className="text-destructive text-sm">{common.loadFailed}</p>;
  }

  if (program.data.program === null) {
    return <p className="text-muted-foreground text-sm">{common.noProgram}</p>;
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader title={t.title} subtitle={t.subtitle}>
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
      </PageHeader>

      <CoachChat saved={history.data} />
    </div>
  );
}
