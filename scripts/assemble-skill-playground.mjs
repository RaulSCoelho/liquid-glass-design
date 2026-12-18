// Mount a separately validated skill artifact beside the static site.
import { cp, lstat, mkdir, mkdtemp, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";

const [source, output] = process.argv.slice(2);
if (!source || !output) throw new Error("Usage: node scripts/assemble-skill-playground.mjs <validated-skill-directory> <site-export>");
if (!(await lstat(join(output, "index.html"))).isFile()) throw new Error("Missing site export");

const resources = ["playground", "assets/vanilla", "scripts/photo.jpg"];
async function verifyResource(path) {
  const entry = await lstat(path);
  if (entry.isDirectory()) {
    await Promise.all((await readdir(path)).map((name) => verifyResource(join(path, name))));
  } else if (!entry.isFile()) {
    throw new Error(`Expected a regular distribution resource: ${path}`);
  }
}
await Promise.all([...resources, "playground/index.html"].map((path) => verifyResource(join(source, path))));

const staging = await mkdtemp(join(output, ".skill-"));
try {
  await mkdir(join(staging, "assets"));
  await mkdir(join(staging, "scripts"));
  for (const path of resources) {
    await cp(join(source, path), join(staging, path), { recursive: true });
  }
  await rename(staging, join(output, "skill"));
} finally {
  await rm(staging, { recursive: true, force: true });
}
