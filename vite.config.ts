import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import { VitePWA } from "vite-plugin-pwa";
import { dataVersion } from "./scripts/data-version.ts";

// https://viteplus.dev/config/
export default defineConfig({
  define: {
    // The data's shape, so answers kept on the phone from older API code are dropped.
    __DATA_VERSION__: JSON.stringify(dataVersion(fileURLToPath(new URL(".", import.meta.url)))),
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.ts", "scripts/**/*.test.ts"],
  },
  fmt: {
    // The skills: installed by `neon skills`; formatting them would break skills-lock.json's
    // hashes. The fixtures: recorded landmarks, kept on one line.
    ignorePatterns: [".claude/skills/**", "src/modules/golf/domain/fixtures/**"],
  },
  lint: {
    plugins: ["react", "typescript", "oxc"],
    rules: {
      "react/rules-of-hooks": "error",
      "react/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    overrides: [
      {
        // Generated shadcn components: they export cva variants next to the component and
        // interpolate Recharts' loosely typed keys. Not worth diverging from upstream for.
        files: ["src/components/ui/**"],
        rules: {
          "react/only-export-components": "off",
          "typescript/restrict-template-expressions": "off",
        },
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
  plugins: lazyPlugins(() => [
    react(),
    tailwindcss(),
    // The service worker (/sw.js, Workbox): each deploy's app kept on the phone and opened
    // from it at once. A newer deploy waits until the next page change
    // (src/lib/service-worker.ts). /api never goes through it.
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      // public/manifest.webmanifest stays as it is.
      manifest: false,
      workbox: {
        // The app (theme.js too, which runs before it, and the mark), its code and styles
        // and the fonts' Latin subsets (æ, ø and å
        // included). The rest (the golf model's 12 MB of WebAssembly, rarer subsets, the
        // old .woff fallbacks) is kept the first time it loads, below.
        globPatterns: [
          "index.html",
          "theme.js",
          "favicon.svg",
          "**/*.{js,css}",
          "assets/*-latin-[0-9]*.woff2",
        ],
        navigateFallback: "/index.html",
        // The API, and files such as /manifest.webmanifest, are not pages.
        navigateFallbackDenylist: [/^\/api\//, /\/[^/]+\.[^/]+$/],
        // Named by their content's hash already.
        dontCacheBustURLsMatching: /^assets\//,
        cleanupOutdatedCaches: true,
        // The first worker takes the open page at once; a newer one still waits (prompt).
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/assets/"),
            handler: "CacheFirst",
            options: {
              cacheName: "assets",
              expiration: { maxEntries: 60 },
              // Vite's preview answers `Vary: Origin`; a hashed file is the same either way.
              matchOptions: { ignoreVary: true },
            },
          },
        ],
      },
    }),
  ]),
});
