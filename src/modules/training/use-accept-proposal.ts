import { useNavigate } from "react-router";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";
import { useMessages } from "@/lib/i18n/context";
import { trainingMessages } from "./messages";
import { type CoachProposal, useApplyProposal, useStartWorkout } from "./queries";

const en = {
  started: "Started with the coach's changes, for today only.",
  unknownExercise: "The session names an exercise that is not in the library.",
  applied: "The session is updated.",
  appliedToday: "Today's session is updated; the program is as it was.",
};

const no: typeof en = {
  started: "Startet med coachens endringer, bare for i dag.",
  unknownExercise: "Økten har en øvelse som ikke finnes i biblioteket.",
  applied: "Økten er oppdatert.",
  appliedToday: "Dagens økt er oppdatert; programmet er som før.",
};

const messages = { en, no };

/**
 * Accept a proposal: for today only, in the program, or (before the session) by starting
 * it with the change for today; starting goes to the workout. `done`, once it is saved,
 * gets what to say about it and says it where the proposal was; without it, a toast does.
 */
export function useAcceptProposal() {
  const t = useMessages(messages);
  const common = useMessages(trainingMessages);
  const apply = useApplyProposal();
  const start = useStartWorkout();
  const navigate = useNavigate();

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

  function accept(
    accepted: CoachProposal,
    scope: "today" | "program" | "start",
    done?: (message: string) => void,
  ) {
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
          const message = scope === "today" ? t.appliedToday : t.applied;

          if (done) {
            done(message);
          } else {
            toast.success(message);
          }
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

  return { accept, applying: apply.isPending || start.isPending };
}
