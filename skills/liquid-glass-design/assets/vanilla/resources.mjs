import { createMaps, clearMapScratch } from './maps.mjs';

const cache = new Map(), queue = new Set(), workers = new Set();
const maxEntries = 256, maxBytes = 16 * 1024 * 1024;
const counters = { hits:0, misses:0, deduplicated:0, generated:0,
  displacementBuilds:0, highlightBuilds:0, maskBuilds:0, cancelled:0, discarded:0, evictions:0 };
let cacheBytes = 0, running = 0, decoding = 0, workerDisabled = false;
let scheduled = false, clients = 0;

const hasOwners = job => job.records.some(record => record.owners.size);
const abort = () => new DOMException('No surfaces need this optical map', 'AbortError');
const canUseWorker=()=>!workerDisabled && typeof Worker==='function' && typeof OffscreenCanvas==='function';

export function effectiveResolution(resolution) {
  if(canUseWorker() || resolution.cols*resolution.rows<=80000)return resolution;
  const ratio=Math.sqrt(80000/(resolution.cols*resolution.rows));
  return {cols:Math.max(1,Math.floor(resolution.cols*ratio)),
    rows:Math.max(1,Math.floor(resolution.rows*ratio))};
}

function evict(record) {
  if (cache.get(record.key) !== record) return;
  cache.delete(record.key);
  cacheBytes -= record.bytes;
  if (record.url?.startsWith('blob:')) URL.revokeObjectURL(record.url);
  record.image = undefined;
}

function trim() {
  if (cache.size <= maxEntries && cacheBytes <= maxBytes) return;
  for (const record of cache.values()) {
    if (!record.owners.size && record.url) {
      evict(record);
      counters.evictions++;
      if (cache.size <= maxEntries && cacheBytes <= maxBytes) break;
    }
  }
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(pump);
}

function priority(job) {
  let value = 0;
  for (const record of job.records) for (const owner of record.owners) value = Math.max(value, owner.priority);
  return value;
}

function rejectRecord(record,error) {
  record.reject(error);
  evict(record);
}

function nextJob() {
  let next, best = 0;
  let pinnedBytes=0;
  if(cacheBytes>=maxBytes)for(const record of cache.values()){
    if(record.owners.size)pinnedBytes+=record.bytes;
  }
  for (const job of queue) {
    const value = priority(job);
    if (!value) {
      queue.delete(job);
      for (const record of job.records) rejectRecord(record,abort());
      counters.cancelled++;
    } else if (value > best && (value===2 || pinnedBytes<maxBytes)) {
      next=job;
      best=value;
    }
  }
  return next;
}

function openWorker() {
  try {
    const worker = new Worker(new URL('./maps.mjs',import.meta.url),{type:'module'});
    const slot = {worker, job:null};
    worker.onmessage = ({data}) => {
      if (data.unavailable) {
        disableWorkers();
        return;
      }
      const job = slot.job;
      slot.job = null;
      if (data.error) fail(job,new Error(data.error));
      else void complete(job,data.maps);
      schedule();
    };
    worker.onerror = event => { event.preventDefault(); disableWorkers(); };
    workers.add(slot);
    return slot;
  } catch {
    disableWorkers();
    return null;
  }
}

function disableWorkers() {
  workerDisabled = true;
  const error=new DOMException('Optical worker unavailable; resolve the Canvas grid','NotSupportedError');
  for (const slot of workers) {
    slot.worker.terminate();
    if(slot.job)fail(slot.job,error);
  }
  workers.clear();
  for(const job of queue)for(const record of job.records)rejectRecord(record,error);
  queue.clear();
  schedule();
}

function pump() {
  scheduled = false;
  const workerCapable = canUseWorker();
  const slots = navigator.hardwareConcurrency >= 8 && (navigator.deviceMemory ?? 4) >= 4 ? 2 : 1;
  for (let job=nextJob(); job; job=nextJob()) {
    if (!workerCapable) {
      if (!running) {
        queue.delete(job);
        running++;
        void generateOnMain(job);
      }
      break;
    }
    // Keep producing while the prior batch decodes, within a bounded backlog.
    if (decoding >= slots*3) break;
    const available=[...workers].filter(slot=>!slot.job);
    const slot=available.find(slot=>slot.lastField===job.args.fieldKey)
      ?? available[0] ?? (workers.size<slots ? openWorker() : null);
    if (!slot) break;
    queue.delete(job);
    slot.job = job;
    slot.lastField = job.args.fieldKey;
    running++;
    slot.worker.postMessage(job.args);
  }
}

async function generateOnMain(job) {
  let slice = performance.now();
  const checkpoint = async () => {
    if (!hasOwners(job)) throw abort();
    if (performance.now()-slice < 7) return;
    if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    slice = performance.now();
  };
  try {
    const maps = await createMaps(job.args,document.createElement('canvas'),checkpoint);
    await complete(job,maps);
  } catch(error) {
    fail(job,error);
  }
}

function readDataUrl(blob) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function makeReady(record,blob,metadata) {
  if (!record.owners.size) {
    rejectRecord(record,abort());
    counters.discarded++;
    return;
  }
  const image = new Image(), started = performance.now();
  let url;
  try {
    try {
      // CSS consumes masks and highlights (mask-image, border-image) and fetches a new blob: URL itself: until that
      // load lands the layer is masked out, or loses its highlight, for a frame. Blink loads data: URLs synchronously.
      url=record.part==='displacement'?URL.createObjectURL(blob):await readDataUrl(blob);
      image.src=url;
      await image.decode();
    }
    catch {
      if(url?.startsWith('blob:'))URL.revokeObjectURL(url);
      url=await readDataUrl(blob);
      image.src=url;
      await image.decode();
    }
    if (!record.owners.size) throw abort();
    record.url=url;
    record.image=image;
    record.bytes=metadata.cols*metadata.rows*4 + (url.startsWith('blob:') ? blob.size : url.length*2);
    cacheBytes+=record.bytes;
    record.asset={url,...metadata,decodeMs:performance.now()-started};
    record.resolve(record.asset);
  } catch(error) {
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
    rejectRecord(record,error);
    if (error.name==='AbortError') counters.discarded++;
  }
}

async function complete(job,maps) {
  const {displacementBlob,highlightBlob,maskBlob,...metadata}=maps;
  const blobs={displacement:displacementBlob,highlight:highlightBlob,mask:maskBlob};
  counters.generated++;
  if(displacementBlob) counters.displacementBuilds++;
  if(highlightBlob) counters.highlightBuilds++;
  decoding++;
  if(maskBlob) counters.maskBuilds++;
  await Promise.all(job.records.map(record=>makeReady(record,blobs[record.part],metadata)));
  running--;
  decoding--;
  trim();
  schedule();
}

function fail(job,error) {
  if(error.name==='AbortError') counters.discarded+=job.records.length;
  for(const record of job.records) rejectRecord(record,error);
  running--;
  schedule();
}

export function retainMaps(keys,args,initialPriority) {
  const owner={priority:initialPriority};
  const fresh=[];
  const records=Object.entries(keys).map(([part,key])=>{
    let record=cache.get(key);
    if(record){
      counters.hits++;
      if(!record.url)counters.deduplicated++;
      cache.delete(key);
    } else {
      counters.misses++;
      record={key,part,bytes:0,owners:new Set()};
      record.promise=new Promise((resolve,reject)=>Object.assign(record,{resolve,reject}));
      record.promise.catch(()=>{});
      fresh.push(record);
    }
    record.owners.add(owner);
    cache.set(key,record);
    return record;
  });
  if(fresh.length) {
    const parts=Object.fromEntries(fresh.map(record=>[record.part,true]));
    queue.add({records:fresh,args:{...args,...parts}});
    schedule();
  }
  return {
    pack:records.every(record=>record.asset) ? records.map(record=>record.asset) : undefined,
    ready:Promise.all(records.map(record=>record.promise)),
    priority(next) { if(owner.priority!==next){owner.priority=next;schedule();} },
    release() {
      for(const record of records) record.owners.delete(owner);
      trim();
      if(queue.size)schedule();
    }
  };
}

// True when every map is decoded and cached; never enqueues work.
export function peekMaps(keys) {
  return Object.values(keys).every(key => cache.get(key)?.asset);
}

export function resourceClient() {
  clients++;
  return () => {
    if (--clients) return;
    const error=abort();
    for(const slot of workers) {
      slot.worker.terminate();
      if(slot.job)fail(slot.job,error);
    }
    workers.clear();
    clearMapScratch();
    schedule();
  };
}

export function resourceStats() {
  let entries=0, activeResources=0, activeBytes=0;
  for(const record of cache.values()){
    if(record.url)entries++;
    if(record.owners.size){activeResources++;activeBytes+=record.bytes;}
  }
  return {entries,cacheBytes,activeResources,
    activeBytes,queued:queue.size,running,decoding,workers:workers.size,...counters};
}

