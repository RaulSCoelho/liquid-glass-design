// Lightweight Next profile (no database); copy eslint-rules/ alongside this configuration.
import { defineConfig, globalIgnores } from "eslint/config";
import base from "./eslint-rules/next-base.mjs";

export default defineConfig([
  ...base,
  // Design prototypes are review material, not website code. The distributed skill is linted and validated by its own scripts, not by the website.
  globalIgnores(["skills/**", "design/**"]),
  // shadcn/ui primitives are CLI output kept as generated (the Sidebar alone is ~700 lines); website code keeps the limit.
  { files: ["src/components/primitives/**"], rules: { "quality/max-lines": "off" } },
]);
