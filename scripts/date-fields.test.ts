import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

/** Every .tsx file under a folder. */
function sources(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);

    return statSync(path).isDirectory() ? sources(path) : path.endsWith(".tsx") ? [path] : [];
  });
}

describe("date fields", () => {
  // A bare native date field runs past its box on an iPhone; DateInput keeps to it.
  it("all go through DateInput", () => {
    const bare = sources("src")
      .filter((path) => !path.endsWith("date-input.tsx"))
      .filter((path) =>
        // An <input> or <Input> whose type is a date, month or time, up to its end.
        /<(?:input|Input)\b(?:(?!\/>)[\s\S])*?\btype=["'](?:date|month|week|time|datetime-local)["']/.test(
          readFileSync(path, "utf8"),
        ),
      );

    expect(bare).toEqual([]);
  });
});
