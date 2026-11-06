import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite-plus";

/**
 * Which of the build's files the service worker caches when it installs: the app ("/"),
 * its code and styles, and the fonts' Latin subsets (æ, ø and å included). The rest
 * (the golf model's 12 MB of WebAssembly, the Latin Extended and Vietnamese subsets, the
 * old `.woff` fallbacks) is cached the first time it loads, if ever.
 */
export function precacheUrls(fileNames: string[]): string[] {
  const files = fileNames
    .filter(
      (name) =>
        name.startsWith("assets/") &&
        (/\.(js|css)$/.test(name) || (name.endsWith(".woff2") && /-latin-\d/.test(name))),
    )
    .sort()
    .map((name) => `/${name}`);

  return ["/", ...files];
}

/** The worker for one build: its version and files above the worker's own code. */
export function serviceWorkerSource(template: string, fileNames: string[]): string {
  const precache = precacheUrls(fileNames);
  const version = createHash("sha256")
    .update(template)
    .update(precache.join("\n"))
    .digest("hex")
    .slice(0, 12);

  return `self.__SW_BUILD__ = ${JSON.stringify({ version, precache })};\n\n${template}`;
}

/**
 * Writes `sw.js` into the build from `src/service-worker.js`. A deploy that changes any
 * file changes the version, so the phone fetches the new deploy once and drops the old.
 */
export function serviceWorker(): Plugin {
  let root = process.cwd();

  return {
    name: "tyldum-service-worker",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    generateBundle(_options, bundle) {
      const template = readFileSync(join(root, "src/service-worker.js"), "utf8");

      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: serviceWorkerSource(template, Object.keys(bundle)),
      });
    },
  };
}
