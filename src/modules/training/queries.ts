import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import type { z } from "zod";
import { api, ApiError, ok, okJson } from "../../lib/api/client";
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
import { today } from "./domain/dates";
import { withLoggedSet } from "./domain/logged-set";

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
export type WorkoutExercise = WorkoutDetail["exercises"][number];
export type LoggedSet = WorkoutExercise["sets"][number];
export type WorkoutSummary = InferResponseType<
  typeof training.workouts.$get,
  200
>["workouts"][number];
export type Exercise = InferResponseType<typeof training.exercises.$get, 200>["exercises"][number];
export type CoachProposal = NonNullable<
  InferResponseType<typeof training.coach.$post, 200>["proposal"]
>;

/** What to train next and how the week is going. */
export function useToday() {
  return useQuery({
    queryKey: queryKeys.today,
    queryFn: async () => okJson(training.today.$get({ query: on() })),
  });
}

export function usePrograms() {
  return useQuery({
    queryKey: queryKeys.programs,
    queryFn: async () => (await okJson(training.programs.$get())).programs,
  });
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

export function useWorkouts() {
  return useQuery({
    queryKey: queryKeys.workouts,
    queryFn: async () => (await okJson(training.workouts.$get())).workouts,
  });
}

export function useWorkout(id: number) {
  return useQuery({
    queryKey: queryKeys.workout(id),
    queryFn: async () =>
      (await okJson(training.workouts[":id"].$get({ param: { id: String(id) } }))).workout,
  });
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
 * the phone is back online (as long as the app stays open).
 */
export function useLogSet(workoutId: number) {
  const client = useQueryClient();
  const key = queryKeys.workout(workoutId);

  return useMutation({
    mutationFn: (input: LogSetInput) =>
      ok(training.workouts[":id"].sets.$post({ param: { id: String(workoutId) }, json: input })),
    retry: shouldRetry,
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<WorkoutDetail>(key);

      if (before !== undefined) {
        client.setQueryData<WorkoutDetail>(key, withLoggedSet(before, input));
      }

      return { before };
    },
    onError: (_error, _input, context) => {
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

export function useFinishWorkout(workoutId: number) {
  return useWorkoutMutation(workoutId, (input: Partial<FinishWorkoutInput>) =>
    ok(training.workouts[":id"].finish.$post({ param: { id: String(workoutId) }, json: input })),
  );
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

export function useCoachMessages() {
  return useQuery({
    queryKey: queryKeys.coach,
    queryFn: async () => (await okJson(training.coach.$get())).messages,
  });
}

export function useSendToCoach() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      message: string;
      locale: "en" | "no";
      workoutId?: number;
      sessionId?: number;
    }) => okJson(training.coach.$post({ query: on(), json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.coach }),
  });
}

export function useApplyProposal() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: z.input<typeof applyProposalInput>) =>
      ok(training.coach.proposal.$put({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.all }),
  });
}

export type LiftProgress = InferResponseType<typeof training.progress.$get, 200>["lifts"][number];

/** How each lift has gone over the last weeks. */
export function useProgress() {
  return useQuery({
    queryKey: queryKeys.progress,
    queryFn: async () => (await okJson(training.progress.$get({ query: on() }))).lifts,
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
