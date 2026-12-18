import { lstat, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import ts from "typescript";

const skillPath = /(?:^|[\\/])skills(?:[\\/]|$)/;

async function verify(path) {
  const entry = await lstat(path);
  if (entry.isSymbolicLink()) throw new Error(`Symlink in website source: ${path}`);
  if (entry.isDirectory()) {
    await Promise.all((await readdir(path)).map((name) => verify(join(path, name))));
    return;
  }
  if (!/\.(?:[cm]?[jt]sx?|css|json)$/.test(path)) return;

  const source = await readFile(path, "utf8");
  const imports = ts.preProcessFile(source, true, true).importedFiles.map(({ fileName }) => fileName);
  const cssImports = [...source.matchAll(/(?:@import\s+(?:url\(\s*)?|url\(\s*)["']?([^"'\s;)]+)/g)].map((match) => match[1]);
  if ([...imports, ...cssImports].some((specifier) => !/^https?:\/\//.test(specifier) && skillPath.test(specifier))
      || (path === "tsconfig.json" && Object.values(ts.readConfigFile(path, () => source).config.compilerOptions.paths ?? {})
        .flat().some((target) => skillPath.test(target)))) {
    throw new Error(`Website source references the skill tree: ${path}`);
  }
}

await Promise.all(["src", "public", "next.config.ts", "tsconfig.json"].map(verify));
