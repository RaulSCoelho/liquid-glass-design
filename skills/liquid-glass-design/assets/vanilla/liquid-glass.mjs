import { elasticPlan, resolveGeometry } from './geometry.mjs';
import { mapResolution } from './maps.mjs';
import { materials, resolveMaterial } from './optics.mjs';
import { effectiveResolution, peekMaps, retainMaps, resourceClient, resourceStats } from './resources.mjs';
import { offsetParts } from './source-position.mjs';
export { materials };

const svgNS='http://www.w3.org/2000/svg';
const registry=new WeakMap(), mounted=new WeakMap(), observed=new Map(), updates=new Map();
const scenes=new Set();
const algorithm='liquid-glass-aa-2';
const namespace='lg-'+Math.random().toString(36).slice(2)+'-';
const defaults={};
let hub, frame=0, timer=0, filterCount=0, clipCount=0, nextId=0, sceneFrame=0;
// Per scheduled render, the host whose document backdrop it will check (null when it cannot pick it),
// and the verdicts read at the start of the current flush.
const renderHosts=new WeakMap();
let frameVerdicts;

// Application-wide defaults (for example the verified backdrop capability), merged under
// per-surface options. Changing them re-renders every mounted surface.
export function configureGlass(next={}) {
  Object.assign(defaults,next);
  for(const info of observed.values())info.environment();
}

function style(node,key,value) {
  if (node.style.getPropertyValue(key)!==value) node.style.setProperty(key,value);
}

function attribute(node,key,value) {
  const text=String(value);
  if(node.getAttribute(key)!==text)node.setAttribute(key,text);
}

function svg(name, attributes={}) {
  const node=document.createElementNS(svgNS,name);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
  return node;
}

function definitions(root) {
  let entry=registry.get(root);
  if(!entry){
    const container=svg('svg',{class:'lg-definitions',width:0,height:0,'aria-hidden':'true',focusable:'false'});
    const defs=svg('defs');
    container.append(defs);
    (root===document?document.body:root).append(container);
    entry={container,defs,users:0,filters:new Map(),clips:new Map()};
    registry.set(root,entry);
  }
  entry.users++;
  return entry;
}

function releaseClip(root,clip) {
  if(!clip || --clip.refs)return;
  clip.node.remove();
  root.clips.delete(clip.key);
  clipCount--;
}

function acquireClip(root,shape) {
  if(shape.radiusCss||shape.mask)return;
  const key=JSON.stringify([shape.path,shape.fillRule]);
  let clip=root.clips.get(key);
  if(!clip){
    const id=namespace+'clip-'+(++nextId);
    const node=svg('clipPath',{id,clipPathUnits:'objectBoundingBox'});
    node.append(svg('path',{d:shape.path,'clip-rule':shape.fillRule}));
    root.defs.append(node);
    clip={node,key,refs:0,url:'url(#'+id+')'};
    root.clips.set(key,clip);
    clipCount++;
  }
  clip.refs++;
  return clip;
}

// CSS path() of rounded boxes in host px; nonzero fill gives their union (no smooth bridges).
function unionClip(shapes) {
  const n=v=>+v.toFixed(2);
  return 'path("'+shapes.map(({x,y,width:w,height:h,radius:r})=>
    `M${n(x+r)} ${n(y)}H${n(x+w-r)}A${n(r)} ${n(r)} 0 0 1 ${n(x+w)} ${n(y+r)}V${n(y+h-r)}A${n(r)} ${n(r)} 0 0 1 ${n(x+w-r)} ${n(y+h)}`
    +`H${n(x+r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y+h-r)}V${n(y+r)}A${n(r)} ${n(r)} 0 0 1 ${n(x+r)} ${n(y)}Z`).join('')+'")';
}

function releaseFilter(root,filter) {
  if(!filter || --filter.refs)return;
  root.filters.delete(filter.key);
  filter.node.remove();
  filterCount--;
}

// Filter graph. With every optional effect neutral the primitives, order and attributes
// are exactly the established blur, saturate, map and displacement chain.
function structureOf(spec) {
  return [spec.units,spec.tone?'t':'',spec.transmit?'c':'',spec.dispersion?'d':'',
    spec.elastic?'e'+Number(spec.elastic.sliceX)+Number(spec.elastic.sliceY):''].join('');
}

function buildFilter(root,spec) {
  const id=namespace+'filter-'+(++nextId);
  const units=spec.units==='obb'?'objectBoundingBox':'userSpaceOnUse';
  const node=svg('filter',{id,filterUnits:units,primitiveUnits:units,'color-interpolation-filters':'sRGB'});
  const parts={};
  const add=(name,tag,attrs)=>{parts[name]=svg(tag,attrs);node.append(parts[name]);return parts[name];};
  const last=()=>spec.transmit?'transmitted':spec.tone?'toned':'prepared';
  add('blur','feGaussianBlur',{in:'SourceGraphic',result:'blurred',edgeMode:'duplicate'});
  add('saturation','feColorMatrix',{in:'blurred',type:'saturate',result:spec.tone||spec.transmit?'saturated':'prepared'});
  if(spec.tone){
    const transfer=add('tone','feComponentTransfer',{in:'saturated',result:spec.transmit?'toned':'prepared'});
    parts.toneFuncs=['R','G','B'].map(channel=>{const f=svg('feFunc'+channel,{type:'linear'});transfer.append(f);return f;});
  }
  if(spec.transmit)add('transmit','feColorMatrix',{in:spec.tone?'toned':'saturated',type:'matrix',result:'prepared'});
  void last;
  if(spec.elastic){
    // Canonical map, then nine slices: corners by offset, edges and centre by tiling an
    // invariant band. Overlapping slices hide seams; values agree in the overlap.
    add('image','feImage',{result:'canon',preserveAspectRatio:'none'});
    parts.slices=[];
    const {sliceX,sliceY}=spec.elastic;
    const bandsX=sliceX?['start','mid','end']:['all'], bandsY=sliceY?['start','mid','end']:['all'];
    for(const bx of bandsX)for(const by of bandsY){
      const name='s'+parts.slices.length;
      const tiled=bx==='mid'||by==='mid';
      const offset=svg('feOffset',{in:'canon',result:name+(tiled?'t':'')});
      node.append(offset);
      const tile=tiled?svg('feTile',{in:name+'t',result:name}):null;
      if(tile)node.append(tile);
      parts.slices.push({bx,by,offset,tile,name});
    }
    const merge=svg('feMerge',{result:'map'});
    for(const slice of parts.slices)merge.append(svg('feMergeNode',{in:slice.name}));
    node.append(merge);
  }else add('image','feImage',{result:'map',preserveAspectRatio:'none',x:0,y:0});
  if(spec.dispersion){
    parts.warps=['R','G','B'].map((channel,i)=>{
      add('warp'+channel,'feDisplacementMap',{in:'prepared',in2:'map',xChannelSelector:'R',yChannelSelector:'G',
        result:'warp'+channel});
      const keep=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0];
      keep[i*6]=1;
      add('only'+channel,'feColorMatrix',{in:'warp'+channel,type:'matrix',values:keep.join(' '),result:'only'+channel});
      return parts['warp'+channel];
    });
    add('blendRG','feBlend',{in:'onlyR',in2:'onlyG',mode:'screen',result:'rg'});
    add('blendRGB','feBlend',{in:'rg',in2:'onlyB',mode:'screen'});
  }else add('warp','feDisplacementMap',{in:'prepared',in2:'map',xChannelSelector:'R',yChannelSelector:'G',x:0,y:0});
  root.defs.append(node);
  filterCount++;
  return {node,...parts,refs:1,url:'url(#'+id+')',structure:structureOf(spec)};
}

function applyFilter(filter,spec) {
  const {asset,width,height,gain,material,unit,offset,elastic}=spec;
  // Every coordinate below is host CSS px, mapped into the filter's unit space.
  const u=value=>value/unit, at=value=>(value+offset)/unit;
  const padding=Math.ceil(3*material.blur+gain/2);
  const set=(node,attrs)=>{for(const [name,value] of Object.entries(attrs))attribute(node,name,value);};
  if(spec.units==='obb')set(filter.node,{x:0,y:0,width:1,height:1});
  else set(filter.node,{x:-padding,y:-padding,width:width+2*padding,height:height+2*padding});
  set(filter.blur,{stdDeviation:u(material.blur)});
  set(filter.saturation,{values:material.saturation});
  if(filter.toneFuncs){
    const slope=material.brightness*material.contrast, intercept=material.brightness*(0.5-0.5*material.contrast);
    for(const f of filter.toneFuncs)set(f,{slope,intercept});
  }
  if(filter.transmit){
    const [r,g,b,s]=spec.transmit;
    const k=[r,g,b].map(c=>1+(c-1)*s);
    set(filter.transmit,{values:[k[0],0,0,0,0, 0,k[1],0,0,0, 0,0,k[2],0,0, 0,0,0,1,0].join(' ')});
  }
  const region={x:at(0),y:at(0),width:u(width),height:u(height)};
  if(elastic){
    const {capX,capY,span}=elastic, W0=elastic.width, H0=elastic.height;
    set(filter.image,{href:asset.url,x:at(0),y:at(0),width:u(W0),height:u(H0)});
    const band=(kind,size,cap,canon)=>kind==='all'?{from:0,to:size,shift:0}
      :kind==='start'?{from:0,to:Math.min(size,cap+1),shift:0}
      :kind==='end'?{from:Math.max(0,size-cap-1),to:size,shift:size-canon}
      :{from:cap-1,to:size-cap+1,shift:0,tile:[cap,cap+span]};
    for(const slice of filter.slices){
      const x=band(slice.bx,width,capX,W0), y=band(slice.by,height,capY,H0);
      // A tiled slice first isolates one invariant period, then repeats it over the band. feTile repeats on both axes:
      // across the band the source overhangs it by 2px, so the rounding of fractional subregions cannot wrap the rim's
      // column or row into the band (a seam line cap px inside the edge).
      const m=slice.tile?2:0;
      const source={x:x.tile?x.tile[0]:x.from-m,y:y.tile?y.tile[0]:y.from-m,
        width:x.tile?span:x.to-x.from+2*m,height:y.tile?span:y.to-y.from+2*m};
      set(slice.offset,{dx:u(x.shift),dy:u(y.shift),x:at(source.x),y:at(source.y),width:u(source.width),height:u(source.height)});
      if(slice.tile)set(slice.tile,{x:at(x.from),y:at(y.from),width:u(x.to-x.from),height:u(y.to-y.from)});
    }
  }else set(filter.image,spec.units==='obb'?{...region,href:asset.url}:{width,height,href:asset.url});
  if(filter.warps){
    const d=0.25*material.dispersion;
    filter.warps.forEach((warp,i)=>set(warp,{...region,scale:u(gain*(1+(i-1)*d))}));
  }else set(filter.warp,spec.units==='obb'?{...region,scale:u(gain)}:{width,height,scale:gain});
}

function selectFilter(root,current,spec) {
  const key=JSON.stringify([spec.asset.url,spec.units,spec.width,spec.height,spec.gain,spec.material.blur,
    spec.material.saturation,spec.tone&&[spec.material.brightness,spec.material.contrast],spec.transmit,
    spec.dispersion&&spec.material.dispersion,spec.unit,spec.offset,spec.elastic]);
  if(current?.key===key)return current;
  let filter=root.filters.get(key);
  if(filter){
    filter.refs++;
    releaseFilter(root,current);
    return filter;
  }
  const structure=structureOf(spec);
  if(current?.refs===1&&current.structure===structure){
    filter=current;
    root.filters.delete(filter.key);
  }else{
    filter=buildFilter(root,spec);
    releaseFilter(root,current);
  }
  filter.key=key;
  root.filters.set(key,filter);
  applyFilter(filter,spec);
  return filter;
}

function requestFlush() {
  if(frame || !updates.size)return;
  let soonest=Infinity;
  for(const time of updates.values())soonest=Math.min(soonest,time);
  clearTimeout(timer);
  timer=0;
  const wait=soonest-performance.now();
  if(wait>8)timer=setTimeout(requestFlush,wait);
  else frame=requestAnimationFrame(flush);
}

function schedule(render,delay=0) {
  updates.set(render,performance.now()+delay);
  if(!frame && (!timer || !delay))requestFlush();
}

function flush() {
  frame=0;
  const started=performance.now();
  // Read phase: one style flush for the frame instead of one per surface between writes.
  frameVerdicts=new Map();
  for(const [render,ready] of updates){
    const host=ready<=started?renderHosts.get(render)?.():null;
    if(host?.isConnected)frameVerdicts.set(host,readSamplesDocument(host));
  }
  try{
    for(const [render,ready] of updates){
      if(ready>started)continue;
      updates.delete(render);
      render();
      if(performance.now()-started>=6)break;
    }
  }finally{frameVerdicts=undefined;}
  requestFlush();
}

// Scene alignment: measure every scene surface, then write every offset (no interleaving).
export function syncScenes() {
  if(!scenes.size)return;
  const reads=[...scenes].map(scene=>scene.measure());
  for(const write of reads)write?.();
}

function requestSceneSync() {
  if(sceneFrame||!scenes.size)return;
  sceneFrame=requestAnimationFrame(()=>{sceneFrame=0;syncScenes();});
}

// CSS-driven motion (a component library's transitions or keyframes) moves scene hosts without a JS
// frame callback: while a geometric transition or animation runs on a scene host, its source or an
// ancestor of either, scenes re-align every frame. JS-driven motion calls syncScenes() itself.
const cssMotion=new Map();
let cssFrame=0, stopCssWatch;
let sceneRemoved=false;
const hasSceneUnder=target=>[...scenes].some(scene=>target.contains(scene.node)||target.contains(scene.source));
function removeScene(entry) {
  if(scenes.delete(entry))sceneRemoved=true;
}
function cssMotionLoop() {
  cssFrame=0;
  for(const target of cssMotion.keys()) {
    if(!target.isConnected||(sceneRemoved&&!hasSceneUnder(target)))cssMotion.delete(target);
  }
  sceneRemoved=false;
  if(!cssMotion.size||!scenes.size)return;
  syncScenes();
  cssFrame=requestAnimationFrame(cssMotionLoop);
}
function watchCssMotion() {
  if(stopCssWatch||typeof document==='undefined')return;
  const controller=new AbortController();
  const options={capture:true,signal:controller.signal};
  stopCssWatch=()=>{controller.abort();cancelAnimationFrame(cssFrame);cssFrame=0;cssMotion.clear();stopCssWatch=undefined;};
  const keyOf=event=>JSON.stringify([event.propertyName,event.animationName,event.pseudoElement]);
  const start=event=>{
    const target=event.target;
    if(!(target instanceof Node)||/color|opacity|shadow|outline|filter/.test(event.propertyName??'')||!hasSceneUnder(target))return;
    const runs=cssMotion.get(target)??new Map();
    const key=keyOf(event);
    runs.set(key,(runs.get(key)??0)+1);
    cssMotion.set(target,runs);
    if(!cssFrame)cssFrame=requestAnimationFrame(cssMotionLoop);
  };
  const end=event=>{
    const runs=cssMotion.get(event.target), key=keyOf(event), count=runs?.get(key);
    if(!count)return;
    if(count===1)runs.delete(key);else runs.set(key,count-1);
    if(!runs.size)cssMotion.delete(event.target);
    requestSceneSync();
  };
  for(const type of ['transitionrun','animationstart'])document.addEventListener(type,start,options);
  for(const type of ['transitionend','transitioncancel','animationend','animationcancel'])document.addEventListener(type,end,options);
}

// Scene paint helpers. WebKit sizes objectBoundingBox from overflowing descendants, so the
// filtered square paints the source as its own background instead of holding a larger copy.
const splitLayers=list=>{
  const out=[];let depth=0,start=0;
  for(let i=0;i<list.length;i++){
    const c=list[i];
    if(c==='(')depth++;else if(c===')')depth--;
    else if(c===','&&!depth){out.push(list.slice(start,i).trim());start=i+1;}
  }
  out.push(list.slice(start).trim());
  return out;
};
// Background layers that reproduce the source's painting at (x,y,w,h) inside a square of side.
function scenePaint(source,computed,x,y,w,h,side,scaleX=1,scaleY=1) {
  if(source.localName==='img'){
    // object-fit resolves in the source's own (screen) box, then maps into the layer's local units:
    // under an anisotropic host scale the local box has another aspect ratio and cover would pick the wrong axis.
    const nw=source.naturalWidth, nh=source.naturalHeight, fit=computed.objectFit, W=w*scaleX, H=h*scaleY;
    let k=fit==='contain'||fit==='scale-down'?Math.min(W/nw,H/nh):fit==='cover'?Math.max(W/nw,H/nh):1;
    if(fit==='scale-down')k=Math.min(1,k);
    const [cw,ch]=fit==='fill'||!nw||!nh?[W,H]:[nw*k,nh*k];
    const [px,py]=computed.objectPosition.split(/\s+(?![^(]*\))/).map(offsetParts);
    return {image:'url("'+(source.currentSrc||source.src)+'")',repeat:'no-repeat',size:cw/scaleX+'px '+ch/scaleY+'px',
      position:(x+(px.percent/100*(W-cw)+px.px)/scaleX)+'px '+(y+(py.percent/100*(H-ch)+py.px)/scaleY)+'px'};
  }
  // shortcut: borders, background-origin/clip and cover/contain of url() layers resolve against
  // the source box only approximately; extend when a CSS-painted source needs them.
  const images=computed.backgroundImage==='none'?[]:splitLayers(computed.backgroundImage);
  const at=(list,i)=>list[i%list.length];
  const sizes=splitLayers(computed.backgroundSize), xs=splitLayers(computed.backgroundPositionX),
    ys=splitLayers(computed.backgroundPositionY), repeats=splitLayers(computed.backgroundRepeat);
  const layers=images.map((image,i)=>{
    const size=at(sizes,i), gradient=!image.startsWith('url(');
    const resolved=size==='cover'||size==='contain'?(gradient?w+'px '+h+'px':size)
      :size.split(/\s+/).map((part,axis)=>part.endsWith('%')?parseFloat(part)/100*(axis?h:w)+'px':part).join(' ');
    // Percentages place against the square; the px term rebases them on the source box.
    const ox=offsetParts(at(xs,i)), oy=offsetParts(at(ys,i));
    return {image,repeat:at(repeats,i),size:resolved,
      position:'calc('+ox.percent+'% + '+(x+ox.percent/100*(w-side)+ox.px)+'px) calc('+oy.percent+'% + '+(y+oy.percent/100*(h-side)+oy.px)+'px)'};
  });
  const color=computed.backgroundColor;
  if(color&&color!=='transparent'&&color!=='rgba(0, 0, 0, 0)')
    layers.push({image:'linear-gradient('+color+','+color+')',repeat:'no-repeat',size:w+'px '+h+'px',position:x+'px '+y+'px'});
  const join=key=>layers.map(layer=>layer[key]).join(',')||'none';
  return {image:join('image'),repeat:join('repeat'),size:join('size'),position:join('position')};
}

let colorContext;
function colorToRgb(value) {
  colorContext??=Object.assign(document.createElement('canvas'),{width:1,height:1}).getContext('2d',{willReadFrequently:true});
  colorContext.clearRect(0,0,1,1);
  colorContext.fillStyle='#000';
  colorContext.fillStyle=value;
  colorContext.fillRect(0,0,1,1);
  const [r,g,b,a]=colorContext.getImageData(0,0,1,1).data;
  return a?[r/255,g/255,b/255]:null;
}

// Semantic names resolve to CSS custom properties (--lg-color-NAME), so an application's
// existing tokens and themes drive glass colors without duplicating the palette.
export function resolveGlassColor(color) {
  if(typeof color!=='string'||!color.trim()||color==='default'||color==='none')return null;
  const value=color.trim();
  if(value.startsWith('--'))return {name:value.slice(2),css:'var('+value+')'};
  if(/^[a-z][\w-]*$/i.test(value)&&!CSS.supports('color',value))return {name:value,css:'var(--lg-color-'+value+')'};
  if(CSS.supports('color',value))return {name:'custom',css:value};
  return null;
}

function startHub() {
  const reduced=matchMedia('(prefers-reduced-transparency: reduce)');
  const forced=matchMedia('(forced-colors: active)');
  const dark=matchMedia('(prefers-color-scheme: dark)');
  const state={reduced,forced,dpr:window.devicePixelRatio,
    canBlur:CSS.supports('backdrop-filter','blur(1px)')||CSS.supports('-webkit-backdrop-filter','blur(1px)'),
    canOptical:CSS.supports('backdrop-filter','url(#lg-probe)'),
    canScene:CSS.supports('filter','url(#lg-probe)')};
  const notify=()=>{for(const info of observed.values())info.environment();};
  const themed=()=>{for(const info of observed.values())info.theme?.();notify();};
  let resolutionQuery;
  const dprChanged=()=>{
    resolutionQuery?.removeEventListener('change',dprChanged);
    state.dpr=window.devicePixelRatio;
    resolutionQuery=matchMedia('(resolution: '+state.dpr+'dppx)');
    resolutionQuery.addEventListener('change',dprChanged);
    notify();
  };
  const viewportChanged=()=>{if(state.dpr!==window.devicePixelRatio)dprChanged();requestSceneSync();};
  window.addEventListener('resize',viewportChanged);
  window.addEventListener('scroll',requestSceneSync,{capture:true,passive:true});
  document.addEventListener('visibilitychange',notify);
  reduced.addEventListener('change',notify);
  forced.addEventListener('change',notify);
  dark.addEventListener('change',themed);
  dprChanged();
  const resize=new ResizeObserver(records=>{
    for(const record of records)observed.get(record.target)?.resize(record.contentRect);
  });
  const hasIntersection=typeof IntersectionObserver==='function';
  const near=hasIntersection?new IntersectionObserver(records=>{
    for(const record of records)observed.get(record.target)?.visibility('near',record.isIntersecting);
  },{rootMargin:'192px'}):null;
  const visible=hasIntersection?new IntersectionObserver(records=>{
    for(const record of records)observed.get(record.target)?.visibility('visible',record.isIntersecting);
  }):null;
  state.watch=(layer,handlers)=>{
    observed.set(layer,handlers);
    resize.observe(layer);
    near?.observe(layer);
    visible?.observe(layer);
    if(!near)handlers.visibility('near',true);
    return ()=>{
      observed.delete(layer);
      resize.unobserve(layer);
      near?.unobserve(layer);
      visible?.unobserve(layer);
      if(observed.size)return;
      resize.disconnect(); near?.disconnect(); visible?.disconnect();
      document.removeEventListener('visibilitychange',notify);
      window.removeEventListener('resize',viewportChanged);
      window.removeEventListener('scroll',requestSceneSync,{capture:true});
      reduced.removeEventListener('change',notify);forced.removeEventListener('change',notify);
      dark.removeEventListener('change',themed);
      resolutionQuery?.removeEventListener('change',dprChanged);
      clearTimeout(timer);timer=0;
      if(frame)cancelAnimationFrame(frame);
      if(sceneFrame)cancelAnimationFrame(sceneFrame);
      frame=0;sceneFrame=0;
      stopCssWatch?.();
      hub=undefined;
    };
  };
  return state;
}

export function glassStats() {
  return {...resourceStats(),mounted:observed.size,filters:filterCount,clips:clipCount,scenes:scenes.size};
}

// Pixel source for the scene backends: an <img>, <video>, <canvas> or a CSS-painted element.
function sceneSource(scene) {
  const element=scene instanceof Element?scene:scene?.source;
  return element instanceof Element&&element.isConnected?element:null;
}

const backdropProperties=['filter','backdrop-filter','-webkit-backdrop-filter','clip-path','mask-image','mask-border-source'];
const backdropHints=new Set([...backdropProperties,'opacity','mix-blend-mode','mask','mask-border','-webkit-mask-image']);

// Inside a flush, the verdict read before any render wrote.
const samplesDocument=host=>frameVerdicts?.get(host)??readSamplesDocument(host);
// A document backdrop proof does not cross another Backdrop Root.
function readSamplesDocument(host) {
  for(let node=host;node&&node!==document.documentElement;){
    const computed=getComputedStyle(node);
    const hasEffect=name=>{
      const value=computed.getPropertyValue(name);
      return value&&value!=='none';
    };
    if(Number(computed.opacity)<1||computed.mixBlendMode!=='normal'||backdropProperties.some(hasEffect)
      ||computed.willChange.split(',').some(name=>backdropHints.has(name.trim())))return false;
    node=node.assignedSlot??node.parentElement??node.parentNode?.host;
  }
  return true;
}

// The GPU backend is a separate module, fetched only when a surface needs it.
let gpu, gpuLoading, gpuLost=false;
function loadGpu() {
  gpuLoading??=import('./webgl.mjs').then(module=>{
    gpu=module.gpuAvailable()?module:null;
    gpu?.watchGpu(lost=>{gpuLost=lost;for(const info of observed.values())info.environment();});
  }).catch(()=>{gpu=null;});
  return gpuLoading;
}
export function gpuStats() { return gpu?.gpuStats() ?? null; }

// Rounded boxes, capsules, circles and unions have the same closed form on the GPU.
function gpuShapes(shape,width,height) {
  const a=shape?.analytic;
  if(!a)return null;
  if(a.union)return {shapes:a.union,smoothness:a.smoothness};
  if(a.circle!==undefined)return {shapes:[{x:width/2-a.circle,y:height/2-a.circle,width:2*a.circle,height:2*a.circle,radius:a.circle}],smoothness:0};
  if(a.radii&&a.radii.every(r=>r===a.radii[0]))return {shapes:[{x:0,y:0,width,height,radius:a.radii[0]}],smoothness:0};
  return null;
}

export function mountGlass(host,options={}) {
  if(mounted.has(host))throw new Error('Liquid Glass already mounted on this host');
  const root=host.getRootNode();
  if(!host.isConnected||(root!==document&&!(root instanceof ShadowRoot))){
    throw new Error('Mount Liquid Glass after connecting its host');
  }
  const environment=hub??=startHub();
  const scope=definitions(root);
  const stopResources=resourceClient();
  const layer=document.createElement('span'), highlight=document.createElement('span');
  layer.className='lg-layer';
  highlight.className='lg-highlight';
  layer.setAttribute('aria-hidden','true');
  layer.append(highlight);
  host.classList.add('lg-host');
  host.prepend(layer);
  let width=0,height=0,near=false,visible=false,stopped=false;
  let resizeDeadline=0, lastGeometryChange=0, settleTimer=0;
  let shape,shapeOption,shapeWidth,shapeHeight,clip,filter,mode,issue,resolvedMaterial,backend;
  let active, pending, color, colorRgb, colorDirty=true, scene, progressive, gpuSurface, gpuEntry;
  let revision=0, sourceWatch, rejectedGpuSource;
  options={...options};
  const effective=()=>({...defaults,...options});
  renderHosts.set(render,()=>{
    const o=effective();
    return !o.scene&&o.backdropVerified===true&&o.mode!=='blur'&&o.mode!=='solid'?host:null;
  });

  function setMode(next) {
    if(mode!==next){
      mode=next;
      layer.dataset.lgMode=next;
    }
  }

  // Clip, border radius or coverage mask for the decorator, from the shape being shown.
  function applyClip(source,maskUrl,shaded=false) {
    const nextClip=acquireClip(scope,source);
    // A union without its coverage mask (offscreen, reduced transparency, forced colours)
    // clips to the plain union of its boxes instead of painting the whole host rectangle.
    // The GPU shader already covers the smooth union: a hard clip there would cut its bridges.
    const hardUnion=!shaded&&source.mask&&!maskUrl&&source.analytic?.union;
    style(layer,'clip-path',hardUnion?unionClip(hardUnion):nextClip?.url??'none');
    style(layer,'border-radius',source.radiusCss??'0');
    releaseClip(scope,clip);
    clip=nextClip;
    if(maskUrl){
      style(layer,'mask-image','url("'+maskUrl+'")');style(layer,'-webkit-mask-image','url("'+maskUrl+'")');
      style(layer,'mask-size','100% 100%');style(layer,'-webkit-mask-size','100% 100%');
    }else if(layer.style.maskImage||layer.style.webkitMaskImage){
      for(const name of ['mask-image','-webkit-mask-image','mask-size','-webkit-mask-size'])layer.style.removeProperty(name);
    }
    if(progressive)for(const name of ['clip-path','border-radius'])
      style(progressive,name,layer.style.getPropertyValue(name));
  }

  function trackSource(source) {
    if(sourceWatch?.source===source)return;
    sourceWatch?.stop();
    sourceWatch=undefined;rejectedGpuSource=undefined;
    if(!source)return;
    const signaler=new AbortController();
    const invalidate=()=>{
      if(stopped||sourceWatch?.source!==source)return;
      rejectedGpuSource=undefined;schedule(render);
    };
    for(const event of ['load','loadeddata','emptied','error'])source.addEventListener(event,invalidate,{signal:signaler.signal});
    const watcher=new MutationObserver(invalidate);
    const picture=source.parentElement?.localName==='picture'?source.parentElement:null;
    watcher.observe(picture??source,{attributes:true,subtree:Boolean(picture),childList:Boolean(picture)});
    for(let parent=(picture??source).parentElement;parent;parent=parent.parentElement)
      watcher.observe(parent,{attributes:true,attributeFilter:['class','style','data-theme','dir']});
    sourceWatch={source,stop(){watcher.disconnect();signaler.abort();}};
  }

  function clearScene() {
    if(!scene)return;
    removeScene(scene);
    scene.node.remove();
    scene=undefined;
  }

  function fallback(preserveMask=true) {
    const o=effective();
    const solid=o.mode==='solid'||environment.reduced.matches||environment.forced.matches
      ||!environment.canBlur;
    setMode(solid?'solid':'blur');
    layer.style.removeProperty('--lg-filter');
    clearScene();
    clearGpu();
    for(const name of ['background-image','border-image','border-image-source','border-image-slice','border-image-width','border-style','border-width'])
      highlight.style.removeProperty(name);
    releaseFilter(scope,filter);
    filter=undefined;
    // A fused silhouette keeps its coverage mask in fallback; analytic shapes keep their clip.
    const keepMask=preserveMask&&active?.clipShape===shape&&shape?.mask&&active?.maskUrl;
    if(shape)applyClip(shape,keepMask);
    if(!keepMask){active?.lease.release();active=undefined;}
  }

  function cancelPending() {
    pending?.lease.release();
    pending=undefined;
  }

  function prepareShape(o) {
    if(shape && shapeOption===o.geometry && shapeWidth===width && shapeHeight===height)return;
    shape=resolveGeometry(o.geometry,width,height);
    shapeOption=o.geometry;shapeWidth=width;shapeHeight=height;
    if(!active)applyClip(shape);
  }

  function applyColor(o) {
    const next=resolveGlassColor(o.color);
    if(next?.css!==color?.css){
      color=next;colorDirty=true;
      if(color){
        style(host,'--lg-color',color.css);
        host.dataset.lgColor=color.name;
        layer.dataset.lgColored='';
      }else{
        host.style.removeProperty('--lg-color');
        delete host.dataset.lgColor;
        delete layer.dataset.lgColored;
      }
    }
    if(color){
      if(Number.isFinite(o.tint))style(host,'--lg-glaze',String(Math.min(1,Math.max(0,o.tint))));
      else host.style.removeProperty('--lg-glaze');
      if(o.ink==='auto'||o.ink===undefined)host.dataset.lgInk='auto';else delete host.dataset.lgInk;
    }
    if(color&&colorDirty){
      colorRgb=colorToRgb(getComputedStyle(layer).columnRuleColor);
      colorDirty=false;
    }
  }

  function ensureProgressive(o) {
    const config=o.progressive;
    if(!config){progressive?.remove();progressive=undefined;return;}
    if(!progressive){
      progressive=document.createElement('span');
      progressive.className='lg-progressive';
      progressive.setAttribute('aria-hidden','true');
      layer.after(progressive);
    }
    const direction=config.direction??'to bottom';
    style(progressive,'--lg-progressive-blur',(config.blur??12)+'px');
    style(progressive,'--lg-progressive-mask','linear-gradient('+direction+', transparent '+((config.start??0.35)*100)+'%, #000 '+((config.end??1)*100)+'%)');
  }

  function ensureScene(source,pad,side) {
    if(scene&&scene.source!==source)clearScene();
    if(!scene){
      const node=document.createElement('span');
      node.className='lg-scene';
      layer.insertBefore(node,highlight);
      scene={node,source,key:'',
        measure(){
          const owner=scene;
          if(!owner||!owner.node.isConnected)return null;
          const s=source.getBoundingClientRect(), l=layer.getBoundingClientRect();
          const scaleX=l.width/(layer.offsetWidth||1)||1, scaleY=l.height/(layer.offsetHeight||1)||1;
          const computed=owner.paint;
          const sourceKey=source.localName==='img'?[source.currentSrc||source.src,source.naturalWidth,source.naturalHeight]:[];
          return ()=>{
            if(scene!==owner)return;
            const dx=(s.left-l.left)/scaleX+owner.pad, dy=(s.top-l.top)/scaleY+owner.pad;
            const w=s.width/scaleX, h=s.height/scaleY;
            const key=JSON.stringify([[dx,dy,w,h,owner.side,scaleX,scaleY].map(v=>v.toFixed(3)),computed,sourceKey]);
            if(key===owner.key)return;
            owner.key=key;
            const p=scenePaint(source,computed,dx,dy,w,h,owner.side,scaleX,scaleY);
            style(node,'background-image',p.image);style(node,'background-repeat',p.repeat);
            style(node,'background-size',p.size);style(node,'background-position',p.position);
          };
        }};
      scenes.add(scene);
      watchCssMotion();
      // object-fit needs the natural size: re-place once an undecoded image arrives.
      if(source.localName==='img'&&!source.naturalWidth){
        const owner=scene;
        source.decode().then(()=>{if(scene===owner){owner.key='';requestSceneSync();}},()=>{});
      }
    }
    const computed=getComputedStyle(source);
    const {objectFit,objectPosition,backgroundImage,backgroundSize,backgroundPositionX,backgroundPositionY,backgroundRepeat,backgroundColor}=computed;
    scene.paint={objectFit,objectPosition,backgroundImage,backgroundSize,backgroundPositionX,backgroundPositionY,backgroundRepeat,backgroundColor};
    if(scene.pad!==pad||scene.side!==side){
      scene.pad=pad;scene.side=side;scene.key='';
      style(scene.node,'left',-pad+'px');style(scene.node,'top',-pad+'px');
      style(scene.node,'width',side+'px');style(scene.node,'height',side+'px');
      scene.measure()?.();
    }else requestSceneSync();
  }

  function clearGpu() {
    if(!gpuSurface)return;
    removeScene(gpuEntry);
    gpuSurface.detach();
    gpuSurface=gpuEntry=undefined;
  }

  function renderGpu(o,material,source) {
    if(gpu===undefined){
      loadGpu().then(()=>{if(!stopped)schedule(render);});
      if(mode!=='webgl'){cancelPending();fallback();}
      return;
    }
    cancelPending();
    active?.lease.release();active=undefined;
    releaseFilter(scope,filter);filter=undefined;
    layer.style.removeProperty('--lg-filter');
    clearScene();
    if(gpuSurface&&gpuEntry.source!==source)clearGpu();
    if(!gpuSurface){
      setMode('blur');
      const handle=gpu.attachGpuSurface(layer,highlight,{
        ready(){
          if(stopped||gpuSurface!==handle||!shape)return;
          applyClip(shape,undefined,true);
          setMode('webgl');
        },
        failed(error){
          if(stopped||gpuSurface!==handle)return;
          rejectedGpuSource=source;
          issue=String(error?.message??error);
          fallback(false);schedule(render);
        }
      });
      gpuSurface=handle;
      if(!gpuSurface){fallback();return;}
      gpuEntry={source,node:layer,measure(){
        if(!gpuSurface||!layer.isConnected)return null;
        const s=source.getBoundingClientRect(), l=layer.getBoundingClientRect();
        const sx=l.width/(layer.offsetWidth||1)||1, sy=l.height/(layer.offsetHeight||1)||1;
        return ()=>gpuSurface?.align({width:s.width/sx,height:s.height/sy},(l.left-s.left)/sx,(l.top-s.top)/sy);
      }};
      scenes.add(gpuEntry);watchCssMotion();
      gpuEntry.measure()?.();
    }else requestSceneSync();
    const bezel=Math.min(material.bezel,Math.min(width,height)/2);
    const tint=colorToRgb(getComputedStyle(host).getPropertyValue('--lg-tint').trim()||'white')??[1,1,1];
    const strength=o.transmit??0.5;
    gpuSurface.update({width,height,dpr:environment.dpr,...gpuShapes(shape,width,height),material,bezel,source,live:o.live,
      glaze:color&&colorRgb?[...colorRgb,Number.isFinite(o.tint)?o.tint:0.5]:[...tint,material.tintOpacity],
      transmit:color&&colorRgb?colorRgb.map(c=>1+(c-1)*strength):[1,1,1]});
    applyClip(shape,undefined,mode==='webgl');
    resolvedMaterial=material;
  }

  function selectBackend(o,source) {
    if(width<5||height<5||(!near&&!visible)||document.hidden||o.mode==='blur'||o.mode==='solid'
      ||environment.reduced.matches||environment.forced.matches)return null;
    if(o.scene){
      if(!source||(source.localName==='img'&&(!source.complete||!source.naturalWidth))
        ||(source.localName==='video'&&source.readyState<2)||(source.localName==='canvas'&&(!source.width||!source.height)))return null;
      // Policy: live pixels, or geometry that keeps changing over pixels, go to the GPU;
      // static geometry over images or CSS paintings stays on the SVG scene filter.
      const live=source.localName==='video'||source.localName==='canvas';
      const wantsGpu=live||(source.localName==='img'&&(o.backend==='webgl'||o.dynamic||shape?.mask));
      if(wantsGpu&&o.backend!=='svg'&&source!==rejectedGpuSource&&gpu!==null&&!gpuLost&&gpuShapes(shape,width,height))return {kind:'webgl',source};
      if(!live&&environment.canScene)return {kind:'scene',source};
      return null;
    }
    if(environment.canOptical&&o.backdropVerified===true&&samplesDocument(host))return {kind:'optical'};
    return null;
  }

  function applyOptics(candidate,material) {
    const [displacement,specular,mask]=candidate.pack;
    const o=effective();
    const plan=candidate.plan, gain=displacement.scale*material.refraction;
    const spec={asset:displacement,width,height,gain,material,elastic:plan,
      tone:material.brightness!==1||material.contrast!==1,
      transmit:color&&colorRgb&&(o.transmit??0.5)>0?[...colorRgb.map(c=>+c.toFixed(3)),o.transmit??0.5]:null,
      dispersion:material.dispersion>0,units:'user',unit:1,offset:0};
    if(candidate.backend.kind==='scene'){
      const pad=Math.ceil(3*material.blur+gain/2)+2;
      const side=Math.ceil(Math.max(width,height))+2*pad;
      // A square filtered element makes objectBoundingBox scaling identical in every engine.
      Object.assign(spec,{units:'obb',unit:side,offset:pad});
      ensureScene(candidate.backend.source,pad,side);
      filter=selectFilter(scope,filter,spec);
      style(scene.node,'filter',filter.url);
      layer.style.removeProperty('--lg-filter');
      setMode('scene');
    }else{
      clearScene();
      filter=selectFilter(scope,filter,spec);
      style(layer,'--lg-filter',filter.url);
      setMode('optical');
    }
    if(plan){
      const sx=specular.cols/plan.width, sy=specular.rows/plan.height;
      const capX=plan.sliceX?plan.capX:0, capY=plan.sliceY?plan.capY:0;
      highlight.style.removeProperty('background-image');
      style(highlight,'border-style','solid');style(highlight,'border-width','0');
      style(highlight,'border-image-source','url("'+specular.url+'")');
      style(highlight,'border-image-slice',[capY*sy,capX*sx,capY*sy,capX*sx].map(v=>+v.toFixed(3)).join(' ')+' fill');
      style(highlight,'border-image-width',capY+'px '+capX+'px');
    }else{
      for(const name of ['border-image-source','border-image-slice','border-image-width','border-style','border-width'])
        highlight.style.removeProperty(name);
      style(highlight,'background-image','url("'+specular.url+'")');
    }
    style(highlight,'opacity',String(material.specular));
    applyClip(candidate.clipShape,mask?.url);
    resolvedMaterial=material;
  }

  function render(peekOnly=false) {
    if(stopped)return false;
    const o=effective();
    const renderedRevision=revision;
    const material=resolveMaterial(o.material);
    const priority=visible?2:1;
    issue=undefined;
    style(layer,'--lg-blur',material.blur+'px');
    style(layer,'--lg-saturation',String(material.saturation));
    style(layer,'--lg-tint-opacity',String(material.tintOpacity));
    try {
      applyColor(o);
      ensureProgressive(o);
      if(width&&height)prepareShape(o);
      const source=sceneSource(o.scene);
      if(!peekOnly)trackSource(source);
      const nextBackend=selectBackend(o,source);
      if(nextBackend?.kind==='webgl'){if(!peekOnly)renderGpu(o,material,nextBackend.source);return true;}
      // Out of the GPU, the fallback shows until the new maps land.
      if(gpuSurface)fallback(false);
      const streaming=Boolean(o.dynamic||shape?.mask);
      if(!nextBackend&&!(shape?.mask&&width&&height&&(near||visible)&&!document.hidden&&!(o.mode==='solid'||environment.reduced.matches||environment.forced.matches))){
        if(peekOnly)return false;
        cancelPending();fallback();resolvedMaterial=material;return true;
      }
      if(!streaming&&!peekOnly){
        const remaining=resizeDeadline-performance.now();
        if(remaining>0){schedule(render,remaining);return true;}
      }
      const bezel=Math.min(material.bezel,Math.min(width,height)/2);
      const plan=o.elastic&&material.zoom===1&&!shape.mask?elasticPlan(shape,width,height,bezel):null;
      const mapWidth=plan?plan.width:width, mapHeight=plan?plan.height:height;
      const mapShape=plan?resolveGeometry(o.geometry,mapWidth,mapHeight):shape;
      // Streaming geometry renders a draft grid while it keeps changing, then converges.
      const drafting=streaming&&performance.now()-lastGeometryChange<120;
      const {cols,rows}=effectiveResolution(mapResolution(mapWidth,mapHeight,drafting?'low':o.quality??'standard',environment.dpr,
        {bezel,radii:mapShape.analytic?.radii}));
      const fieldKey=JSON.stringify([algorithm,mapWidth,mapHeight,cols,rows,mapShape.path,mapShape.fillRule,
        Boolean(mapShape.analytic),mapShape.analytic?.union,mapShape.analytic?.smoothness]);
      const profile=[fieldKey,material.profile,material.relief,bezel];
      const keys={};
      if(nextBackend){
        keys.displacement=JSON.stringify(['rg',...profile,material.index,material.thickness,material.zoom]);
        keys.highlight=JSON.stringify(['rim',...profile,material.lightAngle,material.fresnel||undefined]);
      }
      if(shape.mask)keys.mask=JSON.stringify(['mask',fieldKey]);
      const key=Object.values(keys).join('|');
      if(peekOnly)return active?.key===key||peekMaps(keys);
      const install=candidate=>{
        candidate.maskUrl=(candidate.backend?candidate.pack[2]:candidate.pack[0])?.url;
        if(candidate.backend)applyOptics(candidate,material);
        else{fallback();applyClip(candidate.clipShape,candidate.maskUrl);}
      };
      const fitsLayer=({plan:old})=>!old||
        ((!old.sliceX||width>=old.width)&&(!old.sliceY||height>=old.height));
      // Streaming keeps a nine-slice map that no longer fits on screen, drawn whole and stretched, until the new
      // width lands: dropping it would flash the blur fallback for a frame (a switch thumb shrinking past 2·cap + span).
      const shown=candidate=>fitsLayer(candidate)?candidate:{...candidate,plan:null};
      if(active&&!fitsLayer(active)&&!streaming)fallback(false);
      if(pending&&!fitsLayer(pending))cancelPending();
      if(active?.key===key&&(active.backend?.kind??null)===(nextBackend?.kind??null)){
        cancelPending();
        active.backend=nextBackend;
        install(active);
        return true;
      }
      // A geometry change makes the shown maps misaligned unless the surface streams.
      const geometryKey=JSON.stringify([mapWidth,mapHeight,mapShape.path,mapShape.fillRule,mapShape.analytic?.union]);
      if(!streaming&&active&&active.geometryKey!==geometryKey){cancelPending();fallback();}
      const sameSource=candidate=>candidate&&(candidate.backend?.kind??null)===(nextBackend?.kind??null)
        &&candidate.backend?.source===nextBackend?.source;
      if(active&&!sameSource(active))fallback(false);
      if(pending&&!sameSource(pending))cancelPending();
      const promote=ready=>{
        install(ready);
        pending=undefined;
        if(active!==ready)active?.lease.release();
        active=ready;
      };
      // Streaming installs maps that landed for an earlier geometry before requesting the current one: geometry that
      // changes every frame (a morph animating its radius) would otherwise discard each landed map and stretch the old one.
      if(streaming&&pending?.pack&&pending.key!==key)promote(pending);
      const inFlight=pending&&!pending.pack&&!pending.error;
      if(pending?.key!==key&&!(streaming&&inFlight)){
        cancelPending();
        const lease=retainMaps(keys,{fieldKey,width:mapWidth,height:mapHeight,cols,rows,shape:mapShape,material,bezel},priority);
        const candidate={key,lease,pack:lease.pack,geometryKey,plan,backend:nextBackend,
          clipShape:plan?{...mapShape,radiusCss:mapShape.radiusCss}:shape};
        pending=candidate;
        if(!candidate.pack)lease.ready.then(pack=>{
          if(pending!==candidate||stopped)return;
          candidate.pack=pack;
          schedule(render);
        },error=>{
          if(pending!==candidate||stopped)return;
          candidate.error=error;
          schedule(render);
        });
      }
      if(pending.error){
        // NotSupportedError: the worker failed, once and for good, and the next request runs on the main thread.
        if(['AbortError','NotSupportedError'].includes(pending.error.name)){cancelPending();schedule(render);return true;}
        throw pending.error;
      }
      if(pending.pack){
        const ready=pending;
        promote(ready);
        // Streaming: the newest request may already differ from what just landed.
        if(streaming&&ready.key!==key)schedule(render);
      }else{
        pending.lease.priority(priority);
        if(streaming&&active)install(shown(active));
      }
      if(streaming){clearTimeout(settleTimer);settleTimer=setTimeout(()=>schedule(render),140);}
      if(!active)resolvedMaterial=material;
    }catch(error){
      cancelPending();
      fallback(false);
      issue=String(error?.message??error);
      resolvedMaterial=material;
    }finally{
      const notify=options.onRender;
      if(typeof notify==='function'&&!peekOnly)queueMicrotask(()=>{
        if(!stopped&&revision===renderedRevision)notify();
      });
    }
    return true;
  }

  const onColorTransition=event=>{
    if(event.target===layer&&event.propertyName==='color'){colorDirty=true;schedule(render);}
  };
  layer.addEventListener('transitionrun',onColorTransition);
  fallback();
  const stopObservation=environment.watch(layer,{
    resize(rect){
      if(width===rect.width&&height===rect.height)return;
      const changed=Boolean(width&&height);
      width=rect.width;height=rect.height;
      if(changed){
        lastGeometryChange=performance.now();
        const o=effective();
        // Maps that already exist for the new size (or a nine-slice stretch) apply in this frame.
        if(o.dynamic||o.elastic||render(true)){render();if(scene)requestSceneSync();return;}
        resizeDeadline=performance.now()+48;
      }else{
        // The first size arrives before the first paint, while visibility is still unknown: estimated from the
        // rect, maps that already exist (a reopened popup) show refraction in that frame instead of the fallback.
        if(!near&&!visible){const r=layer.getBoundingClientRect();visible=r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;}
        if(render(true)){render();if(scene)requestSceneSync();return;}
      }
      cancelPending();fallback();
      schedule(render,changed?48:0);
    },
    visibility(type,value){
      if(type==='near')near=value;
      else visible=value;
      if(!near&&!visible){cancelPending();fallback();}
      schedule(render);
    },
    environment(){
      if(document.hidden||environment.reduced.matches||environment.forced.matches){cancelPending();fallback();}
      schedule(render);
    },
    theme(){colorDirty=true;}
  });

  const api={
    update(changes){
      if(stopped)return;
      if('geometry' in changes&&changes.geometry!==options.geometry)lastGeometryChange=performance.now();
      revision++;
      options={...options,...changes};
      if(effective().dynamic&&'geometry' in changes){render();return;}
      schedule(render);
    },
    inspect(){
      let maps;
      if(active?.pack){
        const [displaced,specular,mask]=active.pack;
        maps=active.backend?{...displaced,displacement:displaced.url,highlight:specular.url,mask:mask?.url,
          decodeMs:Math.max(displaced.decodeMs,specular.decodeMs)}:{mask:displaced.url};
      }
      return {mode,backend:mode,width,height,issue,dpr:environment.dpr,near,visible,
        color:color&&{...color,rgb:colorRgb},elastic:active?.plan&&{...active.plan},
        geometry:shape&&structuredClone(shape),material:resolvedMaterial&&{...resolvedMaterial},maps};
    },
    destroy(){
      if(stopped)return;
      stopped=true;
      layer.removeEventListener('transitionrun',onColorTransition);
      updates.delete(render);
      clearTimeout(settleTimer);
      stopObservation();
      trackSource(null);
      cancelPending();
      active?.lease.release();active=undefined;
      fallback();
      clearScene();
      stopResources();
      releaseClip(scope,clip);
      layer.remove();
      progressive?.remove();
      if(--scope.users===0){scope.container.remove();registry.delete(root);}
      host.classList.remove('lg-host');
      for(const name of ['--lg-color','--lg-glaze'])host.style.removeProperty(name);
      delete host.dataset.lgColor;delete host.dataset.lgInk;
      mounted.delete(host);
    }
  };
  mounted.set(host,api);
  return api;
}
