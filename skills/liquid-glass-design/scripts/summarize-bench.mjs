// Summarize benchmark.mjs JSON output: medians per surface count, optional A/B comparison.
// Usage: node scripts/summarize-bench.mjs new.json [baseline.json]
import { readFileSync } from 'node:fs';

const load = path => JSON.parse(readFileSync(path, 'utf8'));
const median = values => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return NaN;
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const percentile = (values, p) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : NaN;
};
const scenarios = ['cold', 'replay', 'gain', 'light', 'physics', 'teardown'];

export function summarize(json) {
  const byCount = new Map();
  for (const run of json.results) {
    if (!byCount.has(run.count)) byCount.set(run.count, []);
    byCount.get(run.count).push(run);
  }
  const rows = [];
  for (const [count, runs] of [...byCount].sort((a, b) => a[0] - b[0])) {
    const row = { count };
    for (const s of scenarios) row[s] = median(runs.map(run => run[s]?.ms));
    const all = runs.flatMap(run => run.frames?.all ?? []);
    row.allP95 = percentile(all, 0.95);
    row.allP99 = percentile(all, 0.99);
    row.lightRg = median(runs.map(run => run.light?.delta?.displacementBuilds));
    row.gainBuilds = median(runs.map(run => run.gain?.delta?.generated));
    rows.push(row);
  }
  return rows;
}

const fmt = value => Number.isFinite(value) ? value.toFixed(1) : '-';
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('summarize-bench.mjs')) {
  const current = summarize(load(process.argv[2]));
  const base = process.argv[3] ? summarize(load(process.argv[3])) : null;
  const header = ['count', ...scenarios, 'allP95', 'allP99', 'lightRg', 'gainBuilds'];
  console.log('| ' + header.join(' | ') + ' |');
  console.log('|' + header.map(() => '---:').join('|') + '|');
  for (const row of current) {
    const before = base?.find(item => item.count === row.count);
    console.log('| ' + header.map(key => key === 'count' ? row.count
      : before ? fmt(before[key]) + ' → ' + fmt(row[key]) : fmt(row[key])).join(' | ') + ' |');
  }
}

// Feature scenarios (bench-features.html): medians per surface count.
export function summarizeFeatures(json) {
  const byCount = new Map();
  for (const run of json.features ?? []) (byCount.get(run.count) ?? byCount.set(run.count, []).get(run.count)).push(run);
  return [...byCount].sort((a, b) => a[0] - b[0]).map(([count, runs]) => {
    const m = pick => median(runs.map(pick));
    return { count,
      colorMs: m(r => r.color?.ms), colorBuilds: m(r => r.color?.builds.generated + r.colorSwap?.builds.generated + r.tint?.builds.generated),
      themeP95: m(r => r.theme?.p95), themeBuilds: m(r => r.theme?.builds.generated),
      elasticP95: m(r => r.elastic?.p95), elasticBuilds: m(r => r.elastic?.builds.generated),
      morphP95: m(r => r.morph?.p95), morphBuilds: m(r => r.morph?.builds.generated),
      fusionP95: m(r => r.fusion?.p95), fusionBuilds: m(r => r.fusion?.builds.generated),
      tabsP95: m(r => r.tabs?.p95), tabsBuilds: m(r => r.tabs?.builds.generated),
      sceneP95: m(r => r.scene?.p95), gpuP95: m(r => r.gpu?.p95), gpuDraws: m(r => r.gpu?.draws),
      lossFallbackMs: m(r => r.contextLoss?.fallbackMs), lossRestoreMs: m(r => r.contextLoss?.restoreMs) };
  });
}
if (process.argv[1]?.endsWith('summarize-bench.mjs')) {
  const rows = summarizeFeatures(load(process.argv[2]));
  if (rows.length) {
    const keys = Object.keys(rows[0]);
    console.log('\n| ' + keys.join(' | ') + ' |\n|' + keys.map(() => '---:').join('|') + '|');
    for (const row of rows) console.log('| ' + keys.map(key => key === 'count' ? row.count : fmt(row[key])).join(' | ') + ' |');
  }
}
