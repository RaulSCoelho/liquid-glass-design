// Browser acceptance for colors, elastic nine-slice, fusion, scene backend, dispersion,
// tabs with Active Indicator + Hover Echo, switch, slider, morph and teardown.
// Requires Playwright: `npm i playwright` (or LG_PLAYWRIGHT=path/to/node_modules/playwright).
// Usage: node scripts/feature-check.mjs [chromeExecutable] [outDir]
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { decodePng, compare } from './compare-pixels.mjs';

const playwright = process.env.LG_PLAYWRIGHT
  ? createRequire(import.meta.url)(process.env.LG_PLAYWRIGHT) : await import('playwright');
const chromePath = process.argv[2];
const outDir = process.argv[3];
if (outDir) await mkdir(outDir, { recursive: true });
const root = new URL('../', import.meta.url);
const types = new Map([['.mjs', 'text/javascript'], ['.html', 'text/html'], ['.css', 'text/css'], ['.jpg', 'image/jpeg'], ['.svg', 'image/svg+xml']]);
const server = createServer(async (req, res) => {
  try {
    const relative = req.url.split('?')[0].slice(1);
    if (!/^(scripts|assets|playground)\/[a-zA-Z0-9./-]+$/.test(relative) || relative.includes('..')) throw Error();
    res.setHeader('Content-Type', types.get(extname(relative)) ?? 'application/octet-stream');
    res.end(await readFile(new URL(relative, root)));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const report = { results: {} };

async function until(page, expression, timeout = 8000) {
  await page.waitForFunction(expression, null, { timeout, polling: 50 });
}
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
// Streaming surfaces show a landed draft map first and converge after: wait until no map is queued or building.
const settle = page => page.waitForFunction(() => new Promise(resolve => { const idle = () => { const s = fx.glassStats(); return !s.queued && !s.running && !s.decoding; };
  const start = fx.glassStats().generated; setTimeout(() => resolve(idle() && fx.glassStats().generated === start), 300); }), null, { timeout: 8000, polling: 50 });
async function region(page, clip) {
  return decodePng(await page.screenshot({ clip }));
}

async function chromium(browser) {
  const page = await browser.newPage({ viewport: { width: 900, height: 820 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto(origin + '/scripts/features.html');
  await until(page, 'window.fx?.ready()');
  await until(page, "fx.group.surface?.inspect().mode === 'optical'");
  await settle(page);
  const r = {};

  // 1. Color is composition: changing it, or the token behind it, builds zero maps.
  const before = await page.evaluate(() => fx.glassStats().generated);
  await page.evaluate(() => fx.surfaces.colored.update({ color: 'danger' }));
  await frames(page);
  await page.evaluate(() => document.documentElement.style.setProperty('--lg-color-danger', '#00a0ff'));
  await page.waitForTimeout(120);
  r.color = await page.evaluate(() => ({ generated: fx.glassStats().generated, info: fx.surfaces.colored.inspect().color,
    glaze: getComputedStyle(document.querySelector('#colored .lg-layer')).backgroundColor }));
  assert.equal(r.color.generated, before, 'color change must not build maps');
  assert.equal(r.color.info.name, 'danger');
  assert.ok(Math.abs(r.color.info.rgb[2] - 1) < 0.01 && r.color.info.rgb[0] < 0.05, 'token change re-resolves transmission: ' + JSON.stringify(r.color.info));

  // 2. Elastic nine-slice: resizing builds no maps, and at rest matches a native map.
  const builds = await page.evaluate(() => fx.glassStats().generated);
  for (const width of [320, 360, 420, 300]) {
    await page.evaluate(w => { document.getElementById('elastic').style.width = w + 'px'; }, width);
    await frames(page);
    assert.equal(await page.evaluate(() => fx.surfaces.elastic.inspect().mode), 'optical', 'elastic stays optical during resize');
  }
  r.elasticBuilds = await page.evaluate(b => fx.glassStats().generated - b, builds);
  assert.equal(r.elasticBuilds, 0, 'elastic resize must not build maps');
  await frames(page);
  // Same material, same backdrop phase: compare against an equally sized native map.
  await page.evaluate(() => fx.surfaces.native.update({ material: { tintOpacity: 0, specular: 0, saturation: 1, blur: 0, thickness: 32 } }));
  const [a, b] = [await region(page, { x: 20, y: 110, width: 300, height: 120 }), await region(page, { x: 20, y: 250, width: 300, height: 120 })];
  r.elasticVsNative = compare(a, b, 24);
  r.elasticVsNative.percent = +(100 * r.elasticVsNative.changed / r.elasticVsNative.total).toFixed(3);
  const flat = await region(page, { x: 20, y: 110, width: 300, height: 120 });
  await page.evaluate(() => fx.surfaces.elastic.update({ material: { tintOpacity: 0, specular: 0, saturation: 1, blur: 0, thickness: 32, refraction: 0 } }));
  await frames(page); await frames(page);
  r.elasticRefracts = compare(flat, await region(page, { x: 20, y: 110, width: 300, height: 120 }), 24).changed;
  assert.ok(r.elasticVsNative.percent < 1, 'elastic vs native differ by more than 1%: ' + JSON.stringify(r.elasticVsNative));
  assert.ok(r.elasticRefracts > 300, 'elastic surface must refract');
  // At fractional sizes feTile's rounded subregions once wrapped the rim's column into a band: a seam line about a cap
  // inside the edge. Elastic and native, at the same fractional geometry, must agree column by column inside the rim
  // (at the rim the shifted canonical map is resampled, a difference the 1% comparison above already bounds).
  await page.evaluate(() => {
    for (const id of ['elastic', 'native']) Object.assign(document.getElementById(id).style, { width: '316.8px', left: '20.6px' });
    fx.surfaces.elastic.update({ material: { tintOpacity: 0, specular: 0, saturation: 1, blur: 0, thickness: 32 } });
  });
  await settle(page);
  const [e, n] = [await region(page, { x: 21, y: 110, width: 316, height: 120 }), await region(page, { x: 21, y: 250, width: 316, height: 120 })];
  r.elasticSeams = [];
  for (let x = 8; x < e.width - 8; x++) {
    let differ = 0;
    for (let y = 30; y < 90; y++) {
      const i = 4 * (y * e.width + x);
      if (Math.max(...[0, 1, 2].map(c => Math.abs(e.data[i + c] - n.data[i + c]))) > 24) differ++;
    }
    if (differ > 30) r.elasticSeams.push(x);
  }
  assert.deepEqual(r.elasticSeams, [], 'elastic seams at fractional size (columns)');

  // 3. Fusion: members apart keep separate outlines; close members fuse into one outline.
  const coverageAt = async (x, y) => page.evaluate(async ([x, y]) => {
    const { maps, width, height } = fx.group.surface.inspect();
    const image = new Image(); image.src = maps.mask; await image.decode();
    const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
    const g = c.getContext('2d'); g.drawImage(image, 0, 0);
    return g.getImageData(Math.floor(x * image.width / width), Math.floor(y * image.height / height), 1, 1).data[3];
  }, [x, y]);
  r.apartGap = await coverageAt(180, 60);
  await page.evaluate(() => { document.getElementById('b').style.left = '108px'; fx.group.refreshNow(); });
  await page.waitForTimeout(400);
  r.fusedGap = await coverageAt(104, 60);
  r.fusedMaskBuilds = await page.evaluate(() => fx.glassStats().maskBuilds);
  assert.equal(r.apartGap, 0, 'apart members must not be bridged');
  assert.ok(r.fusedGap > 200, 'close members must fuse: ' + r.fusedGap);
  // CSS fetches a mask-image URL itself; a fresh blob: URL left the moving group masked out for a frame (a blink on
  // every reshape). data: URLs load synchronously.
  assert.ok((await page.evaluate(() => fx.group.surface.inspect().maps.mask)).startsWith('data:'), 'coverage mask must be a data: URL');

  // 4. Dispersion: optional; enabling it changes only composition (no maps).
  const d0 = await region(page, { x: 360, y: 20, width: 200, height: 64 });
  const dBuilds = await page.evaluate(() => fx.glassStats().generated);
  await page.evaluate(() => fx.surfaces.dispersed.update({ material: { tintOpacity: 0, specular: 0, saturation: 1, blur: 0, thickness: 32, dispersion: 1 } }));
  await frames(page); await frames(page);
  r.dispersion = { changed: compare(d0, await region(page, { x: 360, y: 20, width: 200, height: 64 }), 8).changed,
    builds: await page.evaluate(b => fx.glassStats().generated - b, dBuilds) };
  assert.equal(r.dispersion.builds, 0);
  assert.ok(r.dispersion.changed > 50, 'dispersion must alter rim pixels');

  // 5. Scene backend in Blink.
  r.sceneBlink = await sceneRefraction(page);
  assert.ok(r.sceneBlink.changed > 300, 'scene refraction in Blink');

  // 6. Tabs: hover projects an echo but never selects; selection moves the indicator.
  const tab = i => page.locator('#tabs [role=tab]').nth(i);
  const box2 = await tab(2).boundingBox();
  await page.evaluate(() => {
    window.echoShifts = 0;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (entry.sources.some(({ node }) => node?.matches?.('.lg-tabs-echo'))) echoShifts++;
    }).observe({ type: 'layout-shift' });
  });
  await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
  await page.waitForTimeout(600);
  r.hover = await page.evaluate(() => ({ ...fx.tabs.state(), selected0: document.querySelectorAll('#tabs [role=tab]')[0].getAttribute('aria-selected'),
    selected2: document.querySelectorAll('#tabs [role=tab]')[2].getAttribute('aria-selected'),
    indicatorX: parseFloat(document.querySelector('#tabs .lg-tabs-indicator').style.left) }));
  assert.equal(r.hover.selected, 0); assert.equal(r.hover.hovered, 2);
  assert.equal(r.hover.selected0, 'true'); assert.equal(r.hover.selected2, 'false');
  assert.ok(r.hover.echoOpacity > 0.3, 'echo visible on hover');
  assert.equal(await page.evaluate(() => window.echoShifts), 0, 'the hover echo must not count as layout shift');
  await page.mouse.move(5, 790);
  await page.waitForTimeout(700);
  r.leave = await page.evaluate(() => fx.tabs.state());
  assert.ok(r.leave.echoOpacity < 0.02 && r.leave.hovered === -1, 'echo returns and fades');
  await tab(2).hover(); await page.waitForTimeout(200); await tab(2).click(); await page.waitForTimeout(700);
  r.select = await page.evaluate(() => ({ ...fx.tabs.state(), aria: document.querySelectorAll('#tabs [role=tab]')[2].getAttribute('aria-selected') }));
  assert.equal(r.select.selected, 2); assert.equal(r.select.aria, 'true');
  assert.ok(r.select.echoOpacity < 0.02, 'no duplicate indicator after selecting the hovered item');
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(50);
  r.keyboard = await page.evaluate(() => ({ selected: fx.tabs.selected, focused: document.activeElement.textContent }));
  assert.equal(r.keyboard.selected, 3); assert.equal(r.keyboard.focused, 'Fourth');
  await page.mouse.move(5, 790); await page.waitForTimeout(50);
  await page.evaluate(() => { const t = document.querySelectorAll('#tabs [role=tab]')[1]; t.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' })); });
  r.touchHover = await page.evaluate(() => fx.tabs.state().hovered);
  assert.equal(r.touchHover, -1, 'touch never simulates hover');
  await page.locator('#rtl [role=tab]').first().click();
  await page.keyboard.press('ArrowLeft');
  r.rtl = await page.evaluate(() => fx.rtl.selected);
  assert.equal(r.rtl, 1, 'ArrowLeft advances in RTL');

  // 7. Switch and slider keep native semantics.
  // The thumb widens past the nine-slice canonical width and shrinks back: no frame may drop to the fallback.
  await page.evaluate(() => { const layer = document.querySelector('.lg-switch .lg-layer'); window.__thumbModes = new Set();
    const t0 = performance.now(); const frame = () => { window.__thumbModes.add(layer.dataset.lgMode); if (performance.now() - t0 < 700) requestAnimationFrame(frame); };
    requestAnimationFrame(frame); });
  await page.locator('#switch').click();
  await page.waitForTimeout(700);
  r.switchModes = await page.evaluate(() => [...window.__thumbModes]);
  assert.ok(r.switchModes.every((mode) => mode === 'optical' || mode === 'scene'), 'switch thumb stays refractive while toggling: ' + r.switchModes);
  r.switch = await page.evaluate(() => ({ checked: document.getElementById('switch').checked, role: document.getElementById('switch').getAttribute('role'),
    p: getComputedStyle(document.querySelector('.lg-switch')).getPropertyValue('--lg-switch-p').trim() }));
  assert.ok(r.switch.checked && r.switch.role === 'switch' && Number(r.switch.p) > 0.99);
  await page.locator('#slider').focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400);
  r.slider = await page.evaluate(() => ({ value: document.getElementById('slider').value,
    progress: document.querySelector('.lg-slider').style.getPropertyValue('--progress') }));
  assert.equal(r.slider.value, '51'); assert.equal(r.slider.progress, '0.5100');

  // 8. Morph: circle to panel converges to exact geometry; radius streams small canonical maps.
  const mBuilds = await page.evaluate(() => fx.glassStats().generated);
  // The radius animates with the size, so every frame asks for new maps: landed nine-slice maps must still be shown
  // instead of the closed map stretched across the opening panel.
  await page.evaluate(() => { const host = document.getElementById('morph'); window.__morphFrames = [];
    const t0 = performance.now(); const frame = () => { const highlight = host.querySelector('.lg-highlight');
      if (host.offsetWidth > 160) window.__morphFrames.push(getComputedStyle(highlight).borderImageSource !== 'none');
      if (performance.now() - t0 < 1200) requestAnimationFrame(frame); };
    requestAnimationFrame(frame); fx.morph.to({ width: 320, height: 180, radius: 24 }); });
  await page.waitForTimeout(1600);
  r.morphFrames = await page.evaluate(() => window.__morphFrames);
  assert.ok(r.morphFrames.length > 3 && r.morphFrames.slice(2).every(Boolean), 'opening morph shows nine-slice maps: ' + r.morphFrames);
  r.morph = await page.evaluate(b => ({ ...fx.surfaces && fx.morph.surface.inspect().geometry, mode: fx.morph.surface.inspect().mode,
    width: fx.morph.surface.inspect().width, builds: fx.glassStats().generated - b, motion: fx.motionStats() }), mBuilds);
  assert.equal(r.morph.mode, 'optical'); assert.equal(r.morph.width, 320);
  assert.equal(r.morph.motion.running, false, 'shared loop stops when everything settles');

  // 8b. A surface remounted over cached maps (a reopened popup) paints refraction in its first frame, not the fallback.
  r.remount = await page.evaluate(async () => {
    const { mountGlass } = await import('../assets/vanilla/liquid-glass.mjs');
    const options = { geometry: { type: 'rounded', radius: 22 }, material: 'frost', elastic: true };
    const host = () => { const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:40px;top:40px;width:320px;height:110px;border-radius:22px'; document.body.append(el); return el; };
    const first = host(); const surface = mountGlass(first, options);
    for (let i = 0; i < 300 && surface.inspect().mode !== 'optical'; i++) await new Promise(requestAnimationFrame);
    surface.destroy(); first.remove();
    await new Promise(resolve => setTimeout(resolve, 100));
    const again = host(); const remounted = mountGlass(again, options);
    // Sampled after the frame's paint: the state the user saw first.
    const mode = await new Promise(resolve => requestAnimationFrame(() => setTimeout(() => resolve(again.querySelector('.lg-layer').dataset.lgMode), 0)));
    remounted.destroy(); again.remove();
    return mode;
  });
  assert.equal(r.remount, 'optical', 'remount over cached maps paints refraction first');

  // 9. Teardown.
  await page.evaluate(() => fx.destroyAll());
  r.teardown = await page.evaluate(() => fx.glassStats());
  for (const name of ['mounted', 'filters', 'clips', 'activeResources', 'scenes']) assert.equal(r.teardown[name], 0, name);
  assert.deepEqual(errors, []);
  if (outDir) await page.close(); else await page.close();
  return r;
}

async function sceneRefraction(page) {
  const clip = { x: 60, y: 440, width: 240, height: 100 };
  const flat = await region(page, clip);
  await page.evaluate(() => fx.surfaces.scene.update({ material: { tintOpacity: 0, specular: 0, saturation: 1, blur: 0, thickness: 32, refraction: 1 } }));
  await frames(page); await frames(page); await page.waitForTimeout(150);
  const bent = await region(page, clip);
  const result = compare(flat, bent, 24);
  // Scroll must keep the copy aligned: the flat region far from the rim stays equal.
  await page.evaluate(() => window.scrollTo(0, 40));
  await page.waitForTimeout(150);
  const scrolled = await region(page, { ...clip, y: clip.y - 40 });
  const centre = c => ({ width: 120, height: 30, data: (() => { const out = new Uint8Array(120 * 30 * 4);
    for (let y = 0; y < 30; y++) for (let x = 0; x < 120; x++) for (let k = 0; k < 4; k++) out[(y * 120 + x) * 4 + k] = c.data[((y + 35) * c.width + x + 60) * 4 + k]; return out; })() });
  const drift = compare(centre(bent), centre(scrolled), 24).changed;
  await page.evaluate(() => window.scrollTo(0, 0));
  return { changed: result.changed, mode: await page.evaluate(() => fx.surfaces.scene.inspect().mode), scrollDrift: drift };
}

async function sceneAndFallback(browser, label) {
  const page = await browser.newPage({ viewport: { width: 900, height: 820 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  // Test whether an opt-in paints displaced pixels before exercising the unverified fallback.
  await page.goto(origin + '/scripts/fixture.html');
  await until(page, 'window.fixture && fixture.buttonGlass.inspect().maps?.displacement');
  const clip = { x: 24, y: 24, width: 240, height: 100 };
  await frames(page);
  const flat = await region(page, clip);
  await page.evaluate(() => fixture.gain(1));
  await until(page, 'fixture.buttonGlass.inspect().material.refraction === 1');
  await frames(page);
  const backdropPixels = compare(flat, await region(page, clip), 24).changed;
  assert.ok(backdropPixels === 0 || backdropPixels > 120, label + ' ambiguous backdrop probe: ' + backdropPixels);
  await page.evaluate(() => fixture.buttonGlass.update({ backdropVerified: false }));
  await until(page, "fixture.buttonGlass.inspect().mode === 'blur'");
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('#target:focus-visible').count(), 1);
  const fallback = await page.evaluate(() => fixture.buttonGlass.inspect().mode);

  await page.goto(origin + '/scripts/features.html?optical=0');
  await until(page, "fx.surfaces.scene.inspect().mode === 'scene'");
  const r = await sceneRefraction(page);
  r.backdropPixels = backdropPixels;
  r.fallback = fallback;
  r.colored = await page.evaluate(() => fx.surfaces.colored.inspect().mode);
  assert.equal(r.colored, 'blur', label + ' DOM fallback with a parallel SVG scene');
  assert.ok(r.changed > 300, label + ' scene refraction: ' + JSON.stringify(r));
  assert.ok(r.scrollDrift < 40, label + ' scene stays aligned on scroll');
  assert.deepEqual(errors, []);
  r.errors = errors;
  if (outDir) await writeFile(join(outDir, label + '-features.png'), await page.screenshot());
  await page.close();
  return r;
}

try {
  for (const label of ['chromium', 'firefox', 'webkit']) {
    const options = label === 'chromium' && chromePath ? { executablePath: chromePath } : {};
    const browser = await playwright[label].launch(options);
    try {
      report[label] = browser.version();
      report.results[label] = label === 'chromium' ? await chromium(browser) : await sceneAndFallback(browser, label);
      if (outDir && label === 'chromium') {
        const page = await browser.newPage({ viewport: { width: 900, height: 820 } });
        await page.goto(origin + '/scripts/features.html');
        await until(page, 'window.fx?.ready()');
        await writeFile(join(outDir, 'chromium-features.png'), await page.screenshot());
      }
      console.error(label + ' ' + report[label] + ': passed');
    } finally { await browser.close(); }
  }
  console.log(JSON.stringify(report, null, 1));
} finally {
  server.close();
}
