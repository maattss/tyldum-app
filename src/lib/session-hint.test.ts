import { describe, expect, it } from "vite-plus/test";
import { parseSessionHint } from "./session-hint";

describe("parseSessionHint", () => {
  it("reads a stored user", () => {
    const stored = JSON.stringify({ id: "u1", name: "Mats Tyldum", email: "m@example.com" });

    expect(parseSessionHint(stored)).toEqual({
      id: "u1",
      name: "Mats Tyldum",
      email: "m@example.com",
    });
  });

  it("keeps only what the shell needs", () => {
    const stored = JSON.stringify({ id: "u1", name: "M", email: "m@example.com", extra: 1 });

    expect(parseSessionHint(stored)).toEqual({ id: "u1", name: "M", email: "m@example.com" });
  });

  it.each([null, "", "not json", "null", "42", '{"id":"u1"}', '{"id":1,"name":"M","email":"e"}'])(
    "is no hint for %j",
    (stored) => {
      expect(parseSessionHint(stored)).toBeNull();
    },
  );
});
