import {obstacleProjection} from './obstacle-art.js?v=2026-12-20-population-rate-6122';
import {ARENA_SKINS,makeArenaCatalog,normalizeSkinSelection} from './arena-skin-catalog.js?v=b2-architecture';
import {createEnvironmentPainter} from './arena-skin-environment.js?v=arena-skin-stage-4';
const KEY='ab-arena-skin-v2',OLD_KEY='ab-glassmire-stage-v1',VERSION='b2-architecture';
const getStorage=()=>{try{return globalThis.localStorage;}catch{return null;}};
export function readEquippedArena(storage=getStorage(),catalog=makeArenaCatalog()){
 let v;try{v=JSON.parse(storage?.getItem(KEY)||storage?.getItem(OLD_KEY)||'null');}catch{}
 if(!catalog.byId.has(v?.skin)&&v?.skin!=='courtyard')v={skin:'courtyard'};
 return normalizeSkinSelection(v,catalog);
}
export function saveEquippedArena(value,storage=getStorage(),catalog=makeArenaCatalog()){
 if(!storage)return false;
 try{storage.setItem(KEY,JSON.stringify(normalizeSkinSelection(value,catalog)));return true;}catch{return false;}
}
function draw(c,images,id,x,y,w,h){const im=images.get(id);if(im)c.drawImage(im,x,y,w,h);}
function crop(c,images,id,[sx,sy,sw,sh],x,y,w,h){const im=images.get(id);if(im&&w>0&&h>0)c.drawImage(im,im.width*sx,im.height*sy,im.width*sw,im.height*sh,x,y,w,h);}
function repeat(c,images,id,x,y,w,h,tw){const im=images.get(id);if(!im)return;const th=tw*im.height/im.width;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();for(let yy=y;yy<y+h;yy+=th)for(let xx=x;xx<x+w;xx+=tw)c.drawImage(im,xx,yy,tw,th);c.restore();}
function layer(c,images,l){
 if(l.mode==='parts'){for(const p of l.parts)layer(c,images,p);return;}
 if(l.mode==='tile')repeat(c,images,l.asset,...l.rect,l.tileWidth);
 else if(l.crop)crop(c,images,l.asset,l.crop,...l.rect);
 else draw(c,images,l.asset,...l.rect);
}
function shadow(c,arena){c.save();c.beginPath();c.rect(20,20,680,480);c.clip();for(const o of arena?.obstacles||[]){const {height,rise}=obstacleProjection(o),depth=Math.max(rise,Math.min(24,height*.42)),dx=depth*.85,dy=depth*.50;for(let k=3;k>=1;k--){const s=k*3;c.fillStyle=k===1?'rgba(18,21,20,.22)':'rgba(18,21,20,.075)';c.beginPath();c.moveTo(o.x,o.y+o.h);c.lineTo(o.x+dx+s,o.y+o.h+dy+s);c.lineTo(o.x+o.w+dx+s,o.y+o.h+dy+s);c.lineTo(o.x+o.w+dx+s,o.y+dy);c.lineTo(o.x+o.w,o.y);c.lineTo(o.x+o.w,o.y+o.h);c.closePath();c.fill();}}c.restore();}
function obstacle(c,o,m,images,selection){
 const {height:H,capDepth:D,rise:R}=obstacleProjection(o),{x,y,w,h}=o,top=y-R,tb=top+D,b=y+h,v=m.obstacle;c.save();c.beginPath();c.rect(x,top,w,b-top);c.clip();c.fillStyle=v.color;c.fillRect(x,top,w,b-top);
 repeat(c,images,v.surface,x,tb,w,H,v.tileWidth);
 const slabs=Math.max(1,Math.round(w/Math.max(32,2*D)));
 for(let i=0;i<slabs;i++)crop(c,images,v.top,v.topCrop,x+i*w/slabs,top,w/slabs,D);
 // Fit whole ornaments between the rails without distorting their aspect.
 const id=v.insets[selection.obstacle],im=images.get(id);
 const ratio=im.width*v.insetCrop[2]/(im.height*v.insetCrop[3]);
 const ch=Math.min(w*.82/ratio,H-10),cw=ch*ratio;
 const bays=Math.max(1,Math.floor(w/Math.max(44,cw*1.12)));
 if(ch>10)for(let i=0;i<bays;i++){
  const center=x+(i+.5)*w/bays;
  c.fillStyle="#211a20";
  c.fillRect(center-cw/2-1,tb+(H-ch)/2-1,cw+2,ch+2);
  crop(c,images,id,v.insetCrop,center-cw/2,tb+(H-ch)/2,cw,ch);
 }
 crop(c,images,v.trim,[0,0,1,.17],x,tb,w,Math.min(5,H));crop(c,images,v.trim,[0,.84,1,.16],x,b-5,w,5);
 const g=c.createLinearGradient(0,tb,0,b);g.addColorStop(0,'rgba('+v.shade+',.18)');g.addColorStop(1,'rgba('+v.shade+',.32)');c.fillStyle=g;c.fillRect(x,tb,w,H);c.strokeStyle=v.stroke;c.lineWidth=2;c.strokeRect(x+1,top+1,w-2,b-top-2);c.beginPath();c.moveTo(x,tb);c.lineTo(x+w,tb);c.stroke();c.restore();
}
// Injected catalog/image loader allows data-only second-skin and load-failure tests.
// Keep only the selected collection's decoded images; stale loads cannot replace current selection.
export function createArenaSkinSystem({manifests=ARENA_SKINS,storage,loadImage,defaultSkin}={}){
 const catalog=makeArenaCatalog(manifests),listeners=new Set();
 if(storage===undefined){try{storage=globalThis.localStorage;}catch{storage=null;}}
 let saved;try{saved=JSON.parse(storage?.getItem(KEY)||storage?.getItem(OLD_KEY)||'null');}catch{}
 let selection=normalizeSkinSelection(defaultSkin==='courtyard'&&!catalog.byId.has(saved?.skin)&&saved?.skin!=='courtyard'?{skin:'courtyard'}:saved,catalog),selectionKey=JSON.stringify(selection),images=new Map(),loadedId=null,pendingId=null,pending=null,error=null,epoch=0;
 const notify=()=>{for(const f of listeners)f();};
 const loader=loadImage|| (typeof Image==='function'?async url=>{const im=new Image();im.src=url;await im.decode();return im;}:null);
 function load(){
  const m=catalog.byId.get(selection.skin);
  if(!m||!loader)return Promise.resolve(false);
  if(loadedId===m.id)return Promise.resolve(true);
  if(pendingId===m.id&&pending)return pending;
  const token=++epoch;pendingId=m.id;error=null;images=new Map();loadedId=null;
  pending=Promise.all(Object.entries(m.assets).map(async ([id,file])=>[id,await loader(new URL('../../assets/art/'+m.assetDirectory+'/'+file+'?v='+VERSION,import.meta.url).href)])).then(entries=>{
   if(token!==epoch)return false;
   images=new Map(entries);loadedId=m.id;pendingId=null;pending=null;notify();return true;
  }).catch(e=>{if(token===epoch){error=String(e);pendingId=null;pending=null;images=new Map();loadedId=null;notify();}return false;});
  return pending;
 }
 function current(){return {...selection};}
 function set(v={}, {persist=true}={}){
  const next=normalizeSkinSelection({...selection,...v},catalog),key=JSON.stringify(next);if(key===selectionKey)return false;
  const changed=next.skin!==selection.skin;selection=next;selectionKey=key;
  if(changed){epoch++;pending=null;pendingId=null;error=null;images=new Map();loadedId=null;}
  if(persist)try{storage?.setItem(KEY,selectionKey);}catch{}
  if(changed)load();notify();return true;
 }
 const active=()=>loadedId===selection.skin&&catalog.byId.has(selection.skin);
 function resourceStats(){return {decodedImages:images.size,estimatedBytes:[...images.values()].reduce((n,im)=>n+(im.width||im.naturalWidth||0)*(im.height||im.naturalHeight||0)*4,0),listeners:listeners.size,pending:!!pending};}
 function status(){return {ready:active(),error,loaded:images.size,expected:Object.keys(catalog.byId.get(selection.skin)?.assets||{}).length,selection:current()};}
 function create(onChange=()=>{}){
  if(loader){listeners.add(onChange);load();}
  const environment=createEnvironmentPainter();
  return {active,resourceStats,key:()=>selectionKey,
   terrain(c,arena){if(!active())return;const m=catalog.byId.get(selection.skin);layer(c,images,m.wall[selection.wall]);layer(c,images,m.floor[selection.floor]);layer(c,images,m.perimeter);shadow(c,arena);},
   obstacle(c,o){if(active())obstacle(c,o,catalog.byId.get(selection.skin),images,selection);},
   environment(c,arena,time,opts){if(active())environment(c,catalog.byId.get(selection.skin),selection,images,arena,time,opts);},
   dispose(){listeners.delete(onChange);}
  };
 }
 function mount(root){
  if(!root||typeof root.querySelector!=='function'||root.querySelector('[data-arena-skin]'))return;
  const panel=document.createElement('details');panel.className='option-group';panel.dataset.arenaSkin='true';panel.dataset.glassmire='true';
  const summary=document.createElement('summary');summary.textContent='Arena appearance · staging';panel.append(summary);
  const wrap=document.createElement('div');wrap.className='option-content';panel.append(wrap);
  const title=v=>v.replaceAll('-',' ').replace(/^./,l=>l.toUpperCase());
  function control(label,values,value,change){const l=document.createElement('label');l.textContent=label;const s=document.createElement('select');s.setAttribute('aria-label',label);for(const [v,name] of values){const o=document.createElement('option');o.value=v;o.textContent=name;s.append(o);}s.value=value;s.addEventListener('change',()=>change(s.value));l.append(s);wrap.append(l);}
  function rebuild(){wrap.replaceChildren();control('Environment',[['courtyard','Original courtyard'],...catalog.list.map(m=>[m.id,m.label])],selection.skin,v=>{set({skin:v},{persist:false});rebuild();});const m=catalog.byId.get(selection.skin);if(m)for(const [k,s] of Object.entries(m.slots))control(s.label,s.values.map(v=>[v,title(v)]),selection[k],v=>set({[k]:v},{persist:false}));}
  rebuild();root.prepend(panel);
 }
 return {load,current,set,status,create,mount,catalog,resourceStats,dispose(){epoch++;pending=null;pendingId=null;loadedId=null;images.clear();listeners.clear();}};
}
const system=createArenaSkinSystem({defaultSkin:'courtyard'});
export const reloadEquippedArena=()=>system.set(readEquippedArena(),{persist:false});
export const loadArenaSkin=system.load,currentArenaSkin=system.current,setArenaSkin=system.set,arenaSkinStatus=system.status,createArenaSkin=system.create,mountArenaSkinControls=system.mount;
