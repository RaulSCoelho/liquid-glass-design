// Run against a served export. Install Playwright outside the package and set LG_PLAYWRIGHT.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { checkLensResize, checkSliderTouch } from "./website-gestures.mjs";
import { checkFling, checkGpuExit, checkLensPixels, checkWorkerFailure } from "./website-regressions.mjs";

const [url, variant = "standalone", captures] = process.argv.slice(2);
if (!url || !["standalone", "assembled"].includes(variant)) {
  throw new Error("Usage: node scripts/website-check.mjs <base-url> [standalone|assembled] [captures]");
}
const root = new URL(url.endsWith("/") ? url : url + "/");
const pw = process.env.LG_PLAYWRIGHT ? createRequire(import.meta.url)(process.env.LG_PLAYWRIGHT) : await import("playwright");
const docs = ["api", "architecture", "backends", "colours", "integration", "licenses",
  "motion-and-components", "optics-and-geometry", "playground", "validation"];
const routes = ["", "components/", "playground/", "performance/", "docs/", ...docs.map((page) => `docs/${page}/`)];
const standaloneTarget = "https://github.com/RaulSCoelho/liquid-glass-design/blob/main/skills/liquid-glass-design/references/playground.md";
const assembledTarget = new URL("skill/playground/index.html", root);

async function open(page, path) {
  const response = await page.goto(new URL(path, root).href);
  assert.equal(response?.status(), 200, path);
  await page.locator("main").waitFor();
  if (page.viewportSize().width <= 844) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 1, `Horizontal viewport overflow on ${path}: ${overflow}px`);
  }
}

async function checkLink(page) {
  const actual = await page.getByRole("link", { name: /full playground/i }).getAttribute("href");
  assert.equal(actual, variant === "assembled" ? assembledTarget.pathname : standaloneTarget);
  if (variant === "assembled") {
    const response = await page.goto(assembledTarget.href);
    assert.equal(response?.status(), 200);
    const photo = page.waitForResponse(new URL("../scripts/photo.jpg", assembledTarget).href);
    await page.selectOption("[name=bg]", "photo");
    assert.equal((await photo).status(), 200);
    assert.ok(await page.locator("img.source").evaluate(async (image) => {
      await image.decode();
      return image.naturalWidth;
    }));
    await page.waitForFunction(() => document.querySelector(".g > .lg-layer")?.dataset.lgMode);
  }
}

async function checkNavigation(page) {
  await open(page, "components/#surfaces");
  const families = page.getByRole("navigation", { name: "Families" });
  await families.getByRole("link", { name: "Surfaces" }).and(families.locator('[aria-current="location"]')).waitFor();
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await families.getByRole("link", { name: "Motion and shape" }).and(families.locator('[aria-current="location"]')).waitFor();
  const nav = page.getByRole("navigation", { name: "Demo navbar" });
  await nav.scrollIntoViewIfNeeded();
  await nav.locator("[data-lg-active-indicator]").waitFor();
  async function drag(from, to, cancel = false) {
    const start = await nav.getByRole("link", { name: from }).boundingBox();
    const end = await nav.getByRole("link", { name: to }).boundingBox();
    assert.ok(start && end);
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    // Firefox numbers the mouse pointer anew on each page of a browser.
    await nav.evaluate((node) => node.addEventListener("pointerdown", (event) => { node.dataset.pointer = event.pointerId; }, { once: true }));
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 8 });
    if (cancel) {
      await nav.getByRole("link", { name: from }).evaluate((item) => {
        const pointerId = Number(item.closest("nav").dataset.pointer);
        item.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId }));
      });
    }
    await page.mouse.up();
    const expected = cancel ? from : to;
    const link = nav.getByRole("link", { name: expected }).and(nav.locator('[aria-current="page"]'));
    await link.waitFor();
    if (!cancel) {
      await page.waitForFunction((name) => {
        const nav = document.querySelector('nav[aria-label="Demo navbar"]');
        const item = nav?.querySelector('a[aria-current="page"]');
        const lens = nav?.querySelector("[data-lg-active-indicator]");
        if (!item || !lens || item.textContent !== name) return false;
        const a = item.getBoundingClientRect(), b = lens.getBoundingClientRect();
        return Math.abs(a.left - b.left) <= 1 && Math.abs(a.width - b.width) <= 1;
      }, expected);
    }
  }
  await drag("Library", "Search");
  await drag("Search", "Radio");
  // Release after a programmatic pointercancel still synthesizes a click on some engines.
  // The origin remains selected in either case.
  await drag("Radio", "Library", true);
  await nav.getByRole("link", { name: "Search" }).click();
  await nav.getByRole("link", { name: "Search" }).and(nav.locator('[aria-current="page"]')).waitFor();
  await page.evaluate(() => { document.documentElement.dir = "rtl"; });
  await drag("Search", "Library");
  await page.evaluate(() => { document.documentElement.removeAttribute("dir"); });
}

async function checkPress(page) {
  const button = page.locator("#actions").getByRole("button", { name: "Continue" });
  await button.scrollIntoViewIfNeeded();
  const decoration = button.locator("span:has(> .lg-layer)");
  await decoration.waitFor();
  const box = await button.boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  try {
    await page.waitForFunction(() => {
      const button = [...document.querySelectorAll("#actions button")].find((node) => node.textContent.trim() === "Continue");
      const ornament = button?.querySelector("span:has(> .lg-layer)");
      return ornament && new DOMMatrix(getComputedStyle(ornament).transform).a > 1.02;
    });
    const active = await button.boundingBox();
    assert.ok(Math.abs(box.width - active.width) <= 1 && Math.abs(box.height - active.height) <= 1, "press keeps the button hitbox stationary");
  } finally { await page.mouse.up(); }
  const morph = page.locator('summary[aria-label="Morphing panel"]');
  await morph.click();
  await page.getByText("Expanded panel. Click to close.").waitFor();
  await page.waitForFunction(() =>
    Math.abs(document.querySelector('details[open] > summary[aria-label="Morphing panel"]')?.getBoundingClientRect().width - 240) <= 1);
}

async function checkColdMorph(browser) {
  const page = await browser.newPage();
  const scripts = "**/_next/static/chunks/*.js";
  const gate = Promise.withResolvers();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await page.route(scripts, async (route) => { await gate.promise; await route.continue(); });
    const summary = page.locator('summary[aria-label="Morphing panel"]');
    const body = page.getByText("Expanded panel. Click to close.");
    try {
      const response = await page.goto(new URL("components/#motion-and-shape", root).href, { waitUntil: "commit" });
      assert.equal(response?.status(), 200);
      assert.equal(await body.isVisible(), false);
      await summary.press("Enter");
      await body.waitFor();
      await page.waitForFunction(() =>
        Math.abs(document.querySelector('details[open] > summary[aria-label="Morphing panel"]')?.getBoundingClientRect().width - 240) <= 1);
    } finally {
      gate.resolve();
      await page.waitForLoadState();
    }
    await summary.locator(".lg-layer").waitFor();
    assert.ok(await body.isVisible(), "Hydration preserves the native disclosure");
    await summary.press("Space");
    await body.waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
  } finally {
    gate.resolve();
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.close();
  }
}

async function checkLiveBackdrop(page, name) {
  await open(page, "");
  const host = page.locator('[aria-label^="Glass specimen."]');
  const locator = host.locator(":scope > .lg-layer");
  await locator.and(host.locator('[data-lg-mode="optical"]')).waitFor();
  // An actual sibling in the hero's plate paints pixels independently of the glass.
  await locator.evaluate((layer) => {
    const host = layer.parentElement, marker = document.createElement("div");
    marker.id = "backdrop-pixel-probe";
    marker.style.cssText = `position:absolute;left:${host.offsetLeft + 16}px;top:0;bottom:0;width:3px;background:#f00024;pointer-events:none`;
    host.before(marker);
    const link = getComputedStyle(layer).backdropFilter.match(/#([^"')]+)/);
    if (!link) throw new Error("The hero has no displacement filter");
    window.pixelProbe = [...document.getElementById(link[1]).querySelectorAll("feDisplacementMap")].map((node) => [node, node.getAttribute("scale")]);
  });
  const frames = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const setGain = (enabled) => page.evaluate((normal) => {
    window.pixelProbe.forEach(([node, scale]) => node.setAttribute("scale", normal ? scale : "0"));
  }, enabled);
  async function capture(file) {
    await frames();
    const options = captures ? { path: join(captures, `${name}-${file}.png`) } : {};
    return (await locator.screenshot(options)).toString("base64");
  }
  await setGain(false);
  const zero = await capture("gain-zero");
  await setGain(true);
  const normal = await capture("gain-normal");
  await page.locator("#backdrop-pixel-probe").evaluate((marker) => { marker.style.translate = "12px 0"; });
  const moved = await capture("dom-moved");
  const result = await page.evaluate(async ({ zero, normal, moved }) => {
    async function data(base64) {
      const img = new Image();
      img.src = `data:image/png;base64,${base64}`;
      await img.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height);
    }
    const a = await data(zero), b = await data(normal), c = await data(moved);
    let rimChanged = 0, centerChanged = 0, repaintChanged = 0;
    const delta = (x, y, i) => Math.max(...[0, 1, 2].map((channel) => Math.abs(x.data[i + channel] - y.data[i + channel])));
    for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
      const index = (y * a.width + x) * 4;
      const middle = x > a.width * .35 && x < a.width * .65 && y > a.height * .35 && y < a.height * .65;
      if (delta(a, b, index) >= 12) {
        if (middle) centerChanged++;
        else rimChanged++;
      }
      if (delta(b, c, index) >= 12) repaintChanged++;
    }
    return { rimChanged, centerChanged, repaintChanged };
  }, { zero, normal, moved });
  assert.ok(result.rimChanged > 12 && result.centerChanged <= 12 && result.repaintChanged > 12, JSON.stringify(result));
  console.log(JSON.stringify({ variant, proof: "live DOM backdrop", ...result }));
}

async function checkTooltip(page) {
  const overlays = page.locator("#overlays");
  const help = overlays.getByRole("button", { name: "Help", exact: true });
  const tooltip = page.getByRole("tooltip");
  await overlays.getByRole("button", { name: "Details", exact: true }).focus();
  for (let i = 0; i < 4 && !await help.evaluate((button) => document.activeElement === button); i++) {
    await page.keyboard.press("Tab");
  }
  assert.ok(await help.evaluate((button) => button.matches(":focus-visible")));
  await tooltip.waitFor();
  assert.equal(await help.getAttribute("aria-describedby"), await tooltip.getAttribute("id"));
  await page.keyboard.press("Escape");
  await tooltip.waitFor({ state: "hidden" });
}

async function checkControls(page) {
  const sliders = page.locator('[data-slot="slider"]');
  assert.equal(await sliders.count(), 2);
  for (const slider of await sliders.all()) {
    assert.equal(await slider.getByRole("slider").count(), 1);
    const input = slider.getByRole("slider");
    await input.press("Home");
    assert.equal(await input.evaluate((el) => el.value), await input.evaluate((el) => el.min));
    await input.press("End");
    assert.equal(await input.evaluate((el) => el.value), await input.evaluate((el) => el.max));
  }
  if (page.context().browser()?.browserType().name() === "chromium") {
    await checkSliderTouch(page, sliders.first());
  }
  const toggle = page.getByRole("switch", { name: "Refraction", exact: true });
  const thumb = toggle.locator('[data-slot="switch-thumb"]');
  await thumb.locator(":scope > .lg-layer").waitFor();
  await toggle.scrollIntoViewIfNeeded();
  const bounds = await toggle.boundingBox();
  assert.ok(bounds);
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await toggle.evaluate((element) => {
    element.addEventListener("gotpointercapture", (event) => {
      element.releasePointerCapture(event.pointerId);
    }, { once: true });
  });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 18, y, { steps: 4 });
  await page.mouse.up();
  assert.equal(await toggle.getAttribute("aria-checked"), "true", "lost capture must not commit a switch drag");
  await toggle.press("Space");
  assert.equal(await toggle.getAttribute("aria-checked"), "false", "keyboard works after capture loss");
  const sort = page.getByRole("button", { name: "Sort by" });
  await sort.click();
  await page.getByRole("menuitem", { name: "Newest" }).waitFor();
  const popup = page.locator('[data-slot="dropdown-menu-content"]');
  assert.equal(await popup.evaluate((node) => getComputedStyle(node).filter), "none");
  if (page.context().browser()?.browserType().name() === "chromium") {
    await popup.locator(':scope > .lg-layer[data-lg-mode="optical"]').waitFor();
  }
  await page.keyboard.press("Escape");
  await page.getByRole("menuitem", { name: "Newest" }).waitFor({ state: "hidden" });
  assert.ok(await sort.evaluate((button) => document.activeElement === button), "dropdown returns focus");
}

if (captures) await mkdir(captures, { recursive: true });
for (const kind of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[kind].launch();
  try {
    await checkFling(browser, root);
    await checkWorkerFailure(browser, root);
    const gpuExit = await checkGpuExit(browser, root);
    for (const scale of [1.25, 1.5]) await checkLensPixels(browser, root, scale);
    console.log(JSON.stringify({ browser: kind, regressions: "passed", gpuExit: gpuExit ? "passed" : "no WebGL2" }));
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      for (const colorScheme of kind === "chromium" ? ["light", "dark"] : ["light"]) {
        const page = await browser.newPage({ viewport, colorScheme, hasTouch: viewport.width < 500,
          deviceScaleFactor: viewport.width < 500 ? 2 : 1 });
        try {
          const errors = [];
          page.on("pageerror", (error) => errors.push(error.message));
          page.on("response", (response) => {
            if (response.status() >= 400 && response.url().startsWith(root.origin) && !response.url().endsWith("favicon.ico")) {
              errors.push(response.status() + " " + response.url());
            }
          });
          for (const route of kind === "chromium" ? routes : routes.slice(0, 4)) {
            await open(page, route);
            if (captures) await page.screenshot({ path: join(captures, `${kind}-${viewport.width}-${colorScheme}-${route.replaceAll("/", "-") || "home"}.png`) });
            if (route === "playground/") await checkLink(page);
          }
          if (viewport.width >= 900) {
            await checkNavigation(page);
            await checkControls(page);
            await checkTooltip(page);
            await checkPress(page);
            if (kind === "chromium") await checkLiveBackdrop(page, `${kind}-${colorScheme}`);
            if (kind === "chromium" && colorScheme === "light") {
              await open(page, "components/#motion-and-shape");
              await checkLensResize(page);
              await checkColdMorph(browser);
            }
          } else {
            await open(page, "components/");
            await page.getByRole("button", { name: "Menu", exact: true }).tap();
            await page.getByRole("menuitem", { name: "Playground" }).tap();
            await page.waitForURL(new URL("playground/", root).href);
            await page.setViewportSize({ width: 844, height: 390 });
            await page.locator("main").waitFor();
          }
          assert.deepEqual(errors, []);
          console.log(JSON.stringify({ browser: kind, version: browser.version(), viewport, colorScheme, variant,
            routes: kind === "chromium" ? routes.length : 4 }));
        } finally { await page.close(); }
      }
    }
  } finally { await browser.close(); }
}
