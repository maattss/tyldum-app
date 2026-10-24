import { describe, expect, test } from "vite-plus/test";
import { proposalFrom } from "./coach.js";

const proposal = {
  summary: "Good mornings for hip thrust",
  sessionLabel: "U2",
  exercises: [{ exerciseName: "Good Mornings", sets: 3, reps: "10" }],
};

describe("proposalFrom", () => {
  test("takes a proposal that fits", () => {
    expect(proposalFrom(proposal)).toEqual(proposal);
  });

  test("reads the exercises sent as JSON in a string, as Claude Haiku 5.5 does", () => {
    expect(proposalFrom({ ...proposal, exercises: JSON.stringify(proposal.exercises) })).toEqual(
      proposal,
    );
  });

  test("reads a whole input left as text", () => {
    expect(proposalFrom(JSON.stringify(proposal))).toEqual(proposal);
  });

  test("is none for one that does not fit", () => {
    expect(proposalFrom({ ...proposal, exercises: [] })).toBeUndefined();
    expect(proposalFrom("not json")).toBeUndefined();
  });
});
