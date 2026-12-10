// Serves the skill's development playground as-is next to the static site: copies it, with the engine
// files it imports by relative path, into out/skill/. Run after `next build`; the skill stays untouched.
import { cp, stat } from "node:fs/promises";

const from = new URL("../skills/liquid-glass-design/", import.meta.url);
const to = new URL("../out/skill/", import.meta.url);

await stat(new URL("../out/", import.meta.url)).catch(() => {
  throw new Error("out/ is missing: run `next build` first.");
});
for (const folder of ["playground/", "assets/vanilla/"]) {
  await cp(new URL(folder, from), new URL(folder, to), { recursive: true });
}
console.log("Copied the skill playground to out/skill/playground/index.html");
