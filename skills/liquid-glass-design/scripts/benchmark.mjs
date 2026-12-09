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
const types = new Map([['.mjs','text/javascript'],['.html','text/html'],['.css','text/css'],['.svg','image/svg+xml'],['.jpg','image/jpeg']]);
const server = createServer(async (req, res) => {
  try {
    const relative = req.url.split('?')[0].slice(1);
    if (!/^(scripts|assets)\/[a-zA-Z0-9./-]+$/.test(relative) || relative.includes('..')) throw Error();
    const file = new URL(relative, root);
    res.setHeader('Content-Type', types.get(extname(relative)) ?? 'application/octet-stream');
    if (req.url === '/scripts/fixture.html?without-worker') {
      res.setHeader('Content-Security-Policy', "worker-src 'none'");
    }
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const profile = await mkdtemp(join(tmpdir(), 'liquid-glass-'));
const headed = process.env.LG_BENCH_HEADED === '1';
const software = process.env.LG_BENCH_SOFTWARE === '1';
const chrome = spawn(executable, [...(headed?[]:['--headless=new']),...(software?['--disable-gpu']:[]),
  '--no-first-run','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], { stdio:'ignore' });
let socket;
const pending = new Map();
let sequence = 0;
let tracingComplete;

async function until(check) {
  for (let i=0; i<120; i++) {
    const value = await check();
    if (value) return value;
    await delay(50);
  }
  throw new Error('Condition timed out');
}

async function graphicsInfo(port) {
  const version = await (await fetch('http://127.0.0.1:'+port+'/json/version')).json();
  const browser = new WebSocket(version.webSocketDebuggerUrl);
  try {
    const gpu = await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('GPU probe timed out')),3000);
      browser.addEventListener('open',()=>browser.send(JSON.stringify({id:1,method:'SystemInfo.getInfo'})));
      browser.addEventListener('message',event=>{
        const message=JSON.parse(event.data);
        if(message.id!==1)return;
        clearTimeout(timer);
        if(message.error)reject(new Error(message.error.message));
        else resolve(message.result.gpu);
      });
      browser.addEventListener('error',()=>{
        clearTimeout(timer);
        reject(new Error('GPU probe could not connect'));
      },{once:true});
    });
    return {renderer:gpu.auxAttributes?.glRenderer, compositing:gpu.featureStatus?.gpu_compositing,
      rasterization:gpu.featureStatus?.rasterization};
  } catch(error) {
    return {issue:error.message};
  } finally {
    browser.close();
  }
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
    const {id,result,error,method,params} = JSON.parse(event.data);
    if(method==='Tracing.tracingComplete')tracingComplete?.(params.stream);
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
  const results=[];
  const iterations = Number(process.argv[4] ?? 3);
  const duration = Number(process.env.LG_BENCH_FRAME_MS ?? 250);
  const metrics = async () => Object.fromEntries((await call('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  await call('Performance.enable');
  if(process.env.LG_BENCH_ONE_WORKER)await call('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:4});
  await call('Emulation.setDeviceMetricsOverride',{width:1020,height:820,deviceScaleFactor:1,mobile:false});
  for (let i=0;i<iterations;i++) for (const count of [1,10,20,50,100]) {
    const url=origin+'/scripts/benchmark.html?run='+i+'-'+count;
    await call('Page.navigate',{url});
    await until(()=>js('location.href === '+JSON.stringify(url)+' && !!window.bench'));
    const before=await metrics();
    const result=await js('bench.run('+count+','+duration+')');
    const after=await metrics();
    result.cdp=Object.fromEntries(['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','JSHeapUsedSize']
      .map(key=>[key,key==='JSHeapUsedSize'?after[key]:(after[key]-before[key])*1000]));
    results.push(result);
    process.stderr.write('Run '+(i+1)+' / '+count+' surfaces\n');
  }
  const viewport=results.length ? await js('bench.viewport()') : null;
  // Feature scenarios (colour, elastic, morph, fusion, tabs, scene, GPU) on their own page,
  // so benchmark.html stays identical to the baseline for A/B comparison.
  const features=[];
  if(process.env.LG_BENCH_FEATURES!=='0')for (let i=0;i<iterations;i++) for (const count of [1,10,20,50,100]) {
    const url=origin+'/scripts/bench-features.html?run='+i+'-'+count;
    await call('Page.navigate',{url});
    await until(()=>js('location.href === '+JSON.stringify(url)+' && !!window.bench'));
    features.push(await js('bench.features('+count+','+duration+')'));
    process.stderr.write('Features '+(i+1)+' / '+count+' surfaces\n');
  }
  let soak;
  const soakMs=Number(process.env.LG_BENCH_SOAK_MS??0);
  if(soakMs>0){
    const url=origin+'/scripts/benchmark.html?soak=1';
    await call('Page.navigate',{url});
    await until(()=>js('location.href === '+JSON.stringify(url)+' && !!window.bench'));
    const traceReady=new Promise(resolve=>{tracingComplete=resolve;});
    await call('Tracing.start',{transferMode:'ReturnAsStream',
      categories:'devtools.timeline,blink,cc,disabled-by-default-devtools.timeline.frame'});
    soak=await js('bench.soak('+soakMs+')');
    await call('Tracing.end');
    const handle=await traceReady;
    const chunks=[];
    do {
      const part=await call('IO.read',{handle,size:262144});
      chunks.push(part.base64Encoded?Buffer.from(part.data,'base64').toString('utf8'):part.data);
      if(part.eof)break;
    }while(true);
    await call('IO.close',{handle});
    const traced=JSON.parse(chunks.join(''));
    const names=new Set(['Layout','Paint','RasterTask','DrawFrame','CompositeLayers','Commit','GPUTask','RunTask']);
    soak.trace={};
    for(const {ph,name,dur} of traced.traceEvents){
      if(ph!=='X'||!names.has(name))continue;
      const item=soak.trace[name]??={count:0,totalMs:0,maxMs:0};
      const ms=dur/1000;
      item.count++;item.totalMs+=ms;item.maxMs=Math.max(ms,item.maxMs);
    }
  }
  let pressure;
  if(process.env.LG_BENCH_PRESSURE){
    const url=origin+'/scripts/benchmark.html?pressure=1';
    await call('Page.navigate',{url});
    await until(()=>js('location.href === '+JSON.stringify(url)+' && !!window.bench'));
    pressure=await js('bench.pressure()');
  }
  const visual=[];
  const folder=process.argv[5];
  if(folder){
    for(const dpr of [1,1.5,2,3]){
      const width=dpr===1.5||dpr===3?920:1020;
      await call('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:dpr,mobile:false});
      const url=origin+'/scripts/benchmark.html?visual='+dpr;
      await call('Page.navigate',{url});
      await until(()=>js('location.href === '+JSON.stringify(url)+' && !!window.bench'));
      for(const bg of ['lines','solid','gradient','image','dynamic','photo']){
        const maps=await js('bench.visual('+JSON.stringify(bg)+')');
        const png=await call('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width,height:330,scale:1},captureBeyondViewport:true});
        const path=join(folder,dpr+'-'+bg+'.png');
        await writeFile(path,Buffer.from(png.data,'base64'));
        visual.push({dpr,bg,maps});
      }
      await js('bench.destroy()');
    }
  }
  const {product}=await call('Browser.getVersion');
  const graphics=await graphicsInfo(port);
  const output={product,mode:headed?'Chromium headed':'Chromium headless',graphics,
    durations:{perAnimationMs:duration,soakMs},results,features,viewport,soak,pressure,visual};
  if(process.argv[3]) await writeFile(process.argv[3],JSON.stringify(output,null,2)+'\n');
  else console.log(JSON.stringify(output,null,2));
} finally {
  socket?.close();
  server.close();
  chrome.kill();
  for(let i=0;i<6;i++) {
    try { await rm(profile,{recursive:true,force:true,maxRetries:2,retryDelay:100}); break; }
    catch { await delay(200); }
  }
}
