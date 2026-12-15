import {catalog,byId,outfit} from './armory-audit-core.js';
import {assetPaths,editPixels,changedRuns} from './armory-audit-pixel-core.js';
import {createArmoryRenderer} from '../../src/armory-renderer.js';
import {sampleArmoryClip} from '../../src/character-motion.js';
import {artScale} from '../../src/standee-renderer.js';
import {CHASSIS} from '../../src/engine/config.js';
const $=id=>document.getElementById(id),items=catalog.filter(i=>assetPaths(i));
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const image=async(name)=>{const i=new Image();i.src='../../assets/art/'+name;await i.decode();return i;};
const sha=async name=>{const r=await fetch('../../assets/art/'+name);if(!r.ok)throw Error('Missing '+name);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');};
const sources=new Map();
async function source(name){if(!sources.has(name)){const [im,hash]=await Promise.all([image(name),sha(name)]);sources.set(name,{im,hash});}return sources.get(name);}
function crop(im,rect){const c=canvas(im.naturalWidth,im.naturalHeight),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);return g.getImageData(...rect).data;}
async function baseline(id){
 const item=byId.get(id),paths=assetPaths(item);if(!paths)throw Error('Unsupported raster asset '+id);
 const a=await source(paths.art),m=paths.mask?await source(paths.mask):null;
 return {item,paths,hashes:{art:a.hash,mask:m?.hash||null},width:item.rect[2],height:item.rect[3],art:crop(a.im,item.rect),mask:m?crop(m.im,item.rect):null};
}
let recipe={schema:1,entries:{}},id=items[0].id,b=null,pixels=null,redo=[],generation=0,selection=null;
const original=createArmoryRenderer();await original.prepare();if(!await original.prepareFaces())throw Error('Original face assets missing');
for(const item of items)$('asset').add(new Option(item.name+' · '+item.id,item.id));
function entry(){return recipe.entries[id]||{rect:b.item.rect,hashes:b.hashes,ops:[]};}
function save(ops){recipe.entries[id]={rect:[...b.item.rect],hashes:b.hashes,ops};}
function paintCanvas(c,data,w,h){c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),w,h),0,0);}
function zoom(){paintCanvas($('zoom'),$('layer').value==='mask'&&pixels.mask?pixels.mask:pixels.art,b.width,b.height);}
function draw(c,r,v,pose,type,team,small=false){const g=c.getContext('2d');g.fillStyle=small?'#94806a':'#665446';g.fillRect(0,0,c.width,c.height);if(small){const f=r.frame(v,team,pose,type),s=artScale(CHASSIS[type].radius,0,0,type);if(!f)throw Error('Missing frame');g.drawImage(f,64-64*s,112-112*s,128*s,144*s);}else{g.save();g.translate(40,48);if(!r.draw(g,v,team,pose,{coin:true,type}))throw Error('Missing render');g.restore();}}
async function atlasOverrides(entries){
 const result=new Map();
 for(const [asset,e] of Object.entries(entries)){
  if(!e.ops.length)continue;
  const base=await baseline(asset);if(JSON.stringify(e.rect)!==JSON.stringify(base.item.rect)||JSON.stringify(e.hashes)!==JSON.stringify(base.hashes))throw Error('Stale source '+asset);
  const p=editPixels(base,e.ops);
  for(const [kind,name] of Object.entries(base.paths)){if(!name)continue;
   if(!result.has(name)){const {im}=await source(name),c=canvas(im.naturalWidth,im.naturalHeight);Object.defineProperties(c,{naturalWidth:{value:c.width},naturalHeight:{value:c.height}});c.getContext('2d').drawImage(im,0,0);result.set(name,c);}
   result.get(name).getContext('2d').putImageData(new ImageData(p[kind],p.width,p.height),...base.item.rect.slice(0,2));
  }
 }
 return result;
}
async function refresh(){
 const turn=++generation,base=b,asset=id,entries=structuredClone(recipe.entries);
 pixels=editPixels(base,entry().ops);zoom();$('status').textContent=asset+' · '+base.width+' × '+base.height+' pixels · '+entry().ops.length+' operations';
 const overrides=await atlasOverrides(entries),r=createArmoryRenderer({load:async name=>overrides.get(name)||(await source(name)).im});
 await r.prepare();if(!await r.prepareFaces())throw Error('Edited face assets missing');
 if(turn!==generation)return;
 const type=$('type').value,pose=sampleArmoryClip(type+$('pose').value,+$('phase').value),team=$('team').value,v=outfit(base.item);
 draw($('original'),original,v,pose,type,team);draw($('candidate'),r,v,pose,type,team);draw($('battle'),r,v,pose,type,team,true);
}
const fail=e=>{$('status').textContent=String(e);};
async function select(asset){id=asset;$('asset').value=id;b=await baseline(id);redo=[];$('layer').value='art';$('layer').options[1].disabled=!b.mask;await refresh();}
const numbers=s=>s.split(',').map(Number),rgba=()=>[...$('color').value.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16)),Number($('alpha').value)];
async function operation(op){const next=[...entry().ops,op];editPixels(b,next);save(next);redo=[];await refresh();}
$('apply').onclick=()=>{const op=$('tool').value,rect=numbers($('rect').value),n=Number($('maskStrength').value);if(op==='sample')return;operation({op,rect,...(op==='paint'?{rgba:rgba(),mask:[n,n,n,255]}:op==='stretch'||op==='clone'?{to:numbers($('to').value)}:{})}).catch(fail);};
$('undo').onclick=()=>{const ops=entry().ops.slice();if(ops.length){redo.push(ops.pop());save(ops);refresh().catch(fail);}};
$('redo').onclick=()=>{if(redo.length){save([...entry().ops,redo.pop()]);refresh().catch(fail);}};
$('reset').onclick=()=>{save([]);redo=[];refresh().catch(fail);};
$('asset').onchange=()=>select($('asset').value).catch(fail);
$('layer').onchange=zoom;
for(const k of ['type','pose','phase','team'])$(k).onchange=()=>refresh().catch(fail);
function point(e){const r=$('zoom').getBoundingClientRect();return [Math.max(0,Math.min(b.width-1,Math.floor((e.clientX-r.left)*b.width/r.width))),Math.max(0,Math.min(b.height-1,Math.floor((e.clientY-r.top)*b.height/r.height)))];}
$('zoom').onpointerdown=e=>{selection=point(e);$('zoom').setPointerCapture(e.pointerId);};
$('zoom').onpointermove=e=>{$('coords').textContent=point(e).join(', ');};
$('zoom').onpointerup=e=>{if(!selection)return;const [x,y]=point(e),[sx,sy]=selection;selection=null;const rect=[Math.min(x,sx),Math.min(y,sy),Math.abs(x-sx)+1,Math.abs(y-sy)+1];$('rect').value=rect.join(',');$('to').value=rect.join(',');
 if($('tool').value==='sample'){const i=(y*b.width+x)*4,p=pixels.art.slice(i,i+4);$('color').value='#'+Array.from(p.slice(0,3),n=>n.toString(16).padStart(2,'0')).join('');$('alpha').value=p[3];$('maskStrength').value=pixels.mask?.[i]||0;}
};
$('export').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(recipe,null,2)],{type:'application/json'}));a.href=url;a.download='armory-pixels.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
async function load(value){if(value?.schema!==1||!value.entries||typeof value.entries!=='object')throw Error('Invalid pixel recipe');for(const [asset,e] of Object.entries(value.entries)){const base=await baseline(asset);if(JSON.stringify(e.rect)!==JSON.stringify(base.item.rect)||JSON.stringify(e.hashes)!==JSON.stringify(base.hashes))throw Error('Stale source '+asset);editPixels(base,e.ops);}recipe=structuredClone(value);await select(id);}
$('import').onchange=async()=>{try{await load(JSON.parse(await $('import').files[0].text()));}catch(e){fail(e);}};
async function exportCrops(){const rows=[];for(const [asset,e] of Object.entries(recipe.entries)){if(!e.ops.length)continue;const base=await baseline(asset),p=editPixels(base,e.ops);const files={};for(const [kind,name] of Object.entries(base.paths)){if(!name)continue;const c=canvas(p.width,p.height);paintCanvas(c,p[kind],p.width,p.height);const runs=changedRuns(base[kind],p[kind],p.width,p.height);if(runs.length)files[kind]={name,sha256:base.hashes[kind],runs,data:c.toDataURL('image/png').split(',')[1]};}if(Object.keys(files).length)rows.push({id:asset,rect:base.item.rect,files});}return rows;}
async function manifest(){const result={};for(const i of items){const b=await baseline(i.id);result[i.id]={rect:b.item.rect,hashes:b.hashes,ops:[]};}return {schema:1,entries:result};}
const initial=new URL(location.href).searchParams.get('id');await select(items.some(i=>i.id===initial)?initial:id);
window.armoryPixels={select,load,operation,manifest,exportCrops,recipe:()=>recipe,inspect:()=>({art:[...pixels.art],mask:pixels.mask?[...pixels.mask]:null,width:pixels.width,height:pixels.height})};
