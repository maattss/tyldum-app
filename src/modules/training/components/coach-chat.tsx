import { CalendarDays, Check, ListChecks, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { describeTargets } from "../format";
import { trainingMessages } from "../messages";
import { type CoachProposal, useApplyProposal, useSendToCoach, useStartWorkout } from "../queries";
import { ChatComposer, ChatLog, type ChatTurn } from "./chat";

const en = {
  empty:
    "Ask anything about your training: why an exercise is there, what to do with a sore shoulder, or to swap an exercise in B.",
  emptyInWorkout:
    "Ask about this session: a weight that feels wrong, a sore joint, short on time. The coach sees what you have logged.",
  startWith: "Start with this",
  started: "Started with the coach's changes, for today only.",
  placeholder: "Message the coach",
  send: "Send",
  thinking: "The coach is thinking…",
  proposalTitle: (label: string, name: string) => `Proposed change to ${label}: ${name}`,
  accept: "Use this session",
  today: "Today only",
  program: "In the program",
  unknownExercise: "The session names an exercise that is not in the library.",
  dismiss: "Keep it as it is",
  applied: "The session is updated.",
  appliedToday: "Today's session is updated; the program is as it was.",
};

const no: typeof en = {
  empty:
    "Spør om hva som helst om treningen: hvorfor en øvelse er med, hva du gjør med en vond skulder, eller å bytte en øvelse i B.",
  emptyInWorkout:
    "Spør om økten: en vekt som føles feil, et vondt ledd, dårlig tid. Coachen ser det du har logget.",
  startWith: "Start økta med dette",
  started: "Startet med coachens endringer, bare for i dag.",
  placeholder: "Skriv til coachen",
  send: "Send",
  thinking: "Coachen tenker …",
  proposalTitle: (label: string, name: string) => `Foreslått endring i ${label}: ${name}`,
  accept: "Bruk denne økten",
  today: "Bare i dag",
  program: "I programmet",
  unknownExercise: "Økten har en øvelse som ikke finnes i biblioteket.",
  dismiss: "Behold den som den er",
  applied: "Økten er oppdatert.",
  appliedToday: "Dagens økt er oppdatert; programmet er som før.",
};

const messages = { en, no };

/**
 * The conversation with the coach, on its own page or in a sheet over a workout. Asked
 * from a workout (`workoutId`), the coach sees what is logged, and a proposal for that
 * session can change today only or the program.
 */
export function CoachChat({
  saved,
  workoutId,
  sessionId,
  opening,
  docked = false,
}: {
  saved: ChatTurn[];
  workoutId?: number;
  /** The session about to be started, asked about before it. */
  sessionId?: number;
  /** A question sent as the conversation opens, as "how should today go?" is. */
  opening?: string;
  /** In a sheet: the message box sits at the bottom of it, not pinned over the tab bar. */
  docked?: boolean;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [pending, setPending] = useState<string | null>(null);
  const [proposal, setProposal] = useState<CoachProposal | null>(null);
  const send = useSendToCoach();
  const apply = useApplyProposal();
  const start = useStartWorkout();
  const navigate = useNavigate();
  const opened = useRef(false);
  const turns = pending ? [...saved, { role: "user" as const, content: pending }] : saved;

  async function submit(message: string): Promise<boolean> {
    setPending(message);
    setProposal(null);

    try {
      setProposal((await send.mutateAsync({ message, locale, workoutId, sessionId })).proposal);
      return true;
    } catch {
      toast.error(common.aiFailed);
      return false;
    } finally {
      setPending(null);
    }
  }

  // Once, however often React mounts it (strict mode does twice in development).
  useEffect(() => {
    if (opening && !opened.current) {
      opened.current = true;
      void submit(opening);
    }
  });

  /** Before the session: start it, with the proposal as today's plan, and go to it. */
  async function startWith(accepted: CoachProposal) {
    try {
      const workout = await start.mutateAsync(accepted.sessionId);

      await apply.mutateAsync({
        sessionId: accepted.sessionId,
        exercises: accepted.exercises,
        scope: "today",
        workoutId: workout.id,
      });
      toast.success(t.started);
      void navigate(`/training/workouts/${workout.id}`);
    } catch {
      toast.error(common.startFailed);
    }
  }

  function accept(accepted: CoachProposal, scope: "today" | "program" | "start") {
    if (scope === "start") {
      void startWith(accepted);
      return;
    }

    apply.mutate(
      {
        sessionId: accepted.sessionId,
        exercises: accepted.exercises,
        scope,
        workoutId: accepted.workoutId ?? undefined,
      },
      {
        onSuccess: () => {
          setProposal(null);
          toast.success(scope === "today" ? t.appliedToday : t.applied);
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

  const log = (
    <>
      {turns.length === 0 && !opening && (
        <p className="text-muted-foreground bg-card rounded-card p-4 text-sm">
          {workoutId === undefined ? t.empty : t.emptyInWorkout}
        </p>
      )}

      <ChatLog turns={turns} thinking={send.isPending} thinkingLabel={t.thinking} docked={docked}>
        {proposal && (
          <ProposalCard
            proposal={proposal}
            applying={apply.isPending || start.isPending}
            onAccept={(scope) => accept(proposal, scope)}
            onDismiss={() => setProposal(null)}
          />
        )}
      </ChatLog>
    </>
  );
  const composer = (
    <ChatComposer
      placeholder={t.placeholder}
      sendLabel={t.send}
      disabled={send.isPending}
      docked={docked}
      onSend={submit}
    />
  );

  return docked ? (
    // The conversation scrolls; the box stays at the bottom of the sheet.
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
        {log}
      </div>
      {/* Clear of the home indicator, but not while the keyboard is up and covers it. */}
      <div className="border-t px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] in-data-typing:pb-2">
        {composer}
      </div>
    </div>
  ) : (
    <>
      {log}
      {composer}
    </>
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
  onAccept: (scope: "today" | "program" | "start") => void;
  onDismiss: () => void;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  // From inside that session's workout, it can change today only, or the program too;
  // asked before the session, it can start with the change.
  const forToday = proposal.workoutId !== null || proposal.ahead;

  return (
    <section className="bg-card space-y-3 rounded-card p-4">
      <div>
        <h2 className="font-semibold">
          {t.proposalTitle(proposal.sessionLabel, proposal.sessionName)}
        </h2>
        <p className="text-muted-foreground text-sm">{proposal.summary}</p>
      </div>
      <ul className="text-muted-foreground text-sm">
        {proposal.exercises.map((exercise, index) => (
          <li key={index} className="flex items-baseline justify-between gap-3">
            <span className="text-foreground min-w-0 flex-1">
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
      {forToday ? (
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => onAccept(proposal.ahead ? "start" : "today")} disabled={applying}>
            <CalendarDays />
            {proposal.ahead ? t.startWith : t.today}
          </Button>
          <Button variant="outline" onClick={() => onAccept("program")} disabled={applying}>
            <ListChecks />
            {t.program}
          </Button>
          <Button variant="ghost" className="col-span-2" onClick={onDismiss} disabled={applying}>
            <X />
            {t.dismiss}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onAccept("program")} disabled={applying}>
            <Check />
            {t.accept}
          </Button>
          <Button variant="outline" onClick={onDismiss} disabled={applying}>
            <X />
            {t.dismiss}
          </Button>
        </div>
      )}
    </section>
  );
}
