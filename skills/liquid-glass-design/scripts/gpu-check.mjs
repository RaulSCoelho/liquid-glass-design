// GPU scene backend acceptance: live sources, SVG/GPU parity, fusion over pixels without
// map generation, context loss and restoration, teardown.
// Usage: node scripts/gpu-check.mjs [chromeExecutable] [outDir]   (needs Playwright, see feature-check.mjs)
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { decodePng, compare } from './compare-pixels.mjs';

const playwright = process.env.LG_PLAYWRIGHT ? createRequire(import.meta.url)(process.env.LG_PLAYWRIGHT) : await import('playwright');
const [chromePath, outDir] = process.argv.slice(2);
if (outDir) await mkdir(outDir, { recursive: true });
const root = new URL('../', import.meta.url);
const types = new Map([['.mjs', 'text/javascript'], ['.html', 'text/html'], ['.css', 'text/css']]);
const server = createServer(async (req, res) => {
  try {
    const relative = req.url.split('?')[0].slice(1);
    if (!/^(scripts|assets)\/[a-zA-Z0-9./-]+$/.test(relative) || relative.includes('..')) throw Error();
    res.setHeader('Content-Type', types.get(extname(relative)) ?? 'application/octet-stream');
    res.end(await readFile(new URL(relative, root)));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const shot = async (page, clip) => decodePng(await page.screenshot({ clip }));

async function run(type, options, label) {
  const browser = await type.launch(options);
  try { return await check(browser, label); } finally { await browser.close(); }
}

async function check(browser, label) {
  const page = await browser.newPage({ viewport: { width: 620, height: 760 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(15000);
  const step = name => process.stderr.write(label + ': ' + name + '\n');
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  step('load'); await page.goto(origin + '/scripts/gpu.html');
  try {
    await page.waitForFunction(() => window.gx && gx.surfaces.gpu.inspect().mode === 'webgl' && gx.surfaces.svg.inspect().mode === 'scene', null, { timeout: 10000 });
  } catch (error) {
    // Record why WebGL2 is missing, so hosted runners without a GPU are diagnosable from the log.
    const modes = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      let reason = '';
      canvas.addEventListener('webglcontextcreationerror', event => { reason = event.statusMessage; });
      const webgl2 = Boolean(canvas.getContext('webgl2'));
      return { webgl2, reason, ...(window.gx && { gpu: gx.gpuStats(),
        modes: Object.fromEntries(Object.entries(gx.surfaces).map(([k, s]) => [k, s.inspect().mode])) }) };
    });
    throw Error('backend not ready ' + JSON.stringify(modes) + ' ' + JSON.stringify(errors));
  }
  await page.waitForFunction(() => (!gx.surfaces.video || gx.surfaces.video.inspect().mode === 'webgl') && gx.surfaces.canvas.inspect().mode === 'webgl');
  await page.waitForTimeout(500);
  step('parity'); const r = { browser: label, version: browser.version(), video: await page.evaluate(() => !!gx.surfaces.video) };
  // Parity: the same material over the same pixels through both backends.
  const a = await shot(page, { x: 40, y: 60, width: 220, height: 100 });
  const b = await shot(page, { x: 340, y: 60, width: 220, height: 100 });
  r.parity = compare(a, b, 32);
  r.parity.percent = +(100 * r.parity.changed / r.parity.total).toFixed(2);
  // Refraction is real on the GPU path: compare against zero gain.
  await page.evaluate(() => gx.surfaces.gpu.update({ material: { tintOpacity: 0, specular: 0, saturation: 1, blur: 0, thickness: 32, refraction: 0 } }));
  await page.waitForTimeout(150);
  r.gpuRefracts = compare(b, await shot(page, { x: 340, y: 60, width: 220, height: 100 }), 24).changed;
  // Live sources redraw per frame; fusion moves without building maps.
  step('live'); const before = await page.evaluate(() => ({ builds: gx.glassStats().generated, draws: gx.gpuStats().draws }));
  await page.evaluate(() => { const b = document.querySelector('#group > i:last-child'); let x = 180;
    return new Promise(done => { (function step() { x -= 4; b.style.left = x + 'px'; gx.group.refreshNow(); if (x > 100) requestAnimationFrame(step); else done(); })(); setTimeout(done, 5000); }); });
  await page.waitForTimeout(300);
  r.live = await page.evaluate(b => ({ builds: gx.glassStats().generated - b.builds, draws: gx.gpuStats().draws - b.draws,
    group: gx.group.surface.inspect().mode, uploads: gx.gpuStats().uploads, textures: gx.gpuStats().textures }), before);
  // Context loss falls back, restoration returns to the GPU.
  step('loss'); r.lossSupported = await page.evaluate(() => gx.lose());
  if (r.lossSupported) {
    await page.waitForFunction(() => gx.surfaces.canvas.inspect().mode === 'blur' && gx.surfaces.gpu.inspect().mode === 'scene', null, { timeout: 3000 });
    r.duringLoss = await page.evaluate(() => ({ canvas: gx.surfaces.canvas.inspect().mode, img: gx.surfaces.gpu.inspect().mode }));
    await page.waitForFunction(() => gx.surfaces.canvas.inspect().mode === 'webgl', null, { timeout: 5000 });
    r.restored = true;
  }
  if (outDir) await writeFile(join(outDir, label + '-gpu.png'), await page.screenshot());
  await page.evaluate(() => gx.destroyAll());
  r.teardown = await page.evaluate(() => ({ ...gx.gpuStats(), mounted: gx.glassStats().mounted, filters: gx.glassStats().filters }));
  r.errors = errors;

  assert.ok(r.gpuRefracts > 300, label + ' GPU refraction');
  assert.ok(r.parity.percent < 6, label + ' SVG/GPU parity ' + JSON.stringify(r.parity));
  assert.equal(r.live.builds, 0, 'fusion over pixels must not build maps');
  assert.ok(r.live.draws > 10);
  assert.equal(r.live.group, 'webgl');
  for (const key of ['surfaces', 'textures', 'mounted', 'filters']) {
    assert.equal(r.teardown[key], 0, label + ' teardown ' + key);
  }
  assert.deepEqual(errors, []);
  return r;
}

try {
  for (const label of ['chromium', 'firefox', 'webkit']) {
    // Firefox can block software WebGL on GPU-less hosts; the GPU path under test needs a context.
    const options = label === 'chromium' && chromePath ? { executablePath: chromePath }
      : label === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true } } : {};
    console.log(JSON.stringify(await run(playwright[label], options, label)));
  }
} finally { server.close(); }
