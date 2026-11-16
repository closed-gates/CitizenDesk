import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // MVC layer rules (see AGENTS.md). `npm run lint` fails when a layer reaches where it must not.
  {
    files: ["app/**", "views/**", "controllers/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/lib/db", "@/lib/generated/*"], message: "Only models/ may touch the database." }] },
      ],
    },
  },
  {
    files: ["views/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/lib/db", "@/lib/generated/*"], message: "Only models/ may touch the database." },
            { group: ["@/lib/auth/server"], message: "Views do not read the session; a controller passes data in." },
            {
              group: ["@/models/*"],
              allowTypeImports: true,
              message: "Views may import types from models, never functions.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["models/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/controllers/*", "@/views/*", "@/app/*"], message: "Models know nothing above them." }] },
      ],
    },
  },
  {
    files: ["controllers/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/lib/db", "@/lib/generated/*"], message: "Only models/ may touch the database." },
            { group: ["@/views/*", "@/app/*"], message: "Controllers return data; they do not import views." },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
