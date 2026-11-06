import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { dataVersion, shapesData } from "./data-version.ts";

describe("shapesData", () => {
  it("counts the API, contracts, queries and the API client", () => {
    expect(shapesData("server/modules/todo/routes.ts")).toBe(true);
    expect(shapesData("src/modules/todo/contract.ts")).toBe(true);
    expect(shapesData("src/modules/budget/queries.ts")).toBe(true);
    expect(shapesData("src/lib/api/client.ts")).toBe(true);
    expect(shapesData("src/pages/account.tsx")).toBe(true);
  });

  it("leaves out pages, components and tests", () => {
    expect(shapesData("src/modules/todo/pages/todo.tsx")).toBe(false);
    expect(shapesData("src/components/page-header.tsx")).toBe(false);
    expect(shapesData("src/index.css")).toBe(false);
    expect(shapesData("server/modules/todo/routes.test.ts")).toBe(false);
  });
});

describe("dataVersion", () => {
  function project() {
    const root = mkdtempSync(join(tmpdir(), "data-version-"));

    mkdirSync(join(root, "server/modules/todo"), { recursive: true });
    mkdirSync(join(root, "src/modules/todo/pages"), { recursive: true });
    writeFileSync(join(root, "server/modules/todo/routes.ts"), "export const a = 1;");
    writeFileSync(join(root, "src/modules/todo/queries.ts"), "export const q = 1;");
    writeFileSync(join(root, "src/modules/todo/pages/todo.tsx"), "export const p = 1;");

    return root;
  }

  it("stays the same when only a page changes", () => {
    const root = project();
    const before = dataVersion(root);

    writeFileSync(join(root, "src/modules/todo/pages/todo.tsx"), "export const p = 2;");

    expect(dataVersion(root)).toBe(before);
  });

  it("changes with the API or a query", () => {
    const root = project();
    const before = dataVersion(root);

    writeFileSync(join(root, "server/modules/todo/routes.ts"), "export const a = 2;");
    const afterApi = dataVersion(root);

    writeFileSync(join(root, "src/modules/todo/queries.ts"), "export const q = 2;");

    expect(afterApi).not.toBe(before);
    expect(dataVersion(root)).not.toBe(afterApi);
  });
});
