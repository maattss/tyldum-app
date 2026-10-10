import { Check, Eraser, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { useLocale, useMessages } from "@/lib/i18n/context";
import { ChatComposer, ChatLog } from "../components/chat";
import { DAY_NAMES } from "../domain/kinds";
import { describeTargets } from "../format";
import { trainingMessages } from "../messages";
import {
  type CoachProposal,
  useActiveProgram,
  useApplyProposal,
  useClearCoach,
  useCoachMessages,
  useSendToCoach,
} from "../queries";
import { NoProgram } from "./this-week";
import { exerciseName } from "../domain/exercise-names";

const en = {
  title: "Coach",
  subtitle: "Ask about your program, or ask for it to change.",
  empty:
    "Ask anything about your training: why an exercise is there, what to do with a sore shoulder, or to move Thursday's session to Friday.",
  placeholder: "Message the coach",
  send: "Send",
  thinking: "The coach is thinking…",
  proposalTitle: (week: number) => `Proposed change to week ${week}`,
  accept: "Use this week",
  dismiss: "Keep my week",
  applied: "Your week is updated.",
  clear: "Clear conversation",
  clearTitle: "Clear the conversation?",
  clearBody: "The coach forgets what you have talked about. Your program stays as it is.",
};

const no: typeof en = {
  title: "Coach",
  subtitle: "Spør om programmet ditt, eller be om å endre det.",
  empty:
    "Spør om hva som helst om treningen: hvorfor en øvelse er med, hva du gjør med en vond skulder, eller å flytte torsdagens økt til fredag.",
  placeholder: "Skriv til coachen",
  send: "Send",
  thinking: "Coachen tenker…",
  proposalTitle: (week: number) => `Foreslått endring i uke ${week}`,
  accept: "Bruk denne uken",
  dismiss: "Behold uken min",
  applied: "Uken din er oppdatert.",
  clear: "Tøm samtalen",
  clearTitle: "Tømme samtalen?",
  clearBody: "Coachen glemmer det dere har snakket om. Programmet ditt forblir som det er.",
};

const messages = { en, no };

export function CoachPage() {
  const program = useActiveProgram();
  const history = useCoachMessages();
  const common = useMessages(trainingMessages);

  if (program.isPending || history.isPending) {
    return (
      <div className="max-w-2xl space-y-3">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-16" />
        <Skeleton className="ml-auto h-10 w-2/3" />
      </div>
    );
  }

  if (program.isError || history.isError) {
    return <p className="text-destructive text-sm">{common.loadFailed}</p>;
  }

  if (program.data === null) {
    return (
      <div className="max-w-2xl">
        <NoProgram />
      </div>
    );
  }

  return <Conversation saved={history.data} />;
}

function Conversation({ saved }: { saved: { role: "user" | "assistant"; content: string }[] }) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [pending, setPending] = useState<string | null>(null);
  const [proposal, setProposal] = useState<CoachProposal | null>(null);
  const send = useSendToCoach();
  const apply = useApplyProposal();
  const clear = useClearCoach();
  const turns = pending ? [...saved, { role: "user" as const, content: pending }] : saved;

  function submit(message: string) {
    setPending(message);
    setProposal(null);
    send.mutate(
      { message, locale },
      {
        onSuccess: (answer) => setProposal(answer.proposal),
        onError: () => toast.error(common.aiFailed),
        onSettled: () => setPending(null),
      },
    );
  }

  function accept(accepted: CoachProposal) {
    apply.mutate(
      { weekId: accepted.weekId, workouts: accepted.workouts },
      {
        onSuccess: () => {
          setProposal(null);
          toast.success(t.applied);
        },
        onError: () => toast.error(common.saveFailed),
      },
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-muted-foreground text-sm">{t.subtitle}</p>
        </div>
        {saved.length > 0 && (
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

      {turns.length === 0 && (
        <p className="text-muted-foreground bg-card rounded-xl border p-4 text-sm">{t.empty}</p>
      )}

      <ChatLog turns={turns} thinking={send.isPending} thinkingLabel={t.thinking}>
        {proposal && (
          <ProposalCard
            proposal={proposal}
            applying={apply.isPending}
            onAccept={() => accept(proposal)}
            onDismiss={() => setProposal(null)}
          />
        )}
      </ChatLog>

      <ChatComposer
        placeholder={t.placeholder}
        sendLabel={t.send}
        disabled={send.isPending}
        onSend={submit}
      />
    </div>
  );
}

function ProposalCard({
  proposal,
  applying,
  onAccept,
  onDismiss,
}: {
  proposal: CoachProposal;
  applying: boolean;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const workouts = [...proposal.workouts].sort((a, b) => a.dayOfWeek - b.dayOfWeek);

  return (
    <section className="bg-card space-y-3 rounded-xl border p-4">
      <div>
        <h2 className="font-semibold">{t.proposalTitle(proposal.weekNumber)}</h2>
        <p className="text-muted-foreground text-sm">{proposal.summary}</p>
      </div>
      <ul className="space-y-2">
        {workouts.map((workout) => (
          <li key={workout.dayOfWeek} className="text-sm">
            <p className="font-medium">
              {DAY_NAMES[locale][workout.dayOfWeek - 1]} · {workout.name}
            </p>
            <ul className="text-muted-foreground">
              {workout.exercises.map((exercise, index) => (
                <li key={index} className="flex justify-between gap-3">
                  <span className="truncate">{exerciseName(exercise.exerciseName, locale)}</span>
                  <span className="shrink-0 tabular-nums">
                    {describeTargets(
                      {
                        targetSets: exercise.sets ?? null,
                        targetReps: exercise.reps ?? null,
                        targetWeightKg: exercise.weightKg ?? null,
                        targetRpe: exercise.rpe ?? null,
                        targetDurationSeconds: exercise.durationSeconds ?? null,
                        targetDistanceMeters: exercise.distanceMeters ?? null,
                      },
                      locale,
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onAccept} disabled={applying}>
          <Check />
          {t.accept}
        </Button>
        <Button variant="outline" onClick={onDismiss} disabled={applying}>
          <X />
          {t.dismiss}
        </Button>
      </div>
    </section>
  );
}
