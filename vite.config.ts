import cloudflareLint from "@cloudflare/oxlint-config/vite-plus";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { redact } from "@tanstack/redact/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

export default defineConfig({
  // oxlint-disable-next-line typescript/no-unsafe-return -- redact() is typed as `any` upstream
  plugins: lazyPlugins(() => [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(),
    react(),
    redact(),
    tailwindcss(),
  ]),

  // the maplibre worker imports shared chunks, which only an es worker can
  worker: { format: "es" },

  // the strictest mix of genred, uncalled and the old antfu + tanstack router eslint configs,
  // on top of the cloudflare preset. every rule is an error, warnings get ignored anyway
  lint: {
    extends: [cloudflareLint],
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "error",
    },
    env: cloudflareLint.env,
    settings: {
      "better-tailwindcss": {
        entryPoint: "./src/style.css",
      },
    },
    ignorePatterns: [
      ...cloudflareLint.ignorePatterns,
      "dist/**",
      ".wrangler/**",
      ".tanstack/**",
      "src/routeTree.gen.ts",
      "worker-configuration.d.ts",
    ],
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
      {
        name: "tanstack-router",
        specifier: "@tanstack/eslint-plugin-router",
      },
    ],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",

      // the automatic jsx runtime imports what jsx needs
      "react/react-in-jsx-scope": "off",

      // the cloudflare preset turns these anti-slop rules of its nkzw base off
      "quality/no-known-value-widening": "error",
      "quality/no-object-parameters": "error",

      "tanstack-router/create-route-property-order": "error",
      "tanstack-router/route-param-names": "error",
      "tanstack-router/no-unselected-router-state": "error",
      "tanstack-router/prefer-structural-sharing": "error",
    },
    overrides: [
      {
        // scripts run by hand and report what they did
        files: ["scripts/**"],
        rules: { "no-console": "off" },
      },
      {
        // a property often holds only for some of the generated values, and the steps of a
        // model test run one after the other
        files: ["test/**"],
        rules: { "vitest/no-conditional-expect": "off", "no-await-in-loop": "off" },
      },
      {
        files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
        jsPlugins: ["eslint-plugin-better-tailwindcss"],
        plugins: ["react"],
        rules: {
          "better-tailwindcss/enforce-consistent-class-order": "error",
          // oxfmt wraps lines
          "better-tailwindcss/enforce-consistent-line-wrapping": "off",
          "better-tailwindcss/enforce-consistent-variable-syntax": "error",
          "better-tailwindcss/enforce-consistent-important-position": "error",
          "better-tailwindcss/enforce-shorthand-classes": "error",
          "better-tailwindcss/enforce-canonical-classes": "error",
          "better-tailwindcss/no-deprecated-classes": "error",
          "better-tailwindcss/no-duplicate-classes": "error",
          "better-tailwindcss/no-unnecessary-whitespace": "error",
          "better-tailwindcss/no-concatenated-classes": "error",
          "better-tailwindcss/no-conflicting-classes": "error",
          "better-tailwindcss/no-unknown-classes": "error",

          // the react compiler rules
          "react/rules-of-hooks": "error",
          "react/exhaustive-deps": "error",
          "react/static-components": "error",
          "react/use-memo": "error",
          "react/void-use-memo": "error",
          "react/preserve-manual-memoization": "error",
          "react/incompatible-library": "error",
          "react/immutability": "error",
          "react/globals": "error",
          "react/refs": "error",
          "react/set-state-in-effect": "error",
          "react/error-boundaries": "error",
          "react/purity": "error",
          "react/set-state-in-render": "error",
          "react/unsupported-syntax": "error",
        },
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },

  fmt: {
    ignorePatterns: [
      "src/routeTree.gen.ts",
      "src/lib/*.gen.json",
      "pnpm-lock.yaml",
      "worker-configuration.d.ts",
    ],
  },
});
