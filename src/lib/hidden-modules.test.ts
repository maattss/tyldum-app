import { describe, expect, test } from "vite-plus/test";
import { parseHidden } from "./hidden-modules";

describe("hidden modules", () => {
  test("start with golf hidden until a choice is stored", () => {
    expect(parseHidden(null)).toEqual(["golf"]);
  });

  test("keep what was chosen, even showing everything", () => {
    expect(parseHidden('["budget"]')).toEqual(["budget"]);
    expect(parseHidden("[]")).toEqual([]);
  });

  test("fall back to the default on anything else", () => {
    expect(parseHidden("not json")).toEqual(["golf"]);
    expect(parseHidden('{"golf":true}')).toEqual(["golf"]);
    expect(parseHidden('["golf", 3]')).toEqual(["golf"]);
  });
});
