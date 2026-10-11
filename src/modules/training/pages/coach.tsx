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
import { ApiError } from "@/lib/api/client";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { ChatComposer, ChatLog } from "../components/chat";
import { describeTargets } from "../format";
import { trainingMessages } from "../messages";
import {
  type CoachProposal,
  useToday,
  useApplyProposal,
  useClearCoach,
  useCoachMessages,
  useSendToCoach,
} from "../queries";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";

const en = {
  title: "Coach",
  subtitle: "Ask about your program, or ask for it to change.",
  empty:
    "Ask anything about your training: why an exercise is there, what to do with a sore shoulder, or to swap an exercise in B.",
  placeholder: "Message the coach",
  send: "Send",
  thinking: "The coach is thinking…",
  proposalTitle: (label: string, name: string) => `Proposed change to ${label}: ${name}`,
  accept: "Use this session",
  unknownExercise: "The session names an exercise that is not in the library.",
  dismiss: "Keep it as it is",
  applied: "The session is updated.",
  clear: "Clear conversation",
  clearTitle: "Clear the conversation?",
  clearBody: "The coach forgets what you have talked about. Your program stays as it is.",
};

const no: typeof en = {
  title: "Coach",
  subtitle: "Spør om programmet ditt, eller be om å endre det.",
  empty:
    "Spør om hva som helst om treningen: hvorfor en øvelse er med, hva du gjør med en vond skulder, eller å bytte en øvelse i B.",
  placeholder: "Skriv til coachen",
  send: "Send",
  thinking: "Coachen tenker…",
  proposalTitle: (label: string, name: string) => `Foreslått endring i ${label}: ${name}`,
  accept: "Bruk denne økten",
  unknownExercise: "Økten har en øvelse som ikke finnes i biblioteket.",
  dismiss: "Behold den som den er",
  applied: "Økten er oppdatert.",
  clear: "Tøm samtalen",
  clearTitle: "Tømme samtalen?",
  clearBody: "Coachen glemmer det dere har snakket om. Programmet ditt forblir som det er.",
};

const messages = { en, no };

export function CoachPage() {
  const program = useToday();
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

  if (program.data.program === null) {
    return <p className="text-muted-foreground text-sm">{common.noProgram}</p>;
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

  async function submit(message: string): Promise<boolean> {
    setPending(message);
    setProposal(null);

    try {
      setProposal((await send.mutateAsync({ message, locale })).proposal);
      return true;
    } catch {
      toast.error(common.aiFailed);
      return false;
    } finally {
      setPending(null);
    }
  }

  function accept(accepted: CoachProposal) {
    apply.mutate(
      { sessionId: accepted.sessionId, exercises: accepted.exercises },
      {
        onSuccess: () => {
          setProposal(null);
          toast.success(t.applied);
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError && error.status === 422
              ? t.unknownExercise
              : common.saveFailed,
          ),
      },
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{t.title}</h1>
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
        <p className="text-muted-foreground bg-card rounded-[20px] p-4 text-sm">{t.empty}</p>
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

  return (
    <section className="bg-card space-y-3 rounded-[20px] p-4">
      <div>
        <h2 className="font-semibold">
          {t.proposalTitle(proposal.sessionLabel, proposal.sessionName)}
        </h2>
        <p className="text-muted-foreground text-sm">{proposal.summary}</p>
      </div>
      <ul className="text-muted-foreground text-sm">
        {proposal.exercises.map((exercise, index) => (
          <li key={index} className="flex justify-between gap-3">
            <span className="text-foreground truncate">
              {exerciseName(exercise.exerciseName, locale)}
            </span>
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
                { added: addsToBodyweight(exercise.exerciseName) },
              )}
            </span>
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
