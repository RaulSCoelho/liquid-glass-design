// Capture prototype screenshots with real waiting (glass maps are built in a Worker, so virtual time is not enough).
// Usage: node design/prototypes/capture.mjs <chrome.exe> [out-dir relative to this file] [page paths...]   (prototype server must be running on :4321)
import { spawn } from 'node:child_process';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = process.argv[2];
const [outDir = '../directions/', ...pages] = process.argv.slice(3);
const out = new URL(outDir, import.meta.url);
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'lgd-cap-'));
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  try { target = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page'); } catch { await sleep(200); }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m.result); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });

const shots = [];
for (const dir of pages.length ? pages : ['a-specimen', 'b-datasheet', 'c-poster']) {
  for (const [name, width, height, mobile] of [['desktop', 1440, 900, false], ['mobile', 390, 844, true]]) {
    for (const theme of ['light', 'dark']) shots.push({ dir, name, width, height, mobile, theme });
  }
}
await send('Page.enable');
for (const s of shots) {
  await send('Emulation.setDeviceMetricsOverride', { width: s.width, height: s.height, deviceScaleFactor: 1, mobile: s.mobile });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: s.theme }] });
  await send('Page.navigate', { url: `${process.env.BASE ?? 'http://127.0.0.1:4321/design/prototypes/'}${s.dir.replace(/\/$/, '')}/` });
  await sleep(1500);
  // Force the theme even where a prototype sets its own default, then let the engine rebuild.
  await send('Runtime.evaluate', { expression: `document.documentElement.dataset.theme='${s.theme}'` });
  await sleep(1500);
  // Full page: grow the viewport to the content so every surface is near the viewport and renders optically.
  if (process.env.FULL) {
    const { result } = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight' });
    await send('Emulation.setDeviceMetricsOverride', { width: s.width, height: Math.min(result.value, 7000), deviceScaleFactor: 1, mobile: s.mobile });
  }
  await sleep(3500);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const file = `${s.dir.replace(/\/$/, '').replaceAll('/', '-')}-${s.name}-${s.theme}.png`;
  await writeFile(new URL(file, out), Buffer.from(data, 'base64'));
  console.log(file);
}
ws.close();
proc.kill();
