import { describe, expect, test } from "vite-plus/test";
import { readAsset } from "./forms/asset";
import { MESSAGES } from "./forms/month";
import { localizeError } from "./messages";

describe("localizeError", () => {
  test("translates the schema's own messages into Norwegian", () => {
    const result = readAsset({ name: "", type: "" });

    expect(result.ok).toBe(false);
    expect(!result.ok && localizeError(result.errors.name ?? "", "no")).toBe("Gi den et navn.");
    expect(localizeError(MESSAGES.negative, "no")).toBe("Et beløp kan ikke være negativt.");
  });

  test("leaves English, and anything it does not know, as it came", () => {
    expect(localizeError(MESSAGES.negative, "en")).toBe(MESSAGES.negative);
    expect(localizeError("Something new.", "no")).toBe("Something new.");
  });
});
