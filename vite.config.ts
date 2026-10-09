import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

// https://viteplus.dev/config/
export default defineConfig({
  // The Clerk Marketplace integration manages this key under its Next.js name. Exposing
  // that one name beats keeping a VITE_ copy in sync by hand.
  envPrefix: ["VITE_", "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.ts", "scripts/**/*.test.ts"],
  },
  fmt: {},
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
  plugins: lazyPlugins(() => [react(), tailwindcss()]),
});
