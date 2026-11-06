import { describe, expect, it } from "vite-plus/test";
import { precacheUrls, serviceWorkerSource } from "./service-worker.ts";

const build = [
  "index.html",
  "assets/index-VjbIlshy.js",
  "assets/index-B1c2D3e4.css",
  "assets/budget-Ab12Cd34.js",
  "assets/barlow-latin-400-normal-qiz4-Cze.woff2",
  "assets/barlow-latin-400-normal-qiz4-Cze.woff",
  "assets/barlow-latin-ext-400-normal-HxX4XjxC.woff2",
  "assets/barlow-vietnamese-400-normal-Dpl4UHAZ.woff2",
  "assets/vision_wasm_internal-DuEsUYlF.wasm",
];

describe("precacheUrls", () => {
  it("caches the app, its code and styles and the Latin fonts", () => {
    expect(precacheUrls(build)).toEqual([
      "/",
      "/assets/barlow-latin-400-normal-qiz4-Cze.woff2",
      "/assets/budget-Ab12Cd34.js",
      "/assets/index-B1c2D3e4.css",
      "/assets/index-VjbIlshy.js",
    ]);
  });
});

describe("serviceWorkerSource", () => {
  it("names the build and its files above the worker", () => {
    const source = serviceWorkerSource("// worker", build);

    expect(source).toMatch(/^self\.__SW_BUILD__ = \{"version":"[0-9a-f]{12}","precache":\["\/",/);
    expect(source.endsWith("// worker")).toBe(true);
  });

  it("gets a new version when a file or the worker changes", () => {
    const version = (source: string) => /"version":"(\w+)"/.exec(source)?.[1];
    const first = version(serviceWorkerSource("// worker", build));

    expect(version(serviceWorkerSource("// worker", build))).toBe(first);
    expect(version(serviceWorkerSource("// worker", [...build, "assets/golf-Zz99.js"]))).not.toBe(
      first,
    );
    expect(version(serviceWorkerSource("// worker 2", build))).not.toBe(first);
  });
});
