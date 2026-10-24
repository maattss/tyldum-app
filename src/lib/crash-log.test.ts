import { describe, expect, it } from "vite-plus/test";
import { type Line, lastRunCrash } from "./crash-log";

const line = (event: string): Line => ({ at: "2026-10-23T20:00:00.000Z", event });

describe("lastRunCrash", () => {
  it("is an error the last run noted", () => {
    expect(lastRunCrash([line("start"), line("page"), line("react error")], "running")).toEqual({
      kind: "error",
    });
  });

  it("forgets an error from a run before the last", () => {
    expect(lastRunCrash([line("start"), line("route error"), line("start")], "left")).toBeNull();
  });

  it("is a run that ended in view without an error", () => {
    expect(lastRunCrash([line("start"), line("page")], "running")).toEqual({ kind: "ended" });
  });

  it("is nothing for a run that left", () => {
    expect(lastRunCrash([line("start"), line("hidden")], "left")).toBeNull();
  });

  it("is no crash for a rejected promise alone", () => {
    expect(lastRunCrash([line("start"), line("unhandled rejection")], "left")).toBeNull();
  });

  it("is nothing on a first start", () => {
    expect(lastRunCrash([], null)).toBeNull();
  });
});
