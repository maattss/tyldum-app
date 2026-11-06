import { describe, expect, it } from "vite-plus/test";
import { parseSessionHint, signedInUser } from "./session-hint";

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

describe("signedInUser", () => {
  const mats = { id: "1", name: "Mats", email: "ma.tyldum@gmail.com" };
  const other = { id: "2", name: "Other", email: "other@example.com" };

  it("draws for the hint while the check is pending", () => {
    expect(signedInUser({ user: null, isPending: true, failed: false }, mats)).toEqual({
      user: mats,
      isPending: true,
    });
  });

  it("draws for the confirmed user over the hint", () => {
    expect(signedInUser({ user: other, isPending: false, failed: false }, mats)).toEqual({
      user: other,
      isPending: false,
    });
  });

  it("is signed out when the check finds no session", () => {
    expect(signedInUser({ user: null, isPending: false, failed: false }, mats)).toEqual({
      user: null,
      isPending: false,
    });
  });

  it("keeps the hint when the check fails, as offline", () => {
    expect(signedInUser({ user: null, isPending: false, failed: true }, mats)).toEqual({
      user: mats,
      isPending: false,
    });
  });

  it("is signed out when the check fails and there is no hint", () => {
    expect(signedInUser({ user: null, isPending: false, failed: true }, null)).toEqual({
      user: null,
      isPending: false,
    });
  });
});
