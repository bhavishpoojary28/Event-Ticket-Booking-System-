import { defineConfig } from "eslint/config";
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default defineConfig([
  { ignores: ["dist/**", "client/dist/**", "node_modules/**", ".pdf-tools/**", "coverage/**"] },
  {
    files: ["index.ts", "server/src/**/*.ts", "client/src/**/*.{ts,tsx}", "client/vite.config.ts"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
  },
]);

