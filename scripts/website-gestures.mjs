import assert from "node:assert/strict";

export async function checkSliderTouch(page, slider) {
  const input = slider.getByRole("slider");
  await input.press("Home");
  await slider.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  const bounds = await slider.locator('[data-slot="slider-thumb"]').boundingBox();
  assert.ok(bounds);
  const client = await page.context().newCDPSession(page);
  const first = { id: 1, x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const moved = { ...first, x: first.x + 24 };
  const other = { id: 2, x: first.x + 28, y: first.y };
  const send = (type, ...touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  try {
    await send("touchStart", first);
    await send("touchMove", moved);
    await page.waitForFunction((id) => Number(document.getElementById(id)?.value) > 0, await input.getAttribute("id"));
    const value = await input.inputValue();
    await send("touchStart", moved, other);
    await send("touchMove", moved, { ...other, x: other.x + 24 });
    await send("touchCancel");
    await slider.locator('[data-slot="slider-thumb"][data-dragging]').waitFor({ state: "hidden" });
    assert.equal(await input.inputValue(), value, "second touch must not move the slider");
  } finally {
    await client.detach();
  }
}

export async function checkLensResize(page) {
  const viewport = page.viewportSize();
  const lens = page.getByRole("img", { name: /^Draggable lens/ });
  await page.setViewportSize({ width: 1280, height: 900 });
  await lens.scrollIntoViewIfNeeded();
  await lens.evaluate((node) => node.closest("figure").scrollIntoView({ block: "center", behavior: "instant" }));
  const optical = lens.locator(':scope > .lg-layer[data-lg-mode="optical"]');
  await optical.waitFor();
  const box = await lens.boundingBox();
  assert.ok(box);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    await lens.evaluate((node) => {
      const layer = node.querySelector(".lg-layer");
      const modes = [];
      const observer = new MutationObserver((changes) => {
        modes.push(...changes.map((change) => change.oldValue), layer.dataset.lgMode);
      });
      observer.observe(layer, { attributes: true, attributeFilter: ["data-lg-mode"], attributeOldValue: true });
      window.readLensModes = () => {
        observer.disconnect();
        return [layer.dataset.lgMode, ...modes];
      };
    });
    await page.setViewportSize({ width: 1260, height: 900 });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const resized = await lens.boundingBox();
    assert.ok(resized && resized.width < box.width);
    assert.ok(Math.abs(resized.x + resized.width / 2 - x) <= 1);
    assert.ok(Math.abs(resized.y + resized.height / 2 - y) <= 1);
    const modes = await page.evaluate(() => window.readLensModes());
    assert.deepEqual([...new Set(modes)], ["optical"], "uniform resize keeps the optical circle painted");
  } finally {
    await page.mouse.up();
    await page.setViewportSize(viewport);
  }
}
