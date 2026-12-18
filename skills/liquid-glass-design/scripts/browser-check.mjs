import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const executable = process.argv[2];
if (!executable) throw new Error('Provide the Chromium executable as argument 1');
const root = new URL('../', import.meta.url);
const types = new Map([['.mjs','text/javascript'],['.html','text/html'],['.css','text/css'],['.svg','image/svg+xml']]);
const server = createServer(async (req, res) => {
  try {
    const relative = req.url.split('?')[0].slice(1);
    if (!/^(scripts|assets)\/[a-zA-Z0-9./-]+$/.test(relative) || relative.includes('..')) throw Error();
    const file = new URL(relative, root);
    res.setHeader('Content-Type', types.get(extname(relative)) ?? 'application/octet-stream');
    if (req.url === '/scripts/fixture.html?without-worker') {
      res.setHeader('Content-Security-Policy', "worker-src 'none'");
    }
    if (req.url === '/scripts/fixture.html?without-blob') {
      res.setHeader('Content-Security-Policy', "img-src 'self' data:");
    }
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const profile = await mkdtemp(join(tmpdir(), 'liquid-glass-'));
// --no-sandbox matches Playwright's default for the other runners: hosted Ubuntu 24.04
// can block the Chromium sandbox through AppArmor user-namespace restrictions.
const chrome = spawn(executable, ['--headless=new','--no-sandbox',...(process.env.LG_BENCH_SOFTWARE==='1'?['--disable-gpu']:[]),
  '--no-first-run','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], { stdio:['ignore','ignore','pipe'] });
let chromeErrors = '';
chrome.stderr.on('data', chunk => { chromeErrors = (chromeErrors + chunk).slice(-4000); });
let socket;
const pending = new Map();
let sequence = 0;

async function until(check) {
  for (let i=0; i<120; i++) {
    const value = await check();
    if (value) return value;
    await delay(50);
  }
  // Name the condition and keep the browser's own output for runs without a local reproduction.
  throw new Error('Condition timed out: ' + check.toString().slice(0, 300) + '\nChrome stderr (tail):\n' + chromeErrors.slice(-1500));
}

try {
  const port = await until(async () => {
    try { return (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]; }
    catch { return null; }
  });
  const targets = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  socket = new WebSocket(targets.find(item => item.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve,reject) => {
    socket.addEventListener('open',resolve,{once:true});
    socket.addEventListener('error',reject,{once:true});
  });
  socket.onmessage = event => {
    const {id,result,error} = JSON.parse(event.data);
    const task = pending.get(id);
    if (!task) return;
    pending.delete(id);
    if (error) task.reject(new Error(error.message)); else task.resolve(result);
  };
  const call = (method,params={}) => new Promise((resolve,reject) => {
    const id=++sequence;
    pending.set(id,{resolve,reject});
    socket.send(JSON.stringify({id,method,params}));
  });
  const js = async expression => {
    const result = await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if (result.exceptionDetails) throw new Error(result.result.description);
    return result.result.value;
  };
  const paint = () => js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
  await call('Emulation.setDeviceMetricsOverride',{width:920,height:820,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:origin+'/scripts/fixture.html'});
  await until(() => js("window.fixture?.holeGlass.inspect().mode === 'optical'"));
  await until(() => js("fixture.thumbGlass.inspect().mode === 'optical'"));
  await until(() => js("fixture.cardGlass.inspect().mode === 'optical'"));
  const original = await js("({cache:fixture.glassStats(), w:fixture.buttonGlass.inspect().width})");
  assert.equal(original.w,240);
  const clip={x:24,y:24,width:240,height:100,scale:1};
  const capture = async () => (await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true})).data;
  await paint();
  const before = await capture();
  await js('fixture.gain(1)');
  await until(() => js("fixture.buttonGlass.inspect().material.refraction === 1 && fixture.buttonGlass.inspect().mode === 'optical'"));
  await paint();
  const after = await capture();
  const pixels = await js('('+ (async (base,changed) => {
    async function raster(data) {
      const image = new Image();
      image.src = /^(blob:|data:)/.test(data) ? data : 'data:image/png;base64,' + data;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width=image.width; canvas.height=image.height;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      return ctx.getImageData(0,0,image.width,image.height).data;
    }
    const [a,b] = await Promise.all([raster(base),raster(changed)]);
    let rim=0, center=0;
    for(let y=3;y<97;y++) for(let x=3;x<237;x++) {
      const i=(240*y+x)*4;
      if (Math.abs(a[i]-b[i]) <= 24) continue;
      if (x<18 || x>222 || y<18 || y>82) rim++;
      else center++;
    }
    const map = fixture.holeGlass.inspect().maps.highlight;
    const hole = await raster(map);
    const {cols,rows} = fixture.holeGlass.inspect().maps;
    return {rim,center,holeAlpha:hole[(Math.floor(rows/2)*cols+Math.floor(cols/2))*4+3]};
  }).toString()+')('+JSON.stringify(before)+','+JSON.stringify(after)+')');
  assert.ok(pixels.rim > 120, JSON.stringify(pixels));
  assert.ok(pixels.center < 60, JSON.stringify(pixels));
  assert.equal(pixels.holeAlpha,0);
  assert.equal(await js('fixture.glassStats().misses'),original.cache.misses);
  const beforeLight = await js('fixture.buttonGlass.inspect().maps');
  const beforeLightCount = await js('fixture.glassStats().displacementBuilds');
  await js("fixture.buttonGlass.update({material:{...fixture.buttonGlass.inspect().material,lightAngle:35}})");
  await until(()=>js("fixture.buttonGlass.inspect().material.lightAngle === 35"));
  const afterLight = await js('fixture.buttonGlass.inspect().maps');
  assert.equal(afterLight.displacement,beforeLight.displacement);
  assert.notEqual(afterLight.highlight,beforeLight.highlight);
  assert.equal(await js('fixture.glassStats().displacementBuilds'),beforeLightCount);
  await js("fixture.buttonGlass.update({material:{...fixture.buttonGlass.inspect().material,thickness:51}})");
  await until(()=>js("fixture.buttonGlass.inspect().material.thickness === 51"));
  const afterPhysics = await js('fixture.buttonGlass.inspect().maps');
  assert.notEqual(afterPhysics.displacement,afterLight.displacement);
  assert.equal(afterPhysics.highlight,afterLight.highlight);
  const warmedMisses=await js('fixture.glassStats().misses');
  await js("document.querySelector('#target').style.display='none'");
  await until(()=>js("fixture.buttonGlass.inspect().width===0 && fixture.buttonGlass.inspect().mode!=='optical'"));
  await js("document.querySelector('#target').style.display='block'");
  await until(()=>js("fixture.buttonGlass.inspect().mode==='optical'"));
  assert.equal(await js('fixture.buttonGlass.inspect().maps.displacement'),afterPhysics.displacement);
  assert.equal(await js('fixture.glassStats().misses'),warmedMisses);
  await js("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))");
  await until(()=>js('fixture.glassStats().activeResources===0'));
  await js("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");
  await until(()=>js("fixture.buttonGlass.inspect().mode==='optical'"));
  assert.equal(await js('fixture.glassStats().misses'),warmedMisses);
  assert.equal(await js("document.querySelector('#target').textContent"),'Save');
  await call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.ok(await js("document.querySelector('#target').matches(':focus-visible')"));
  await js("document.querySelector('#target').style.width='180px'");
  await until(() => js("fixture.buttonGlass.inspect().width === 180 && fixture.buttonGlass.inspect().maps?.cols > 180 && fixture.buttonGlass.inspect().mode === 'optical'"));
  const sampling = [];
  for (const dpr of [1, 1.5, 2, 3]) {
    const width = dpr === 1.5 || dpr === 3 ? 880 : 920;
    await call('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:dpr,mobile:false});
    const columns = dpr < 2 ? 60 : dpr === 2 ? 64 : 72;
    await until(() => js(`fixture.thumbGlass.inspect().dpr === ${dpr}
      && fixture.thumbGlass.inspect().mode === 'optical' && fixture.thumbGlass.inspect().maps?.cols === ${columns}`));
    sampling.push(await js('('+ (async () => {
      const {maps, dpr} = fixture.thumbGlass.inspect();
      const image = new Image();
      image.src = maps.highlight;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = maps.cols;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      const alpha = ctx.getImageData(0,0,maps.cols,maps.rows).data;
      const read = (x,y) => alpha[(y*maps.cols+x)*4+3];
      const ring = [];
      for (let i = 0; i < 72; i++) {
        const angle = i * Math.PI / 36;
        const x = (12 + 9*Math.cos(angle))*maps.cols/24 - 0.5;
        const y = (12 + 9*Math.sin(angle))*maps.rows/24 - 0.5;
        const x0 = Math.floor(x), y0 = Math.floor(y), tx = x-x0, ty = y-y0;
        ring.push((1-ty)*((1-tx)*read(x0,y0)+tx*read(x0+1,y0)) +
          ty*((1-tx)*read(x0,y0+1)+tx*read(x0+1,y0+1)));
      }
      return {dpr, cols:maps.cols, geometry:maps.geometryMode,
        alphaSpan: Math.max(...ring) - Math.min(...ring),
        largestStep: Math.max(...ring.map((v,i)=>Math.abs(v-ring[(i+1)%ring.length])))};
    }).toString()+')()'));
  }
  assert.ok(sampling.every(item => item.geometry==='analytic' && item.alphaSpan>6 && item.largestStep<9),
    JSON.stringify(sampling));
  await call('Emulation.setDeviceMetricsOverride',{width:920,height:820,deviceScaleFactor:1,mobile:false});
  await js('fixture.startBatch()');
  await until(() => js("document.querySelectorAll('#batch [data-lg-mode=optical]').length===20"));
  const batch = await js(`({
    ids:[...document.querySelectorAll('filter[id]')].map(n=>n.id),
    ...fixture.glassStats(),
    timings: [fixture.buttonGlass,fixture.holeGlass,fixture.cardGlass,fixture.thumbGlass]
      .map(g=>{const m=g.inspect().maps; return {geometry:m.geometryMode, thread:m.thread, ms:m.generationMs};})
  })`);
  assert.equal(new Set(batch.ids).size,batch.ids.length);
  assert.ok(batch.ids.length<24 && batch.hits>0);
  assert.ok(batch.entries<=256 && batch.cacheBytes<=16*1024*1024);
  assert.ok(batch.timings.some(item => item.geometry === 'raster' && item.thread === 'worker'));
  await js("document.body.style.filter='brightness(1)'; fixture.cardGlass.update({})");
  await until(() => js("fixture.cardGlass.inspect().mode==='blur'"));
  assert.equal(await js("document.querySelector('#card > .lg-layer').style.getPropertyValue('--lg-filter')"),'');
  await js("document.body.style.filter=''; fixture.cardGlass.update({})");
  await until(() => js("fixture.cardGlass.inspect().mode==='optical'"));
  assert.equal(await js('fixture.glassStats().displacementBuilds'),batch.displacementBuilds);
  await js('fixture.cardGlass.update({backdropVerified:false})');
  await until(() => js("fixture.cardGlass.inspect().mode==='blur'"));
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
  await until(() => js("fixture.buttonGlass.inspect().mode==='solid'"));
  assert.equal(await js("getComputedStyle(document.querySelector('#target [data-lg-mode]')).backdropFilter"),'none');
  await js('fixture.clear()');
  assert.equal(await js("document.querySelectorAll('.lg-definitions,.lg-layer').length"),0);
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'no-preference'}]});
  await call('Page.navigate',{url:origin+'/scripts/fixture.html?without-worker'});
  await until(() => js("location.search === '?without-worker' && window.fixture?.holeGlass.inspect().mode === 'optical'"));
  const mainMap = await js("(() => {const {cols,rows,thread}=fixture.holeGlass.inspect().maps; return {cols,rows,thread};})()");
  assert.equal(mainMap.thread,'main');
  assert.ok(mainMap.cols * mainMap.rows <= 80000);
  await call('Page.navigate',{url:origin+'/scripts/fixture.html?without-blob'});
  await until(() => js("location.search === '?without-blob' && window.fixture?.holeGlass.inspect().mode === 'optical'"));
  assert.ok(await js("fixture.holeGlass.inspect().maps.displacement.startsWith('data:image/png')"));
  await js('fixture.startBatch()');
  await until(()=>js('fixture.glassStats().queued+fixture.glassStats().running>0'));
  await js('fixture.clear()');
  await until(()=>js('fixture.glassStats().queued+fixture.glassStats().running===0'));
  const shutdown=await js('fixture.glassStats()');
  for(const name of ['activeResources','activeBytes','filters','clips','workers','mounted'])assert.equal(shutdown[name],0);
  assert.ok(shutdown.cancelled+shutdown.discarded>0);
  await call('Page.navigate',{url:origin+'/assets/vanilla/index.html'});
  await until(() => js("document.querySelector('#status')?.textContent.includes('optical')"));
  await js("document.querySelector('#volume').focus()");
  await call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  assert.equal(await js("document.querySelector('#volume').value"),'51');
  assert.equal(await js("document.querySelector('.slider').style.getPropertyValue('--progress')"),'0.51');
  await js("document.querySelector('#volume').blur()");
  for (const [dpr,width] of [[1,920],[1.5,880],[2,920],[3,880]]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:dpr,mobile:false});
    await until(() => js(`window.devicePixelRatio === ${dpr} &&
      JSON.parse(document.querySelector('#status').textContent).dpr === ${dpr} &&
      [...document.querySelectorAll('.stage [data-glass]')].filter(h=>h.getClientRects().length)
        .every(h=>h.querySelector('.lg-layer').dataset.lgMode === 'optical')`));
    await paint();
    if ((dpr===2 && process.argv[3]) || process.argv[4]) {
      const gallery = await call('Page.captureScreenshot',{format:'png'});
      const buffer = Buffer.from(gallery.data,'base64');
      if (dpr===2 && process.argv[3]) await writeFile(process.argv[3], buffer);
      if (process.argv[4]) await writeFile(join(process.argv[4],'dpr-'+dpr+'.png'), buffer);
    }
  }
  const {product} = await call('Browser.getVersion');
  const {ids,...stats} = batch;
  console.log(JSON.stringify({product,pixelComparison:pixels,sampling,batch:{uniqueFilters:ids.length,...stats},
    checked:['selective light and material invalidation','gain without map rebuild','focus via Tab','warm return after hiding',
      'resize','20 additional surfaces','blur fallback','opaque preference','teardown during generation',
      'canvas without worker','data URL fallback under CSP','native keyboard slider','gallery at four DPRs']},null,2));
} finally {
  socket?.close();
  server.close();
  chrome.kill();
  for (let i=0;i<6;i++) {
    try { await rm(profile,{recursive:true,force:true,maxRetries:2,retryDelay:100}); break; }
    catch { await delay(200); }
  }
}

