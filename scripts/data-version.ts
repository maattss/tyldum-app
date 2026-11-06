import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Whether a file shapes what the API answers or what the app keeps of an answer: the
 * API itself, each module's contract and queries (where the query functions live), the
 * API client, and the account page's own queries. Tests are left out.
 */
export function shapesData(path: string): boolean {
  if (path.endsWith(".test.ts")) {
    return false;
  }

  return (
    (path.startsWith("server/") && path.endsWith(".ts")) ||
    /^src\/modules\/[^/]+\/(contract|queries)\.ts$/.test(path) ||
    path.startsWith("src/lib/api/") ||
    path === "src/pages/account.tsx"
  );
}

/**
 * A version of the data's shape: a hash of every file that shapes it. Answers kept on the
 * phone (src/lib/query-persist.ts) are dropped when it changes, since an answer shaped for
 * older code could crash newer pages; a deploy that changes only the pages keeps them.
 */
export function dataVersion(root: string): string {
  const paths = ["server", "src"]
    .flatMap((dir) =>
      readdirSync(join(root, dir), { recursive: true, encoding: "utf8" }).map(
        (name) => `${dir}/${name.split("\\").join("/")}`,
      ),
    )
    .filter(shapesData)
    .sort();
  const hash = createHash("sha256");

  for (const path of paths) {
    hash
      .update(path)
      .update("\0")
      .update(readFileSync(join(root, path)))
      .update("\0");
  }

  return hash.digest("hex").slice(0, 12);
}
