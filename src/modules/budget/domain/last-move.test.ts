import { describe, expect, test } from "vite-plus/test";
import { lastMove } from "./portfolio";

describe("the last move", () => {
  test("skips months that only carried the value forward", () => {
    expect(lastMove([100, 130, 150, 150])).toEqual({ delta: 20, fromIndex: 1 });
  });

  test("is nothing without two values that differ", () => {
    expect(lastMove([null, 100, 100])).toBeNull();
    expect(lastMove([100, null, 120])).toBeNull();
    expect(lastMove([])).toBeNull();
  });
});
