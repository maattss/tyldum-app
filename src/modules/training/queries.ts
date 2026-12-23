import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { z } from "zod";
import { api, ApiError, ok, okJson } from "../../lib/api/client";
import { noteEvent } from "../../lib/crash-log";
import { shouldRetry } from "../../lib/query-client";
import type {
  applyProposalInput,
  exerciseInput,
  ExerciseInput,
  FinishWorkoutInput,
  LogSetInput,
  UpdateSetInput,
  updateProgramInput,
} from "./contract";
import { type CoachMessage, type CoachProposal, readCoachEvents } from "./coach-stream";
import { today } from "./domain/dates";
import { withLoggedSet } from "./domain/logged-set";
import {
  addPendingSet,
  flushPendingSets,
  pendingKey,
  pendingSets,
  refusedForGood,
  removePendingSet,
  subscribePendingSets,
} from "./set-outbox";

const training = api.api.training;

/** Query keys in one place, so a mutation can invalidate exactly what it changed. */
export const queryKeys = {
  all: ["training"],
  today: ["training", "today"],
  programs: ["training", "programs"],
  program: (id: number) => ["training", "programs", id],
  workouts: ["training", "workouts"],
  workout: (id: number) => ["training", "workouts", id],
  exercises: ["training", "exercises"],
  coach: ["training", "coach"],
  memory: ["training", "coach", "memory"],
  progress: ["training", "progress"],
} as const;

/** This device's calendar day: the server's clock is UTC. */
const on = () => ({ on: today() });

export type TodaySummary = InferResponseType<typeof training.today.$get, 200>;
export type ProgramPhase = NonNullable<TodaySummary["phase"]>;
export type ProgramSession = ProgramPhase["sessions"][number];
export type ProgramTree = InferResponseType<
  (typeof training.programs)[":id"]["$get"],
  200
>["program"];
export type WorkoutDetail = InferResponseType<
  (typeof training.workouts)[":id"]["$get"],
  200
>["workout"];
export type WorkoutExercise = WorkoutDetail["exercises"][number] & {
  /** Sets added or removed in the logger for today (see useSetCounts). */
  planned?: number;
};
export type LoggedSet = WorkoutExercise["sets"][number];
export type WorkoutSummary = InferResponseType<
  typeof training.workouts.$get,
  200
>["workouts"][number];
export type Exercise = InferResponseType<typeof training.exercises.$get, 200>["exercises"][number];
export type { CoachProposal };

/** What to train next and how the week is going. */
export const todayQuery = queryOptions({
  queryKey: queryKeys.today,
  queryFn: async () => okJson(training.today.$get({ query: on() })),
});

export function useToday() {
  return useQuery({
    ...todayQuery,
    // While the coach looks at the workout just finished, until its review is in.
    refetchInterval: (query) => (query.state.data?.reviewing ? 3000 : false),
  });
}

export const programsQuery = queryOptions({
  queryKey: queryKeys.programs,
  queryFn: async () => (await okJson(training.programs.$get())).programs,
});

export function usePrograms() {
  return useQuery(programsQuery);
}

export function useProgram(id: number | null) {
  return useQuery({
    queryKey: queryKeys.program(id ?? 0),
    enabled: id !== null,
    queryFn: async () =>
      (await okJson(training.programs[":id"].$get({ param: { id: String(id) }, query: on() })))
        .program,
  });
}

export function useUpdateProgram() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: z.input<typeof updateProgramInput> }) =>
      ok(training.programs[":id"].$patch({ param: { id: String(id) }, json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.all }),
  });
}

export function useDeleteProgram() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(training.programs[":id"].$delete({ param: { id: String(id) } })),
    // The deleted program's own query goes rather than refetching into a 404.
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: queryKeys.program(id) });
      void client.invalidateQueries({ queryKey: queryKeys.all });
    },
  });
}

/** Start a session today, or get back the workout already started. */
export function useStartWorkout() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: number) =>
      (await okJson(training.workouts.$post({ json: { sessionId, performedOn: today() } })))
        .workout,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.today }),
  });
}

export const workoutsQuery = queryOptions({
  queryKey: queryKeys.workouts,
  queryFn: async () => (await okJson(training.workouts.$get())).workouts,
});

export function useWorkouts() {
  return useQuery(workoutsQuery);
}

/**
 * A workout, with the sets logged on this phone that the server does not have yet shown
 * as logged (see set-outbox.ts), so they are still there after the app was closed
 * without a connection.
 */
export function useWorkout(id: number) {
  const query = useQuery({
    queryKey: queryKeys.workout(id),
    queryFn: async () =>
      (await okJson(training.workouts[":id"].$get({ param: { id: String(id) } }))).workout,
  });
  const pending = useSyncExternalStore(subscribePendingSets, pendingSets, () => []);
  const data = useMemo<WorkoutDetail | undefined>(
    () =>
      query.data &&
      pending
        .filter((set) => set.workoutId === id)
        .reduce<WorkoutDetail>(
          (workout, set) => withLoggedSet(workout, set.input, set.id),
          query.data,
        ),
    [query.data, pending, id],
  );

  return { ...query, data } as typeof query;
}

let running: Promise<void> | null = null;

/**
 * Send the sets logged on this phone that the server does not have yet (set-outbox.ts).
 * One send at a time: a call while one runs waits for it. Resolves when done, whether or
 * not everything was saved; what is left is in `pendingSets()`.
 */
export function flushSetOutbox(client: QueryClient): Promise<void> {
  if (running) {
    return running;
  }

  if (pendingSets().length === 0 || !navigator.onLine) {
    return Promise.resolve();
  }

  running = (async () => {
    try {
      const saved = await flushPendingSets(
        ({ workoutId, input }) =>
          ok(
            training.workouts[":id"].sets.$post({
              param: { id: String(workoutId) },
              json: input,
            }),
          ).then(() => undefined),
        refusedForGood,
      );

      if (saved > 0) {
        noteEvent("sets sent after reconnecting", { saved });
        void client.invalidateQueries({ queryKey: queryKeys.all });
      }
    } finally {
      running = null;
    }
  })();

  return running;
}

/** The logger's mutations: each refreshes the workout, the front page and the history. */
function useWorkoutMutation<Input>(workoutId: number, request: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: request,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.workout(workoutId) });
      void client.invalidateQueries({ queryKey: queryKeys.today });
      void client.invalidateQueries({ queryKey: queryKeys.workouts });
    },
  });
}

/**
 * Log a set, shown as logged at once: the gym's connection is often one bar, and the
 * check mark should not wait for two round trips. The set carries a temporary negative
 * id until the workout is fetched again; a failure puts the workout back as it was.
 *
 * Saving a set is an upsert by its number, so it is safe to try again: a network error or
 * a 5xx is retried, and with no connection at all TanStack Query holds the request until
 * the phone is back online. The set is also kept on the phone until it is saved, and sent
 * again when the app next starts or comes online (set-outbox.ts), so closing the app
 * without a connection does not lose it.
 */
export function useLogSet(workoutId: number) {
  const client = useQueryClient();
  const key = queryKeys.workout(workoutId);

  return useMutation({
    mutationFn: (input: LogSetInput) =>
      ok(training.workouts[":id"].sets.$post({ param: { id: String(workoutId) }, json: input })),
    retry: shouldRetry,
    onMutate: async (input) => {
      // On the phone first, so closing the app before it is saved does not lose it.
      addPendingSet(workoutId, input);
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<WorkoutDetail>(key);

      if (before !== undefined) {
        client.setQueryData<WorkoutDetail>(key, withLoggedSet(before, input));
      }

      return { before };
    },
    onSuccess: (_saved, input) => {
      removePendingSet(pendingKey(workoutId, input));
      // The connection works now: send what failed before it.
      void flushSetOutbox(client);
    },
    onError: (error, input, context) => {
      // No answer (the connection dropped mid-request, after the retries), a 5xx or an
      // ended session: kept on the phone, shown as logged, and sent again later.
      if (!refusedForGood(error)) {
        return;
      }

      // Refused by the server: it would only be refused again.
      removePendingSet(pendingKey(workoutId, input));

      if (context?.before !== undefined) {
        client.setQueryData(key, context.before);
      }
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: queryKeys.today });
      void client.invalidateQueries({ queryKey: queryKeys.workouts });
    },
  });
}

export function useUpdateSet(workoutId: number) {
  return useWorkoutMutation(workoutId, ({ id, input }: { id: number; input: UpdateSetInput }) =>
    ok(training.sets[":id"].$patch({ param: { id: String(id) }, json: input })),
  );
}

export function useDeleteSet(workoutId: number) {
  return useWorkoutMutation(workoutId, (id: number) =>
    ok(training.sets[":id"].$delete({ param: { id: String(id) } })),
  );
}

/** Sets of this workout logged on the phone that the server does not have yet. */
export class SetsNotSavedError extends Error {
  readonly count: number;

  constructor(count: number) {
    super(`${count} sets not saved yet`);
    this.count = count;
  }
}

/**
 * Finish, skip or reopen a workout. The sets still on the phone go first, and a finish
 * waits until they are saved: the coach's memory and review run on what the server has.
 * Done as soon as the server answers; the pages refresh behind it, so "Done" does not
 * spin on a bad connection for a refetch.
 */
export function useFinishWorkout(workoutId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: Partial<FinishWorkoutInput>) => {
      await flushSetOutbox(client);
      const waiting = pendingSets().filter((set) => set.workoutId === workoutId).length;

      if (input.state === "completed" && waiting > 0) {
        throw new SetsNotSavedError(waiting);
      }

      return ok(
        training.workouts[":id"].finish.$post({ param: { id: String(workoutId) }, json: input }),
      );
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.workout(workoutId) });
      void client.invalidateQueries({ queryKey: queryKeys.today });
      void client.invalidateQueries({ queryKey: queryKeys.workouts });
    },
  });
}

export function useDeleteWorkout() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) =>
      ok(training.workouts[":id"].$delete({ param: { id: String(id) } })),
    // Not the deleted workout itself: refetching it would 404 and swap the page for an
    // error before the caller could navigate away.
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.today });
      void client.invalidateQueries({ queryKey: queryKeys.workouts, exact: true });
    },
  });
}

export function useExercises() {
  return useQuery({
    queryKey: queryKeys.exercises,
    queryFn: async () => (await okJson(training.exercises.$get())).exercises,
  });
}

/** Add an exercise; resolves to "exists" when the name is taken rather than throwing. */
export function useCreateExercise() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: z.input<typeof exerciseInput>) => {
      const response = await training.exercises.$post({ json: input as ExerciseInput });

      if (response.status === 409) {
        return "exists" as const;
      }

      if (!response.ok) {
        throw new ApiError(response.status);
      }

      return "created" as const;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.exercises }),
  });
}

export const coachMessagesQuery = queryOptions({
  queryKey: queryKeys.coach,
  queryFn: async () => (await okJson(training.coach.$get())).messages,
});

export function useCoachMessages() {
  return useQuery(coachMessagesQuery);
}

/**
 * Write to the coach and read its answer as it is written (see coach-stream.ts): the
 * message sent shows at once as `pending`, `reply` grows word by word while `sending`,
 * and `send` resolves with any proposal once the answer is saved, or false if it failed
 * (nothing was saved then). Closing the sheet
 * meanwhile does not stop it: the answer is read to the end and lands in the
 * conversation, so it is there when the coach opens again.
 */
export function useCoachStream() {
  const client = useQueryClient();
  const [pending, setPending] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function send(input: {
    message: string;
    locale: "en" | "no";
    workoutId?: number;
    sessionId?: number;
  }): Promise<{ proposal: CoachProposal | null } | false> {
    setPending(input.message);
    setSending(true);
    setReply(null);

    try {
      const response = await ok(training.coach.$post({ query: on(), json: input }));

      if (response.body === null) {
        return false;
      }

      for await (const event of readCoachEvents(response.body)) {
        if (event.type === "text") {
          setReply((current) => (current ?? "") + event.text);
        } else if (event.type === "done") {
          // The two messages as saved, in place of the one being written.
          client.setQueryData<CoachMessage[]>(queryKeys.coach, (saved) => [
            ...(saved ?? []),
            ...event.messages,
          ]);
          return { proposal: event.proposal };
        } else {
          return false;
        }
      }

      return false;
    } catch {
      return false;
    } finally {
      // After the saved messages are on screen: TanStack Query tells its readers on the
      // next tick, and clearing these first would blink the message away and back.
      setTimeout(() => {
        setPending(null);
        setReply(null);
        setSending(false);
      });
    }
  }

  return { send, pending, reply, sending };
}

export function useApplyProposal() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: z.input<typeof applyProposalInput>) =>
      ok(training.coach.proposal.$put({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.all }),
  });
}

type Progress = InferResponseType<typeof training.progress.$get, 200>;
export type LiftProgress = Progress["lifts"][number];
export type RunProgress = Progress["runs"][number];

/** How each lift, and each kind of run, has gone over the last weeks. */
export function useProgress() {
  return useQuery({
    queryKey: queryKeys.progress,
    queryFn: () => okJson(training.progress.$get({ query: on() })),
  });
}

/** Put the coach's review of the last workout aside: the next session goes as planned. */
export function useDismissReview() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async () => ok(training.coach.review.$delete()),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.all }),
  });
}

/** What the coach remembers; null before it has learnt anything. */
export function useCoachMemory() {
  return useQuery({
    queryKey: queryKeys.memory,
    queryFn: async () => (await okJson(training.coach.memory.$get())).memory,
  });
}

export function useSaveCoachMemory() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (content: string) =>
      (await okJson(training.coach.memory.$put({ json: { content } }))).memory,
    onSuccess: (memory) => client.setQueryData(queryKeys.memory, memory),
  });
}

export function useClearCoach() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async () => ok(training.coach.$delete()),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.coach }),
  });
}
