import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import { serviceWorker } from "./scripts/service-worker.ts";

// https://viteplus.dev/config/
export default defineConfig({
  define: {
    // Names the deploy, so answers kept on the phone from an earlier one are dropped.
    __BUILD_ID__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA ?? `local-${Date.now()}`),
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
  plugins: lazyPlugins(() => [react(), tailwindcss(), serviceWorker()]),
});
