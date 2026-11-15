import { CalendarDays, Check, ListChecks, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { addsToBodyweight, exerciseName } from "../domain/exercise-names";
import { describeTargets } from "../format";
import { trainingMessages } from "../messages";
import { type CoachProposal, useCoachStream } from "../queries";
import { useAcceptProposal } from "../use-accept-proposal";
import { ChatComposer, ChatLog, type ChatTurn } from "./chat";

const en = {
  empty:
    "Ask anything about your training: why an exercise is there, what to do with a sore shoulder, or to swap an exercise in B.",
  emptyInWorkout:
    "Ask about this session: a weight that feels wrong, a sore joint, short on time. The coach sees what you have logged.",
  startWith: "Start with this",
  placeholder: "Message the coach",
  send: "Send",
  thinking: "The coach is thinking…",
  proposalTitle: (label: string, name: string) => `Proposed change to ${label}: ${name}`,
  accept: "Use this session",
  today: "Today only",
  program: "In the program",
  dismiss: "Keep it as it is",
};

const no: typeof en = {
  empty:
    "Spør om hva som helst om treningen: hvorfor en øvelse er med, hva du gjør med en vond skulder, eller å bytte en øvelse i B.",
  emptyInWorkout:
    "Spør om økten: en vekt som føles feil, et vondt ledd, dårlig tid. Coachen ser det du har logget.",
  startWith: "Start økta med dette",
  placeholder: "Skriv til coachen",
  send: "Send",
  thinking: "Coachen tenker …",
  proposalTitle: (label: string, name: string) => `Foreslått endring i ${label}: ${name}`,
  accept: "Bruk denne økten",
  today: "Bare i dag",
  program: "I programmet",
  dismiss: "Behold den som den er",
};

const messages = { en, no };

/**
 * The conversation with the coach, the same wherever it opens: on its own page, in a
 * sheet over a workout, and in one before a session. Asked
 * from a workout (`workoutId`), the coach sees what is logged, and a proposal for that
 * session can change today only or the program.
 */
export function CoachChat({
  saved,
  workoutId,
  sessionId,
  opening,
  page = false,
}: {
  saved: ChatTurn[];
  /** On the coach's own page, with a page's side margins rather than a sheet's. */
  page?: boolean;
  workoutId?: number;
  /** The session about to be started, asked about before it. */
  sessionId?: number;
  /** A question sent as the conversation opens, as "how should today go?" is. */
  opening?: string;
}) {
  const { locale } = useLocale();
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const [proposal, setProposal] = useState<CoachProposal | null>(null);
  // Said in the conversation, where the proposal was: a toast at the top would cover a
  // sheet's close button.
  const [applied, setApplied] = useState<string | null>(null);
  const coach = useCoachStream();
  const { accept, applying } = useAcceptProposal();
  const opened = useRef(false);
  const turns = coach.pending
    ? [...saved, { role: "user" as const, content: coach.pending }]
    : saved;

  async function submit(message: string): Promise<boolean> {
    setProposal(null);
    setApplied(null);

    const answer = await coach.send({ message, locale, workoutId, sessionId });

    if (answer === false) {
      toast.error(common.aiFailed);
      return false;
    }

    setProposal(answer.proposal);
    return true;
  }

  // Once, however often React mounts it (strict mode does twice in development).
  useEffect(() => {
    if (opening && !opened.current) {
      opened.current = true;
      void submit(opening);
    }
  });

  const log = (
    <>
      {turns.length === 0 && !opening && (
        <p className="text-muted-foreground bg-card rounded-card p-4 text-sm">
          {workoutId === undefined ? t.empty : t.emptyInWorkout}
        </p>
      )}

      <ChatLog
        turns={turns}
        writing={coach.reply}
        thinking={coach.sending}
        thinkingLabel={t.thinking}
      >
        {proposal && (
          <ProposalCard
            proposal={proposal}
            applying={applying}
            onAccept={(scope) =>
              accept(proposal, scope, (message) => {
                setProposal(null);
                setApplied(message);
              })
            }
            onDismiss={() => setProposal(null)}
          />
        )}
        {applied && (
          <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
            <Check className="text-highlight size-4 shrink-0" />
            {applied}
          </p>
        )}
      </ChatLog>
    </>
  );
  const composer = (
    <ChatComposer
      placeholder={t.placeholder}
      sendLabel={t.send}
      disabled={coach.sending}
      onSend={submit}
    />
  );

  return (
    // The conversation scrolls; the box stays at the bottom.
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={cn(
          "min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain py-4",
          page ? "px-5 md:px-0" : "px-4",
        )}
      >
        {log}
      </div>
      {/* Clear of the home indicator, but not while the keyboard is up and covers it. */}
      <div
        className={cn(
          "border-t pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] in-data-typing:pb-2",
          page ? "px-4 md:px-0" : "px-3",
        )}
      >
        {composer}
      </div>
    </div>
  );
}

export function ProposalCard({
  proposal,
  title,
  applying,
  onAccept,
  onDismiss,
}: {
  proposal: CoachProposal;
  /** In place of "Proposed change to B: …". */
  title?: string;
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
          {title ?? t.proposalTitle(proposal.sessionLabel, proposal.sessionName)}
        </h2>
        <p className="text-muted-foreground text-sm">{proposal.summary}</p>
      </div>
      <ul className="text-muted-foreground text-sm">
        {proposal.exercises.map((exercise, index) => (
          <li key={index} className="flex items-baseline justify-between gap-3">
            <span className="text-foreground min-w-0 flex-1">
              {exercise.superset ? (
                <span className="text-highlight mr-1.5 text-xs font-semibold">
                  {exercise.superset}
                </span>
              ) : null}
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
