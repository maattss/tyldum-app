import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import type { z } from "zod";
import { api, ApiError, ok, okJson } from "../../lib/api/client";
import type {
  applyProposalInput,
  CheckInInput,
  CompleteWorkoutInput,
  CreateProgramInput,
  ExerciseInput,
  exerciseInput,
  LogSetInput,
  onboardingMessageInput,
  UpdateSetInput,
  updateProgramInput,
} from "./contract";

const training = api.api.training;

/** Query keys in one place, so a mutation can invalidate exactly what it changed. */
export const queryKeys = {
  all: ["training"],
  active: ["training", "active"],
  programs: ["training", "programs"],
  program: (id: number) => ["training", "programs", id],
  workout: (id: number) => ["training", "workouts", id],
  exercises: ["training", "exercises"],
  checkIns: ["training", "check-ins"],
  coach: ["training", "coach"],
} as const;

export type ProgramTree = NonNullable<
  InferResponseType<typeof training.programs.active.$get, 200>["program"]
>;
export type ProgramWeek = ProgramTree["weeks"][number];
export type ProgramWorkout = ProgramWeek["workouts"][number];
export type WorkoutDetail = InferResponseType<
  (typeof training.workouts)[":id"]["$get"],
  200
>["workout"];
export type Prescription = WorkoutDetail["exercises"][number];
export type LoggedSet = Prescription["sets"][number];
export type Exercise = InferResponseType<typeof training.exercises.$get, 200>["exercises"][number];
export type CoachProposal = NonNullable<
  InferResponseType<typeof training.coach.$post, 200>["proposal"]
>;
export type ProgramPreview = NonNullable<
  InferResponseType<typeof training.onboarding.$post, 200>["programPreview"]
>;

/** The active program in full, or null before there is one. */
export function useActiveProgram() {
  return useQuery({
    queryKey: queryKeys.active,
    queryFn: async () => (await okJson(training.programs.active.$get())).program,
  });
}

export function usePrograms() {
  return useQuery({
    queryKey: queryKeys.programs,
    queryFn: async () => (await okJson(training.programs.$get())).programs,
  });
}

export function useProgram(id: number) {
  return useQuery({
    queryKey: queryKeys.program(id),
    queryFn: async () =>
      (await okJson(training.programs[":id"].$get({ param: { id: String(id) } }))).program,
  });
}

/**
 * Make a program from a description. Slow (one model call), so pages show progress; on
 * success every training query is stale, since the active program changed.
 */
export function useCreateProgram() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateProgramInput) =>
      (await okJson(training.programs.$post({ json: input }))).program,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.all }),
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
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.all }),
  });
}

export function useWorkout(id: number) {
  return useQuery({
    queryKey: queryKeys.workout(id),
    queryFn: async () =>
      (await okJson(training.workouts[":id"].$get({ param: { id: String(id) } }))).workout,
  });
}

/**
 * The logger's mutations. Each refreshes the workout it changed, and the program tree,
 * whose set counts and statuses the week view shows.
 */
function useWorkoutMutation<Input>(workoutId: number, request: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: request,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.workout(workoutId) });
      void client.invalidateQueries({ queryKey: queryKeys.active });
      void client.invalidateQueries({ queryKey: ["training", "programs"] });
    },
  });
}

export function useLogSet(workoutId: number) {
  return useWorkoutMutation(workoutId, (input: LogSetInput) =>
    ok(training.workouts[":id"].sets.$post({ param: { id: String(workoutId) }, json: input })),
  );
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

export function useCompleteWorkout(workoutId: number) {
  return useWorkoutMutation(workoutId, (input: Partial<CompleteWorkoutInput>) =>
    ok(
      training.workouts[":id"].complete.$post({
        param: { id: String(workoutId) },
        json: input,
      }),
    ),
  );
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

export function useCheckIns() {
  return useQuery({
    queryKey: queryKeys.checkIns,
    queryFn: async () => okJson(training["check-ins"].$get()),
  });
}

export function useSaveCheckIn() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: CheckInInput) => ok(training["check-ins"].$post({ json: input })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.checkIns }),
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
    mutationFn: async (input: { message: string; locale: "en" | "no" }) =>
      okJson(training.coach.$post({ json: input })),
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

export function useClearCoach() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async () => ok(training.coach.$delete()),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.coach }),
  });
}

export function useOnboardingReply() {
  return useMutation({
    mutationFn: async (input: z.input<typeof onboardingMessageInput>) =>
      okJson(training.onboarding.$post({ json: input })),
  });
}
