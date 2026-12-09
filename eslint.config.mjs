// Lightweight Next profile (no database); copy eslint-rules/ alongside this configuration.
import { defineConfig, globalIgnores } from "eslint/config";
import base from "./eslint-rules/next-base.mjs";

export default defineConfig([
  ...base,
  // The distributed skill is linted and validated by its own scripts, not by the website.
  globalIgnores(["skills/**"]),
]);
