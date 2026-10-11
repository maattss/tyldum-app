import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useMessages } from "@/lib/i18n/context";
import { trainingMessages } from "./messages";
import { useStartWorkout } from "./queries";

/** Start a session and go to its logger; a toast if it fails. */
export function useBeginWorkout() {
  const start = useStartWorkout();
  const navigate = useNavigate();
  const common = useMessages(trainingMessages);

  return {
    begin: (sessionId: number) =>
      start.mutate(sessionId, {
        onSuccess: (workout) => void navigate(`/training/workouts/${workout.id}`),
        onError: () => toast.error(common.startFailed),
      }),
    starting: start.isPending,
  };
}
