// Engine regressions on the served website. Each check opens its own page.
import assert from "node:assert/strict";

async function visit(browser, root, path, { context = {}, init, arg } = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...context });
  page.setDefaultTimeout(8000);
  if (init) await page.addInitScript(init, arg);
  const response = await page.goto(new URL(path, root).href);
  assert.equal(response?.status(), 200, path);
  return page;
}
const settled = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

/** A released drag glides on instead of stopping where the pointer left it. */
export async function checkFling(browser, root) {
  const page = await visit(browser, root, "components/");
  const handle = page.getByRole("button", { name: /^Drag me/ });
  await handle.locator(":scope > .lg-layer").waitFor();
  await handle.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const box = await handle.boundingBox();
  assert.ok(box);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await handle.evaluate((node) => {
    window.travelled = () => parseFloat(node.style.translate) - window.released;
    window.addEventListener("pointerup", () => { window.released = parseFloat(node.style.translate); }, { once: true, capture: true });
  });
  // Nothing between the last move and the release: a pointer held still for 60ms loses its velocity by design.
  await page.mouse.move(x + 40, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction(() => window.travelled() > 10).catch(async () =>
    assert.fail(`a released drag loses its velocity (travelled ${await page.evaluate(() => window.travelled())}px)`));
  await page.close();
}

/** A worker that fails after taking a job must not leave its surface on the fallback: the main thread builds the maps. */
export async function checkWorkerFailure(browser, root) {
  for (const failure of ["unavailable", "error"]) {
    const page = await visit(browser, root, "components/", { arg: failure, init: (kind) => {
      window.Worker = class {
        postMessage() {
          setTimeout(() => kind === "error" ? this.onerror(new Event("error", { cancelable: true })) : this.onmessage({ data: { unavailable: true } }));
        }
        terminate() {}
      };
    } });
    await page.locator("[data-case] .lg-layer").first().waitFor({ state: "attached" });
    // Surfaces over a plate have optics in every engine; which of them had the failing job varies.
    const waiting = () => [...document.querySelectorAll('[data-case] .lg-layer:not([data-lg-mode="optical"], [data-lg-mode="scene"], [data-lg-mode="webgl"])')]
      .filter((layer) => {
        const { top, bottom, width } = layer.getBoundingClientRect();
        return width && bottom > -150 && top < innerHeight + 150; // The engine renders 192px around the viewport.
      }).map((layer) => layer.parentElement.closest("[aria-label]")?.getAttribute("aria-label") ?? layer.parentElement.className);
    await page.waitForFunction(`(${waiting})().length === 0`).catch(async () =>
      assert.fail(`worker ${failure}: surfaces stay on the fallback: ${JSON.stringify(await page.evaluate(waiting))}`));
    await page.close();
  }
}

/** A surface that leaves the GPU shows the fallback until its SVG maps land. Returns false without WebGL2. */
export async function checkGpuExit(browser, root) {
  const page = await visit(browser, root, "components/", { init: () => {
    window.glContexts = [];
    for (const type of [window.HTMLCanvasElement, window.OffscreenCanvas]) {
      if (!type) continue;
      const getContext = type.prototype.getContext;
      type.prototype.getContext = function (kind, ...rest) {
        const context = getContext.call(this, kind, ...rest);
        if (kind === "webgl2" && context) window.glContexts.push(context);
        return context;
      };
    }
  } });
  if (!await page.evaluate(() => document.createElement("canvas").getContext("webgl2"))) { await page.close(); return false; }
  const nav = page.getByRole("navigation", { name: "Demo navbar" });
  await nav.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const layer = nav.locator("[data-lg-active-indicator] > .lg-layer");
  await layer.and(page.locator('[data-lg-mode="webgl"]')).waitFor();
  await layer.evaluate((node) => {
    window.bareFrames = 0;
    const inspect = () => { if (node.dataset.lgMode === "webgl" && !node.querySelector(".lg-gpu")) window.bareFrames++; };
    new MutationObserver(inspect).observe(node, { childList: true, attributes: true });
    for (const context of window.glContexts) context.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await layer.and(page.locator('[data-lg-mode="scene"]')).waitFor();
  assert.equal(await page.evaluate(() => window.bareFrames), 0, "a surface that left the GPU has neither its canvas nor the fallback");
  await page.close();
  return true;
}

/**
 * At fractional scales a lens at rest lands on the pixels of the layout, wherever its control sits:
 * browsers round a transformed element apart from its track.
 */
export async function checkLensPixels(browser, root, deviceScaleFactor) {
  const page = await visit(browser, root, "components/", { context: { deviceScaleFactor, reducedMotion: "reduce" } });
  await page.locator('[data-slot="switch-thumb"] > .lg-layer').first().waitFor();
  await page.locator('[data-slot="slider-thumb"] > .lg-layer').first().waitFor();
  await page.addStyleTag({ content: `html, body { background: #fff !important; }
    body * { visibility: hidden !important; }
    [data-lens], [data-lens] * { box-shadow: none !important; outline: none !important; }
    [data-lens] > .lg-layer { visibility: visible !important; background: #000 !important; backdrop-filter: none !important;
      clip-path: none !important; mask: none !important; border-radius: 0 !important; }
    [data-lens] > .lg-layer > *, [data-lens] > .lg-layer::before, [data-lens] > .lg-layer::after { display: none !important; }
    [data-lens][data-layout]:not([data-slot="slider-thumb"]) { translate: none !important; }
    [data-lens][data-layout] > .lg-layer { scale: none !important; }` });
  // CSS selectors: the hidden page has no roles.
  const lenses = {
    tabs: page.locator('nav[aria-label="Demo navbar"] [data-lg-active-indicator]'),
    switch: page.locator('[data-slot="switch-thumb"]').first(),
    slider: page.locator('[data-slot="slider-thumb"]').first(),
  };
  const off = [];
  for (const [name, lens] of Object.entries(lenses)) {
    await lens.evaluate((node) => {
      node.dataset.lens = "";
      node.parentElement.scrollIntoView({ block: "center", behavior: "instant" });
    });
    for (const part of [0, 0.2, 0.3, 0.5, 0.7, 0.9]) {
      await page.locator("main").evaluate((main, offset) => {
        Object.assign(main.style, { position: "relative", left: `${offset}px`, top: `${offset}px` });
      }, part);
      await settled(page);
      const box = await lens.evaluate((node) => {
        const { x, y, width, height } = node.parentElement.getBoundingClientRect();
        return { x: Math.floor(x) - 8, y: Math.floor(y) - 8, width: Math.ceil(width) + 16, height: Math.ceil(height) + 16 };
      });
      const shown = await page.screenshot({ clip: box });
      // The same place given by the layout alone.
      await lens.evaluate((node, kind) => {
        node.dataset.layout = "";
        if (kind === "tabs") {
          const item = node.parentElement.querySelector('[aria-current="page"]');
          Object.assign(node.style, { left: `${item.offsetLeft}px`, top: `${item.offsetTop}px` });
        } else if (kind === "switch") node.style.insetInlineStart = node.hasAttribute("data-checked")
          ? `${node.parentElement.clientWidth - 1 - node.offsetWidth}px` : "1px";
      }, name);
      await settled(page);
      const layout = await page.screenshot({ clip: box });
      if (!shown.equals(layout)) off.push(`${name}+${part}`);
      await lens.evaluate((node, kind) => {
        delete node.dataset.layout;
        if (kind === "tabs" && node.style.translate) { node.style.left = ""; node.style.top = ""; }
        if (kind === "switch" && node.style.translate && node.style.translate !== "none") node.style.insetInlineStart = "";
      }, name);
    }
    await lens.evaluate((node) => { delete node.dataset.lens; });
  }
  assert.deepEqual(off, [], `lenses off the layout's pixels at ${deviceScaleFactor}x`);
  await page.close();
}
