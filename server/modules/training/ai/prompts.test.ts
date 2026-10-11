import { describe, expect, it } from "vite-plus/test";
import { SYSTEM_PROMPT, buildSystemPrompt, languageInstruction, unstringify } from "./prompts.js";

const TASK = "TASK RULES\n\nDo the task.";

describe("system prompt", () => {
  /**
   * The prompt tells the model not to emit Markdown. It used to be written in
   * Markdown itself — headings and bold on every line — which undercut the
   * instruction, since models mirror the formatting of what they are given.
   */
  it("is not itself written in Markdown", () => {
    expect(SYSTEM_PROMPT).not.toMatch(/^#{1,6}\s/m);
    expect(SYSTEM_PROMPT).not.toMatch(/\*\*[^*]+\*\*/);
    expect(SYSTEM_PROMPT).not.toMatch(/```/);
  });

  it("states a single concrete reply length", () => {
    expect(SYSTEM_PROMPT).toMatch(/two to four sentences/);
  });
});

describe("language instruction", () => {
  it("names the locale's language", () => {
    expect(languageInstruction("no")).toMatch(/Norwegian \(bokmål\)/);
    expect(languageInstruction("en")).toMatch(/English/);
  });

  /**
   * resolveExerciseIds creates any exercise name it cannot match, so a
   * translated name forks a duplicate into the user's library instead of
   * failing. The carve-out is load-bearing, not stylistic.
   */
  it("forbids translating exercise names", () => {
    for (const locale of ["en", "no"] as const) {
      expect(languageInstruction(locale)).toMatch(/Never translate an exercise name/);
    }
  });
});

describe("buildSystemPrompt", () => {
  it("combines shared rules, task rules and language", () => {
    const prompt = buildSystemPrompt(TASK, "no");

    expect(prompt).toContain(SYSTEM_PROMPT);
    expect(prompt).toContain(TASK);
    expect(prompt).toContain("Norwegian (bokmål)");
  });

  it("puts language last, after the stable prefix", () => {
    const prompt = buildSystemPrompt(TASK, "en");

    expect(prompt.indexOf("LANGUAGE")).toBeGreaterThan(prompt.indexOf(TASK));
    expect(prompt.indexOf(TASK)).toBeGreaterThan(prompt.indexOf("HOW YOU COACH"));
  });

  it("differs by locale so the cache key does too", () => {
    expect(buildSystemPrompt(TASK, "en")).not.toBe(buildSystemPrompt(TASK, "no"));
  });
});

describe("unstringify", () => {
  it("parses a field sent as JSON in a string, and drops one that is null", () => {
    expect(
      unstringify({
        reply: "Ok.",
        proposal: '{"summary":"x","sessionLabel":"B","exercises":[]}',
        other: "null",
        none: null,
      }),
    ).toEqual({ reply: "Ok.", proposal: { summary: "x", sessionLabel: "B", exercises: [] } });
  });

  it("leaves text alone, even text that starts like JSON", () => {
    expect(unstringify({ reply: "[Merk] Hold vekten." })).toEqual({
      reply: "[Merk] Hold vekten.",
    });
    expect(unstringify({ reply: "nullpunkt" })).toEqual({ reply: "nullpunkt" });
  });
});
