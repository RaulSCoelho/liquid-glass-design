// Standalone browser regression checks for selection, asynchronous disposal and fusion bounds.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { compare, decodePng } from './compare-pixels.mjs';

const pw = process.env.LG_PLAYWRIGHT ? createRequire(import.meta.url)(process.env.LG_PLAYWRIGHT) : await import('playwright');
const server = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const origin = await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.once('exit', code => reject(new Error(`Static server exited: ${code}`)));
  server.stdout.once('data', data => resolve(new URL(String(data).trim()).origin));
});

const fixture = '<meta charset="utf-8"><link rel="stylesheet" href="/assets/vanilla/liquid-glass.css">' +
  '<link rel="stylesheet" href="/assets/vanilla/components.css">' +
  '<div id="tabs" role="tablist" dir="rtl" style="display:flex;width:max-content;height:48px">' +
  '<button role="tab" aria-selected="true" style="width:80px">One</button>' +
  '<button role="tab" aria-selected="false" style="width:100px">Two</button>' +
  '<button role="tab" aria-selected="false" style="width:120px">Three</button></div>';

async function check(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(origin + '/hardening', route => route.fulfill({ contentType: 'text/html', body: fixture }));
  await page.goto(origin + '/hardening');
  const response = await page.request.get(origin + '/assets/vanilla/components.mjs');
  assert.equal(response.status(), 200, 'server resolves standalone engine modules');
  await page.evaluate(async () => {
    const { glassTabs } = await import('/assets/vanilla/components.mjs');
    const tabs = document.querySelector('#tabs');
    window.selection = [];
    window.control = glassTabs(tabs, { onChange: index => window.selection.push(index) });
  });
  const active = () => page.locator('[aria-selected=true]').textContent();
  async function drag(from, to) {
    const start = await page.getByRole('tab', { name: from }).boundingBox();
    const end = await page.getByRole('tab', { name: to }).boundingBox();
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 10 });
    await page.mouse.up();
    assert.equal(await active(), to);
    await page.waitForFunction(() => {
      const lens = document.querySelector('.lg-tabs-indicator').getBoundingClientRect();
      const item = document.querySelector('[aria-selected=true]').getBoundingClientRect();
      return Math.abs(lens.left - item.left) <= 1 && Math.abs(lens.width - item.width) <= 1;
    });
  }
  await drag('One', 'Three');
  await drag('Three', 'Two');
  assert.deepEqual(await page.evaluate(() => window.selection), [2, 1]);
  const move = await page.getByRole('tab', { name: 'Two' }).boundingBox();
  const last = await page.getByRole('tab', { name: 'One' }).boundingBox();
  await page.mouse.move(move.x + move.width / 2, move.y + move.height / 2);
  await page.mouse.down();
  await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2, { steps: 8 });
  await page.getByRole('tab', { name: 'Two' }).evaluate(item => {
    let id = 1;
    for (; id < 20 && !item.hasPointerCapture(id); id++);
    if (id === 20) throw Error('gesture has no pointer capture');
    item.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: id }));
  });
  await page.mouse.up();
  assert.equal(await active(), 'Two');
  assert.deepEqual(await page.evaluate(() => window.selection), [2, 1]);
  await page.getByRole('tab', { name: 'One' }).click();
  assert.equal(await active(), 'One');

  const resources = await page.evaluate(async () => {
    const { glassStats, mountGlass } = await import('/assets/vanilla/liquid-glass.mjs');
    const { glassGroup, glassTabs } = await import('/assets/vanilla/components.mjs');
    const { motionStats } = await import('/assets/vanilla/motion.mjs');
    const list = document.querySelector('#tabs');
    const selected = list.querySelector('[aria-selected=true]');
    list.append(selected);
    await new Promise(requestAnimationFrame);
    const kept = list.querySelector('[aria-selected=true]') === selected;
    window.control.destroy();
    const tabs = [...list.querySelectorAll('button')];
    for (const tab of tabs) tab.disabled = true;
    const reenabled = glassTabs(list);
    tabs[0].disabled = false;
    await new Promise(requestAnimationFrame);
    if (reenabled.selected !== 0 || tabs[0].tabIndex !== 0 || tabs[0].ariaSelected !== 'true') {
      throw Error('A newly enabled tab remains outside the roving focus order');
    }
    reenabled.destroy();

    const box = document.createElement('div');
    box.style.cssText = 'width:100px;height:70px';
    for (const x of [-22, 94]) {
      const part = document.createElement('span');
      part.style.cssText = `display:block;position:absolute;left:${x}px;top:12px;width:40px;height:40px;border-radius:50%`;
      box.append(part);
    }
    document.body.append(box);
    const group = glassGroup(box, { members: 'span:not([aria-hidden])', smoothness: 16 });
    const lens = box.firstElementChild.getBoundingClientRect();
    const [a, b] = [...box.children].slice(1).map(el => el.getBoundingClientRect());
    const encases = lens.left < a.left && lens.right > b.right;
    group.destroy();
    box.remove();

    const host = document.createElement('div');
    host.style.cssText = 'width:100px;height:50px';
    document.body.append(host);
    let notifications = 0;
    const surface = mountGlass(host, { dynamic: true, onRender: () => notifications++ });
    surface.update({ geometry: 'circle' });
    surface.destroy();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return { kept, encases, notifications, mounted: glassStats().mounted, tasks: motionStats().tasks };
  });
  assert.deepEqual(resources, { kept: true, encases: true, notifications: 0, mounted: 0, tasks: 0 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(async () => {
    const { glassButton } = await import('/assets/vanilla/components.mjs');
    const action = document.createElement('button'), after = document.createElement('button');
    action.id = 'focus-action'; action.textContent = 'Press target'; after.textContent = 'Next focus';
    action.style.cssText = 'width:140px;height:60px';
    document.body.append(action, after);
    window.actionEffect = glassButton(action);
  });
  await page.focus('#focus-action');
  await page.keyboard.down('Space');
  await page.waitForFunction(() => parseFloat(document.querySelector('#focus-action > .lg-layer').style.scale) > 1.01);
  await page.keyboard.press('Tab');
  await page.keyboard.up('Space');
  await page.waitForFunction(() => !document.querySelector('#focus-action > .lg-layer').style.scale);
  await page.evaluate(() => window.actionEffect.destroy());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(async () => (await import('/assets/vanilla/motion.mjs')).reducedMotion());

  const freeDragStart = await page.evaluate(async () => {
    const { glassDraggable } = await import('/assets/vanilla/components.mjs');
    const bounds = document.createElement('div'), handle = document.createElement('button');
    bounds.style.cssText = 'position:relative;width:300px;height:140px';
    handle.id = 'free-drag';
    handle.style.cssText = 'position:absolute;left:30px;top:20px;width:60px;height:40px;touch-action:none';
    handle.textContent = 'Drag';
    bounds.append(handle); document.body.append(bounds);
    window.freeDrag = glassDraggable(handle, { bounds });
    const box = handle.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await page.mouse.move(freeDragStart.x, freeDragStart.y);
  await page.mouse.down();
  await page.mouse.move(freeDragStart.x + 120, freeDragStart.y + 40, { steps: 6 });
  assert.ok(await page.evaluate(() => window.freeDrag.position().x > 40), 'free drag moves the surface');
  await page.locator('#free-drag').evaluate(handle => {
    const id = Array.from({ length: 20 }, (_, id) => id).find(candidate => handle.hasPointerCapture(candidate));
    if (id === undefined) throw Error('free drag has no pointer capture');
    handle.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: id }));
  });
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => window.freeDrag.position()), { x: 0, y: 0 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(async () => !(await import('/assets/vanilla/motion.mjs')).reducedMotion());
  await page.mouse.move(freeDragStart.x, freeDragStart.y);
  await page.mouse.down();
  await page.mouse.move(freeDragStart.x + 60, freeDragStart.y, { steps: 6 });
  await page.evaluate(() => {
    window.fling = new Promise(resolve => window.addEventListener('pointerup', () => {
      const released = window.freeDrag.position().x, start = performance.now();
      let furthest = released;
      requestAnimationFrame(function sample() {
        furthest = Math.max(furthest, window.freeDrag.position().x);
        if (performance.now() - start < 600) requestAnimationFrame(sample); else resolve(furthest - released);
      });
    }, { once: true }));
  });
  await page.mouse.up();
  assert.ok(await page.evaluate(() => window.fling) > 10, 'a released drag keeps its velocity');
  await page.evaluate(() => window.freeDrag.destroy());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(async () => (await import('/assets/vanilla/motion.mjs')).reducedMotion());

  const extended = await page.evaluate(async () => {
    const { mountGlass, gpuStats } = await import('/assets/vanilla/liquid-glass.mjs');
    const { glassSlider } = await import('/assets/vanilla/components.mjs');
    const frames = async (count = 1) => { for (let i = 0; i < count; i++) await new Promise(requestAnimationFrame); };
    async function until(condition) {
      for (let i = 0; i < 180; i++) {
        if (condition()) return;
        await frames();
      }
      throw Error('Timed out waiting for rendered state');
    }
    const wrapper = document.createElement('div');
    wrapper.dir = 'rtl';
    const input = document.createElement('input');
    input.type = 'range';
    input.value = '0';
    wrapper.append(input);
    document.body.append(wrapper);
    const slider = glassSlider(input);
    const thumb = wrapper.querySelector('.lg-slider-thumb');
    // The thumb stays inside the wrapper: at either end its edge sits on the wrapper's edge.
    const margin = edge => Math.abs(thumb.getBoundingClientRect()[edge] - wrapper.getBoundingClientRect()[edge]);
    const rtl = margin('right') <= 1;
    input.value = '100';
    input.dispatchEvent(new Event('input'));
    await frames(2);
    if (!rtl || margin('left') > 1) throw Error('RTL slider thumb does not follow the native range');

    const fixture = document.createElement('div');
    fixture.style.cssText = 'position:relative;width:200px;height:120px;--plate:red';
    const css = document.createElement('div');
    css.style.cssText = 'position:absolute;inset:0;background:var(--plate)';
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:20px;top:20px;width:100px;height:64px';
    fixture.append(css, host);
    document.body.append(fixture);
    const surface = mountGlass(host, { scene: css, backend: 'webgl' });
    const paint = () => host.querySelector('.lg-scene')?.style.backgroundImage ?? '';
    await until(() => surface.inspect().mode === 'scene' && paint().includes('255, 0, 0'));
    fixture.style.setProperty('--plate', 'blue');
    await until(() => paint().includes('0, 0, 255'));

    const layer = host.querySelector('.lg-layer');
    const layerRect = layer.getBoundingClientRect.bind(layer);
    let measuredX;
    layer.getBoundingClientRect = () => {
      const rect = layerRect();
      measuredX = rect.x;
      return rect;
    };
    const position = () => {
      const image = host.querySelector('.lg-scene');
      const offset = image.style.backgroundPositionX.match(/[+-]?\s*[\d.]+px/)?.[0];
      return [measuredX, parseFloat(offset?.replace(/\s/g, ''))];
    };
    host.style.transition = 'transform 600ms linear, opacity 80ms linear';
    await frames(2);
    host.style.transform = 'translateX(90px)';
    host.style.opacity = '0.9';
    await new Promise(resolve => setTimeout(resolve, 180));
    const early = position();
    await new Promise(resolve => setTimeout(resolve, 200));
    const later = position();
    if (!(later[0] - early[0] > 10 && Math.abs((later[0] - early[0]) + (later[1] - early[1])) <= 2)) {
      throw Error('The SVG scene stopped aligning during the mixed-duration transition: ' + JSON.stringify([early, later]));
    }
    layer.getBoundingClientRect = layerRect;
    host.style.transition = 'none';
    host.style.transform = '';
    host.style.opacity = '';
    const staticBox = fixture.cloneNode(true);
    document.body.append(staticBox);
    const [staticSource, staticHost] = staticBox.children;
    const staticSurface = mountGlass(staticHost, { scene: staticSource, backend: 'svg' });
    await until(() => staticSurface.inspect().mode === 'scene');
    const rect = staticSource.getBoundingClientRect.bind(staticSource);
    let reads = 0;
    staticSource.getBoundingClientRect = () => { reads++; return rect(); };
    const style = document.createElement('style');
    style.textContent = '@keyframes scene-teardown-test { to { transform: translateX(20px) } }';
    document.head.append(style);
    fixture.style.animation = 'scene-teardown-test 1s linear infinite';
    await until(() => reads >= 3);
    surface.update({ scene: null, backend: 'auto' });
    await frames(5);
    reads = 0;
    await frames(8);
    if (reads !== 0) throw Error('Detached scene keeps measuring an unrelated static scene');
    staticSurface.destroy();
    staticBox.remove();
    style.remove();
    fixture.style.animation = '';
    const gl = document.createElement('canvas').getContext('webgl2');
    let gpu = 'unavailable';
    if (gl) {
      const source = document.createElement('canvas');
      source.width = 200; source.height = 120;
      source.style.cssText = 'position:absolute;inset:0';
      const ctx = source.getContext('2d');
      ctx.fillStyle = 'green'; ctx.fillRect(0, 0, 200, 120);
      css.replaceWith(source);
      surface.update({ scene: source, backend: 'webgl', live: true });
      await until(() => surface.inspect().mode === 'webgl');
      surface.update({ live: false });
      await frames(8);
      const draws = gpuStats().draws;
      await frames(8);
      if (gpuStats().draws !== draws) throw Error('Frozen GPU source continues to draw');
      const image = document.createElement('img');
      image.style.cssText = source.style.cssText;
      source.replaceWith(image);
      const paintImage = color => {
        image.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="${color}"/></svg>`);
        return image.decode();
      };
      const colorAtCenter = () => {
        const canvas = host.querySelector('.lg-gpu');
        return canvas ? [...canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data] : [];
      };
      await paintImage('red');
      surface.update({ scene: image });
      await until(() => surface.inspect().mode === 'webgl' && colorAtCenter()[0] > 200);
      await paintImage('blue');
      await until(() => colorAtCenter()[2] > 200 && colorAtCenter()[0] < 100);
      image.style.cssText += ';width:120px;height:120px;object-fit:cover;object-position:left center';
      image.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><path fill="red" d="M0 0h100v80H0z"/><path fill="blue" d="M100 0h100v80H100z"/></svg>');
      await image.decode();
      await until(() => colorAtCenter()[0] > 200 && colorAtCenter()[2] < 100);
      image.style.objectPosition = 'right center';
      await until(() => colorAtCenter()[2] > 200 && colorAtCenter()[0] < 100);
      surface.update({ backend: 'svg', material: { thickness: 30 } });
      await until(() => !host.querySelector('.lg-gpu'));
      if (surface.inspect().mode === 'webgl') throw Error('A surface that left the GPU has neither its canvas nor the fallback');
      await until(() => surface.inspect().mode === 'scene');
      gpu = 'live-stop, same-image refresh, object-position and exit to SVG passed';
    }
    surface.destroy();
    slider.destroy();
    fixture.remove();
    wrapper.remove();
    return { rtl, cssSceneAfterInheritedStyle: true, gpu };
  });
  assert.deepEqual(errors, []);
  await page.close();
  await workerFailure(browser);
  for (const scale of [1.25, 1.5]) await lensPixels(browser, scale);
  return { ...resources, ...extended };
}

// A worker that fails after taking a job must not leave its surface on the fallback: the main thread builds the maps.
async function workerFailure(browser) {
  for (const failure of ['unavailable', 'error']) {
    const page = await browser.newPage();
    await page.addInitScript(failure => {
      window.Worker = class {
        postMessage() {
          setTimeout(() => failure === 'error' ? this.onerror(new Event('error', { cancelable: true })) : this.onmessage({ data: { unavailable: true } }));
        }
        terminate() {}
      };
    }, failure);
    await page.route(origin + '/worker', route => route.fulfill({ contentType: 'text/html', body: fixture +
      '<div id="scene" style="background:red;width:200px;height:120px"></div><div id="host" style="width:100px;height:64px"></div>' }));
    await page.goto(origin + '/worker');
    await page.evaluate(async () => {
      const { mountGlass } = await import('/assets/vanilla/liquid-glass.mjs');
      window.surface = mountGlass(document.querySelector('#host'), { scene: document.querySelector('#scene'), backend: 'svg' });
    });
    await page.waitForFunction(() => window.surface.inspect().mode === 'scene', null, { timeout: 5000 })
      .catch(async () => assert.fail(`worker ${failure}: ` + JSON.stringify(await page.evaluate(() => window.surface.inspect().issue))));
    await page.close();
  }
}

// At fractional scales a lens at rest must land on the layout's pixels, wherever its control sits: the tabs indicator
// on its item, and the slider thumb where it paints without any transform.
async function lensPixels(browser, deviceScaleFactor) {
  const page = await browser.newPage({ viewport: { width: 400, height: 420 }, deviceScaleFactor, reducedMotion: 'reduce' });
  await page.route(origin + '/pixels', route => route.fulfill({ contentType: 'text/html', body: '<meta charset="utf-8">' +
    '<link rel="stylesheet" href="/assets/vanilla/liquid-glass.css"><link rel="stylesheet" href="/assets/vanilla/components.css">' +
    '<style>body{margin:0;background:#fff}.lg-host{box-shadow:none!important;border-radius:0!important}.lg-highlight{display:none}' +
    '.lg-layer{background:#000!important;box-shadow:none!important;border-radius:0!important;clip-path:none!important}' +
    '.lg-tabs{position:absolute;padding:3px}.lg-tabs button{all:unset;width:61px;height:27px}' +
    '.items .lg-tabs-indicator{visibility:hidden}' +
    '.untransformed .lg-slider-thumb{scale:none!important}.items [aria-selected=true]{background:#000}</style>' + [0, .2, .3, .5, .7, .9].map((part, i) =>
      `<div role="tablist" style="left:${10 + part}px;top:${10 + 60 * i + part}px">` +
      '<button role="tab"></button><button role="tab" aria-selected="true"></button><button role="tab"></button></div>' +
      `<span style="position:absolute;left:${220 + part}px;top:${10 + 60 * i + part}px"><input type="range" value="${20 * i}"></span>`).join('') }));
  await page.goto(origin + '/pixels');
  await page.evaluate(async () => {
    const { glassSlider, glassTabs } = await import('/assets/vanilla/components.mjs');
    for (const list of document.querySelectorAll('[role=tablist]')) glassTabs(list, { echo: false });
    for (const input of document.querySelectorAll('input')) glassSlider(input);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  // One state at a time: hiding the indicators recomposites the page, which repaints the slider tracks in Chromium.
  for (const [state, x] of [['untransformed', 210], ['items', 0]]) {
    const clip = { x, y: 0, width: x ? 190 : 210, height: 420 };
    const lenses = decodePng(await page.screenshot({ clip }));
    await page.evaluate(state => document.body.classList.add(state), state);
    const layout = decodePng(await page.screenshot({ clip }));
    assert.ok(layout.data.some((value, i) => i % 4 === 0 && value === 0), state + ' is painted');
    assert.equal(compare(lenses, layout).changed, 0, `lenses are off the layout's pixels at ${deviceScaleFactor}x: ${state}`);
  }
  await page.close();
}

try {
  for (const name of ['chromium', 'firefox', 'webkit']) {
    const browser = await pw[name].launch();
    try { console.log(JSON.stringify({ name, version: browser.version(), result: await check(browser) })); }
    finally { await browser.close(); }
  }
} finally { server.kill(); }
