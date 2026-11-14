import { describe, expect, test } from "vite-plus/test";
import { parseHidden } from "./hidden-modules";

describe("hidden modules", () => {
  test("start with golf and baby hidden until a choice is stored", () => {
    expect(parseHidden(null)).toEqual(["golf", "baby"]);
  });

  test("keep what was chosen, even showing everything", () => {
    expect(parseHidden('["budget"]')).toEqual(["budget"]);
    expect(parseHidden("[]")).toEqual([]);
  });

  test("fall back to the default on anything else", () => {
    expect(parseHidden("not json")).toEqual(["golf", "baby"]);
    expect(parseHidden('{"golf":true}')).toEqual(["golf", "baby"]);
    expect(parseHidden('["golf", 3]')).toEqual(["golf"]);
  });
});
