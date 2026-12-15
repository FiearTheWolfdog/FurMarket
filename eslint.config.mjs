import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const moduleInternals = {
  group: ["@/modules/*/*"],
  message: "Import another module only through its public index (@/modules/<name>).",
};

const databaseAccess = {
  group: [
    "@/server/db",
    "@/server/db/*",
    "@prisma/client",
    "@prisma/client/*",
    "@/generated/*",
    "@/modules/*/repository",
  ],
  message: "Only a module's repository may reach the database. Go through its service or queries.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "src/generated/**",
  ]),
  {
    rules: {
      "react/no-danger": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name=/^\\$(queryRawUnsafe|executeRawUnsafe)$/]",
          message:
            "Unsafe raw SQL is banned. Use the tagged-template $queryRaw / $executeRaw so values are parameterized.",
        },
      ],
      "no-restricted-imports": ["error", { patterns: [moduleInternals] }],
    },
  },
  {
    // UI code reaches data only through a module's public API, never the database.
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [moduleInternals, databaseAccess] }],
    },
  },
  {
    // Inside a module, only repository.ts talks to the database.
    files: ["src/modules/**/*.{ts,tsx}"],
    ignores: ["src/modules/**/repository.ts", "src/modules/**/*.test.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [moduleInternals, databaseAccess] }],
    },
  },
  {
    // Tests may reach into a module's internals and the database to check them.
    files: ["tests/**/*.ts", "src/**/*.test.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    // Playwright fixtures take a callback named `use`, which is not React's `use` hook.
    files: ["tests/e2e/**/*.ts"],
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
]);

export default eslintConfig;
