// Verifies the static export in out/ without depending on page content:
// every root-relative reference must carry the base path and resolve to an
// emitted file, and every CSS url() must resolve next to its stylesheet.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, dirname, posix } from "node:path";

const out = process.argv[2] ?? "out";
const base = (process.env.PAGES_BASE_PATH ?? "").replace(/\/$/, "");
const errors = [];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function resolveFile(urlPath) {
  const clean = urlPath.split(/[?#]/)[0].slice(base.length);
  const candidate = join(out, clean.endsWith("/") ? clean + "index.html" : clean);
  if (existsSync(candidate) && statSync(candidate).isFile()) return true;
  return existsSync(join(out, clean, "index.html"));
}

if (!existsSync(join(out, "index.html"))) errors.push("out/index.html is missing");

const files = walk(out);
const htmlFiles = files.filter((f) => f.endsWith(".html"));
const cssFiles = files.filter((f) => f.endsWith(".css"));

for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]*)"/g)) {
    if (!url.startsWith("/") || url.startsWith("//")) continue;
    const inBase = base === "" || url === base || url.startsWith(base + "/");
    if (!inBase) {
      errors.push(`${file}: "${url}" is missing the base path ${base || "(none)"}`);
      continue;
    }
    if (!resolveFile(url)) errors.push(`${file}: "${url}" does not exist in out/`);
  }
}

for (const file of cssFiles) {
  const css = readFileSync(file, "utf8");
  for (const [, ref] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (/^(data:|https?:|#)/.test(ref)) continue;
    const target = ref.startsWith("/")
      ? join(out, ref.slice(base.length + 1).split(/[?#]/)[0])
      : join(dirname(file), ref.split(/[?#]/)[0]);
    if (!existsSync(target)) errors.push(`${file}: url(${ref}) does not exist`);
  }
}

if (base && !htmlFiles.some((f) => readFileSync(f, "utf8").includes(`${base}/_next/`))) {
  errors.push(`no reference to ${base}/_next/ found in any HTML file`);
}

if (errors.length) {
  process.stderr.write(`Export verification failed:\n${errors.map((e) => `- ${e}`).join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Export verified: ${htmlFiles.length} HTML, ${cssFiles.length} CSS, base "${base || "/"}"\n`);
}
