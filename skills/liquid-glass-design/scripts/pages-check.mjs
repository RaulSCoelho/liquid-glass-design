// Recipes page and playground acceptance: every recipe mounts without errors, colour changes
// build no maps, keyboard models work, playground exports/imports a config round trip and
// switches backgrounds, backends and comparisons on the same engine.
// Usage: node scripts/pages-check.mjs [chromeExecutable] [outDir]   (needs Playwright, see feature-check.mjs)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const playwright = process.env.LG_PLAYWRIGHT ? createRequire(import.meta.url)(process.env.LG_PLAYWRIGHT) : await import('playwright');
const [chromePath, outDir] = process.argv.slice(2);
if (outDir) await mkdir(outDir, { recursive: true });
const port = 4300 + Math.floor(Math.random() * 500);
const server = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(port)], { stdio: 'ignore' });
const origin = 'http://127.0.0.1:' + port;

async function check(browser, label) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text()); });
  // The browser's own favicon probe is not a page resource.
  page.on('response', response => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) errors.push(response.status() + ' ' + response.url()); });
  const r = { browser: label, version: browser.version() };

  // Recipes.
  await page.goto(origin + '/assets/vanilla/components.html');
  await page.waitForFunction(() => document.querySelectorAll('.lg-layer').length >= 25 &&
    [...document.querySelectorAll('.lg-layer')].every(l => l.dataset.lgMode));
  await page.waitForTimeout(800);
  r.recipes = await page.evaluate(() => ({ layers: document.querySelectorAll('.lg-layer').length,
    modes: [...new Set([...document.querySelectorAll('.lg-layer')].map(l => l.dataset.lgMode))] }));
  const stats = () => page.evaluate(async () => (await import('/assets/vanilla/liquid-glass.mjs')).glassStats());
  const builds = async () => (await stats()).generated;
  // Measure only after initial generation has settled: nothing queued or building, counter unchanged for 600 ms.
  const idle = s => !s.queued && !s.running && !s.decoding;
  const settle = async () => { let last, now = await stats();
    do { last = now; await page.waitForTimeout(600); now = await stats(); } while (now.generated !== last.generated || !idle(now));
    return now.generated; };
  const before = await settle();
  r.recipes.settled = await stats();
  await page.selectOption('#color', 'danger');
  await page.waitForTimeout(400);
  r.recipes.colorBuilds = (await builds()) - before;
  // Tabs keyboard: ArrowRight moves selection and the panel.
  await page.focus('#t1'); await page.keyboard.press('ArrowRight');
  r.recipes.tabs = await page.evaluate(() => ({ selected: document.activeElement.id, panel2: !document.getElementById('p2').hidden }));
  // Menubar roving tabindex.
  await page.focus('#menubar [role=menuitem]'); await page.keyboard.press('ArrowRight');
  r.recipes.menubar = await page.evaluate(() => document.activeElement.textContent);
  // Dropdown opens as a popover and focuses the first item.
  await page.click('#dropdown-trigger'); await page.waitForTimeout(150);
  r.recipes.dropdown = await page.evaluate(() => ({ expanded: document.getElementById('dropdown-trigger').getAttribute('aria-expanded'), focus: document.activeElement.textContent }));
  await page.keyboard.press('Escape');
  await page.click('#toast-trigger'); await page.waitForTimeout(300);
  r.recipes.toast = await page.evaluate(() => document.querySelectorAll('#toasts .lg-host').length);
  await page.click('#morph');
  assert.equal(await page.locator('#morph').getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#morph > .lg-layer').count(), 1, 'morph label keeps its optical layer');
  await page.click('#morph');
  if (outDir) await page.screenshot({ path: join(outDir, label + '-recipes.png'), fullPage: true });

  await page.goto(origin + '/assets/vanilla/index.html');
  await page.waitForSelector('#toggle > .lg-layer', { state: 'attached' });
  await page.click('#toggle');
  assert.equal(await page.locator('#toggle').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#toggle > .lg-layer').count(), 1, 'save label keeps its optical layer');

  // Playground.
  await page.goto(origin + '/playground/index.html');
  await page.waitForFunction(() => window.playground && playground.panes()[0]?.surfaces[0]?.inspect().mode);
  const config = await page.evaluate(() => playground.readConfig());
  assert.equal(config.format, 'liquid-glass/config');
  // Live option changes do not rebuild the stage; colour builds no maps. The fusion demo
  // animates continuously (streaming union maps), so it is switched off for this measurement.
  await page.uncheck('[name=demos]'); await page.dispatchEvent('[name=demos]', 'input');
  await page.waitForTimeout(800);
  const pb = await settle();
  await page.selectOption('[name=color]', 'success'); await page.waitForTimeout(400);
  r.playground = { colorBuilds: (await builds()) - pb };
  // Round trip: change state, export, reset, import, compare.
  await page.fill('[name=thickness]', '40'); await page.dispatchEvent('[name=thickness]', 'input');
  await page.selectOption('[name=shape]', 'rounded'); await page.dispatchEvent('[name=shape]', 'input');
  await page.click('#export');
  const exported = JSON.parse(await page.inputValue('#json'));
  await page.evaluate(() => { playground.writeConfig({ format: 'liquid-glass/config', version: 1, surface: { material: 'frost' } }); playground.update(); });
  await page.click('#import');
  const reimported = await page.evaluate(() => playground.readConfig());
  const { usage, ...expected } = exported;
  assert.deepEqual(JSON.parse(JSON.stringify(reimported)), expected, 'all configuration groups round trip');

  for (const invalid of [
    JSON.stringify({ ...expected, version: 2 }),
    JSON.stringify({ ...expected, surface: { ...expected.surface, geometry: { type: 'path', d: 'invalid' } } }),
    JSON.stringify({ ...expected, surface: { ...expected.surface, material: { preset: 'frost', bezel: 999 } } }),
    '{"format":"liquid-glass/config","version":1,"surface":{"size":{"width":1e999}}}',
    '{',
  ]) {
    await page.fill('#json', invalid);
    const unchanged = await page.evaluate(() => {
      const current = window.playground.panes()[0];
      document.querySelector('#import').click();
      return { samePane: current === window.playground.panes()[0], error: document.querySelector('#json').validationMessage,
        config: window.playground.readConfig() };
    });
    assert.equal(unchanged.samePane, true);
    assert.ok(unchanged.error);
    assert.deepEqual(JSON.parse(JSON.stringify(unchanged.config)), expected);
  }
  const websiteExport = { format: 'liquid-glass/config', version: 1,
    surface: { geometry: { type: 'rounded', radius: 32 }, material: { preset: 'frost', specular: 0.35 }, color: 'success' } };
  await page.fill('#json', JSON.stringify(websiteExport));
  await page.click('#import');
  const imported = await page.evaluate(() => playground.readConfig().surface);
  assert.deepEqual(imported.geometry, websiteExport.surface.geometry);
  assert.equal(imported.material.preset, 'frost');
  assert.equal(imported.material.specular, 0.35);
  assert.equal(imported.color, 'success');
  r.playground.roundTrip = true;
  r.playground.usage = exported.usage;
  // Backgrounds, comparisons and stress.
  r.playground.modes = {};
  for (const [bg, compare] of [['canvas', 'backend'], ['photo', 'scene'], ['text', 'refraction'], ['video', '']]) {
    await page.selectOption('[name=bg]', bg); await page.selectOption('[name=compare]', compare);
    await page.dispatchEvent('[name=compare]', 'input');
    await page.waitForTimeout(1200);
    r.playground.modes[bg + '/' + (compare || 'none')] = await page.evaluate(() => playground.panes().map(p => p.surfaces[0].inspect().mode));
  }
  const stopped = await page.evaluate(() => {
    const source = playground.panes()[0].source;
    const tracks = source.srcObject?.getTracks() ?? [];
    const wasLive = tracks.every(track => track.readyState === 'live');
    const bg = document.querySelector('[name=bg]');
    bg.value = 'photo';
    bg.dispatchEvent(new Event('input', { bubbles: true }));
    return { kind: source.localName, wasLive, released: source.srcObject == null && tracks.every(track => track.readyState === 'ended') };
  });
  assert.ok(stopped.wasLive && stopped.released);
  assert.ok(await page.locator('img.source').evaluate(async source => {
    await source.decode();
    return source.naturalWidth;
  }), 'Photo decodes');
  r.playground.videoTeardown = stopped;
  await page.uncheck('[name=verified]');
  await page.selectOption('[name=backend]', 'svg');
  await page.waitForFunction(() => playground.panes()[0].surfaces[0].inspect().mode === 'scene');
  await page.selectOption('[name=backend]', 'auto');
  await page.waitForFunction(() => ['blur', 'solid'].includes(playground.panes()[0].surfaces[0].inspect().mode));
  assert.equal(await page.locator('.g .lg-scene').count(), 0, 'auto clears the explicitly selected scene');
  r.playground.sourceReset = true;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.check('[name=demos]');
  const fusion = page.locator('.demo .fusion i').last();
  const resting = await fusion.evaluate(el => el.getBoundingClientRect().left);
  await page.waitForTimeout(350);
  assert.equal(await fusion.evaluate(el => el.getBoundingClientRect().left), resting, 'fusion remains still under reduced motion');
  await page.uncheck('[name=demos]');
  await page.fill('[name=count]', '60'); await page.dispatchEvent('[name=count]', 'input');
  await page.waitForTimeout(1500);
  r.playground.stress = await page.evaluate(() => playground.panes().map(p => p.surfaces.length));
  if (outDir) await page.screenshot({ path: join(outDir, label + '-playground.png') });
  await page.fill('[name=count]', '1');
  await page.selectOption('[name=compare]', 'refraction');
  await page.setViewportSize({ width: 360, height: 800 });
  r.playground.narrowLayout = await page.evaluate(() => {
    const [first, second] = [...document.querySelectorAll('.pane')].map(pane => pane.getBoundingClientRect());
    return { overflow: document.documentElement.scrollWidth - innerWidth, previewWidth: first.width,
      stacked: second.top >= first.bottom };
  });
  assert.deepEqual(r.playground.narrowLayout, { overflow: 0, previewWidth: 360, stacked: true });
  await page.selectOption('[name=bg]', 'photo');
  await page.locator('img.source').first().evaluate(img => img.decode());
  await page.setViewportSize({ width: 768, height: 1024 });
  r.playground.tabletDiagnostics = await page.locator('main + aside').evaluate(el => el.getBoundingClientRect().width);
  assert.equal(r.playground.tabletDiagnostics, 768, 'diagnostics span both tablet columns');
  r.errors = errors;
  assert.ok(r.recipes.layers >= 25, label + ' recipes mounted');
  assert.equal(r.recipes.colorBuilds, 0, 'recipe colour change builds no maps; settled ' + JSON.stringify(r.recipes.settled));
  assert.equal(r.recipes.tabs.selected, 't2'); assert.ok(r.recipes.tabs.panel2);
  assert.equal(r.recipes.menubar, 'Editar');
  assert.equal(r.recipes.dropdown.expanded, 'true');
  assert.equal(r.recipes.toast, 1);
  assert.equal(r.playground.colorBuilds, 0, 'playground colour change builds no maps');
  assert.ok(r.playground.roundTrip, 'export/import round trip');
  assert.ok(r.playground.stress.every(n => n === 60));
  assert.deepEqual(errors, []);
  return r;
}

try {
  await new Promise(resolve => setTimeout(resolve, 400));
  const results = [];
  for (const [type, options, label] of [[playwright.chromium, chromePath ? { executablePath: chromePath } : {}, 'chromium'], [playwright.firefox, {}, 'firefox'], [playwright.webkit, {}, 'webkit']]) {
    const browser = await type.launch(options);
    try { results.push(await check(browser, label)); }
    finally { await browser.close(); }
  }
  console.log(JSON.stringify(results, null, 1));
} finally { server.kill(); }
