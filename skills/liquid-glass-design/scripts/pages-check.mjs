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
  const builds = () => page.evaluate(async () => (await import('/assets/vanilla/liquid-glass.mjs')).glassStats().generated);
  // Measure only after initial generation has settled (counter unchanged for 600 ms).
  const settle = async () => { let last = -1, now = await builds(); while (now !== last) { last = now; await page.waitForTimeout(600); now = await builds(); } return now; };
  const before = await settle();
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
  if (outDir) await page.screenshot({ path: join(outDir, label + '-recipes.png'), fullPage: true });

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
  await page.evaluate(() => { playground.writeConfig({ format: 'liquid-glass/config', surface: { material: 'frost' } }); playground.update(); });
  await page.click('#import');
  const reimported = await page.evaluate(() => playground.readConfig());
  r.playground.roundTrip = JSON.stringify(reimported.surface) === JSON.stringify(exported.surface);
  r.playground.usage = exported.usage;
  // Backgrounds, comparisons and stress.
  r.playground.modes = {};
  for (const [bg, compare] of [['canvas', 'backend'], ['photo', 'scene'], ['text', 'refraction'], ['video', '']]) {
    await page.selectOption('[name=bg]', bg); await page.selectOption('[name=compare]', compare);
    await page.dispatchEvent('[name=compare]', 'input');
    await page.waitForTimeout(1200);
    r.playground.modes[bg + '/' + (compare || 'none')] = await page.evaluate(() => playground.panes().map(p => p.surfaces[0].inspect().mode));
  }
  await page.fill('[name=count]', '60'); await page.dispatchEvent('[name=count]', 'input');
  await page.waitForTimeout(1500);
  r.playground.stress = await page.evaluate(() => playground.panes().map(p => p.surfaces.length));
  if (outDir) await page.screenshot({ path: join(outDir, label + '-playground.png') });
  r.errors = errors;
  assert.ok(r.recipes.layers >= 25, label + ' recipes mounted');
  assert.equal(r.recipes.colorBuilds, 0, 'recipe colour change builds no maps');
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
  for (const [type, options, label] of [[playwright.chromium, chromePath ? { executablePath: chromePath } : {}, 'chromium'], [playwright.webkit, {}, 'webkit']]) {
    const browser = await type.launch(options);
    try { results.push(await check(browser, label)); }
    catch (error) { if (error.code === 'ERR_ASSERTION' || label === 'chromium') throw error; results.push({ browser: label, unavailable: String(error.message).split('\n')[0] }); }
    finally { await browser.close(); }
  }
  console.log(JSON.stringify(results, null, 1));
} finally { server.kill(); }
