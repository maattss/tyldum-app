import { describe, expect, it } from "vite-plus/test";
import { shouldPersist } from "./query-persist";

const success = { status: "success" } as const;

describe("shouldPersist", () => {
  it("keeps a successful answer", () => {
    expect(shouldPersist({ queryKey: ["budget", "assets"], state: success } as never)).toBe(true);
  });

  it("leaves out failed and pending ones", () => {
    expect(shouldPersist({ queryKey: ["budget"], state: { status: "error" } } as never)).toBe(
      false,
    );
    expect(shouldPersist({ queryKey: ["budget"], state: { status: "pending" } } as never)).toBe(
      false,
    );
  });

  it("leaves out the golf videos, which are the phone's own files", () => {
    expect(shouldPersist({ queryKey: ["golf", "videos"], state: success } as never)).toBe(false);
    expect(shouldPersist({ queryKey: ["golf", "videos", "a"], state: success } as never)).toBe(
      false,
    );
    expect(shouldPersist({ queryKey: ["golf", "profile"], state: success } as never)).toBe(true);
  });
});
