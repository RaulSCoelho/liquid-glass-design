// Bundle weight: per-file raw/minified/gzip/brotli and tree-shaken entry scenarios (eager vs
// lazy chunks). Needs esbuild for minification only: LG_ESBUILD=<path to esbuild package> or an
// installed `esbuild`. Usage: node scripts/bundle-size.mjs [baselineAssetsDir] [out.json]
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import { join, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const esbuild = process.env.LG_ESBUILD ? createRequire(import.meta.url)(process.env.LG_ESBUILD) : await import('esbuild');
const [baselineDir, outFile] = process.argv.slice(2);
const nextDir = fileURLToPath(new URL('../assets/vanilla/', import.meta.url));
const sizes = text => {
  const bytes = Buffer.from(text);
  return { gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length };
};

async function files(dir) {
  const out = [];
  for (const name of (await readdir(dir)).sort()) {
    const ext = extname(name);
    if (ext !== '.mjs' && ext !== '.css') continue;
    const source = await readFile(join(dir, name), 'utf8');
    const min = (await esbuild.transform(source, { loader: ext === '.css' ? 'css' : 'js', minify: true, format: ext === '.css' ? undefined : 'esm' })).code;
    out.push({ file: name, raw: Buffer.byteLength(source), min: Buffer.byteLength(min), ...sizes(min) });
  }
  return out;
}

// Bundle an entry with code splitting: chunks reachable by static imports are eager,
// chunks behind import() are lazy (zero cost until a surface needs them).
async function scenario(dir, name, code) {
  const result = await esbuild.build({ stdin: { contents: code, resolveDir: dir, loader: 'js' }, bundle: true, splitting: true,
    format: 'esm', minify: true, write: false, outdir: '/out', metafile: true, logLevel: 'silent' });
  const outputs = result.metafile.outputs;
  const entry = Object.keys(outputs).find(key => outputs[key].entryPoint === '<stdin>');
  const eager = new Set([entry]);
  for (const key of eager) for (const item of outputs[key].imports) if (item.kind === 'import-statement' && outputs[item.path]) eager.add(item.path);
  const text = path => result.outputFiles.find(file => file.path.replace(/\\/g, '/').endsWith(path.replace(/^\/?out\//, '/'))).text;
  const total = keys => { const joined = keys.map(text).join('\n'); return { min: Buffer.byteLength(joined), ...sizes(joined) }; };
  const lazy = Object.keys(outputs).filter(key => !eager.has(key) && key.endsWith('.js'));
  return { scenario: name, eager: total([...eager]), lazy: lazy.length ? total(lazy) : null };
}

const report = { next: await files(nextDir), scenarios: [] };
const entries = [
  ['core: mountGlass', "export { mountGlass } from './liquid-glass.mjs';"],
  ['core + color/scene API', "export { mountGlass, configureGlass, syncScenes, resolveGlassColor } from './liquid-glass.mjs';"],
  ['motion only', "export { animate, springs, pressable } from './motion.mjs';"],
  ['tabs', "export { glassTabs } from './components.mjs';"],
  ['all components', "export * from './components.mjs';"]
];
for (const [name, code] of entries) report.scenarios.push({ build: 'next', ...await scenario(nextDir, name, code) });
if (baselineDir) {
  report.baseline = await files(baselineDir);
  report.scenarios.push({ build: 'baseline', ...await scenario(baselineDir, 'core: mountGlass', "export { mountGlass } from './liquid-glass.mjs';") });
}
const kb = n => (n / 1024).toFixed(1);
for (const [label, list] of [['next', report.next], ['baseline', report.baseline]]) {
  if (!list) continue;
  console.log('\n' + label + ' files | raw KiB | min | gzip | br');
  for (const f of list) console.log([f.file, kb(f.raw), kb(f.min), kb(f.gzip), kb(f.brotli)].join(' | '));
}
console.log('\nscenario | eager min/gzip/br KiB | lazy min/gzip/br KiB');
for (const s of report.scenarios) console.log([s.build + ' ' + s.scenario, [s.eager.min, s.eager.gzip, s.eager.brotli].map(kb).join('/'),
  s.lazy ? [s.lazy.min, s.lazy.gzip, s.lazy.brotli].map(kb).join('/') : '-'].join(' | '));
if (outFile) await writeFile(outFile, JSON.stringify(report, null, 2) + '\n');
void basename;
