import {ARMORY} from './armory-data.js?v=armory-1';
const groups=['head','armor','outer'],byId=new Map(ARMORY.items.map(x=>[x.id,x]));
export const DEFAULT_OUTFIT=Object.freeze({head:'head-02',armor:'armor-02',outer:''});
export function normalizeOutfit(value={}){
 const s={};for(const g of groups){const id=value?.[g];s[g]=byId.get(id)?.slot===g?id:g==='armor'?DEFAULT_OUTFIT.armor:'';}
 if(byId.get(s.outer)?.occupies.includes('head'))s.head='';
 return s;
}
export function tintPixels(data,mask,hex){
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),max=Math.max(1,...rgb);
 for(let i=0;i<data.length;i+=4){const w=mask[i]/255;if(!w||!data[i+3])continue;const peak=Math.max(data[i],data[i+1],data[i+2]),low=Math.min(data[i],data[i+1],data[i+2]),sat=(peak-low)/Math.max(1,peak);for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]*(1-w)+peak*(1-sat+sat*rgb[k]/max)*w);}
}
const load=name=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Could not load '+name));im.src=new URL('../assets/art/'+name+'?v=armory-1',import.meta.url).href;});
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
export async function startArmory(){
 const $=id=>document.getElementById(id),status=$('status'),ctx=$('preview').getContext('2d');
 let outfit={...DEFAULT_OUTFIT};try{const saved=localStorage.getItem('ab.armory.preview.v1');if(saved)outfit=normalizeOutfit(JSON.parse(saved));}catch{}
 const [base,...loaded]=await Promise.all([load('armory-base.webp'),...groups.flatMap(g=>[load('armory-'+g+'.webp'),load('armory-'+g+'-mask.png')])]);
 if(base.naturalWidth!==512||base.naturalHeight!==276||loaded.some(im=>im.naturalWidth!==384||im.naturalHeight!==384))throw Error('Unexpected atlas size');
 const cache=new Map();
 function tinted(color){if(cache.has(color))return cache.get(color);const result={};for(let i=0;i<groups.length;i++){const c=canvas(384,384),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(loaded[2*i+1],0,0);const mask=g.getImageData(0,0,384,384).data;g.clearRect(0,0,384,384);g.drawImage(loaded[2*i],0,0);const im=g.getImageData(0,0,384,384);tintPixels(im.data,mask,color);g.putImageData(im,0,0);result[groups[i]]=c;}if(cache.size>=4)cache.delete(cache.keys().next().value);cache.set(color,result);return result;}
 function draw(){const q=ARMORY.base.poseExamples[$('pose').value]||ARMORY.base.poseExamples.idle,atlases=tinted($('team').value);ctx.clearRect(0,0,264,280);ctx.save();ctx.translate(12,25);const part=(id,d)=>ctx.drawImage(base,...ARMORY.base.parts[id],...d),item=id=>{const e=byId.get(id);if(e)ctx.drawImage(atlases[e.slot],...e.rect,...e.dest);};
 ctx.fillStyle='#29242b';ctx.beginPath();ctx.ellipse(120,225,57,17,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=$('team').value;ctx.beginPath();ctx.ellipse(120,222,55,14,0,0,Math.PI*2);ctx.fill();
 part(q.far.arm,q.far.armDest);part(q.legs,q.legsDest);part('torso',ARMORY.base.slots.torso.dest);part(q.near.arm,q.near.armDest);item(outfit.armor);
 const combined=byId.get(outfit.outer)?.occupies.includes('head');if(!combined)item(outfit.outer);
 part(q.far.hand,q.far.handDest);part(q.near.hand,q.near.handDest);part('head-3q',ARMORY.base.slots.head.dest);ctx.fillStyle='#281c18';ctx.fillRect(148,81,7,14);ctx.fillRect(175,76,5,13);ctx.fillRect(143,77,16,4);ctx.fillRect(172,73,10,4);if(combined)item(outfit.outer);else item(outfit.head);ctx.restore();
 for(const g of groups)$(g).value=outfit[g];status.textContent=combined?'Combined hood mantle occupies both head and outerwear slots.':'48 cosmetic pieces · outfit saved on this device';try{localStorage.setItem('ab.armory.preview.v1',JSON.stringify(outfit));}catch{status.textContent='Preview ready · local storage unavailable';}
 }
 for(const g of groups){const el=$(g);if(g!=='armor')el.add(new Option('None',''));for(const e of ARMORY.items.filter(x=>x.slot===g))el.add(new Option(e.name,e.id));el.disabled=false;el.addEventListener('change',()=>{outfit[g]=el.value;if(g==='head'&&outfit.head&&byId.get(outfit.outer)?.occupies.includes('head'))outfit.outer='';outfit=normalizeOutfit(outfit);draw();});}
 for(const k of ['team','pose'])$(k).addEventListener('change',draw);
 $('random').disabled=$('reset').disabled=false;$('random').onclick=()=>{outfit=normalizeOutfit(Object.fromEntries(groups.map(g=>{const choices=ARMORY.items.filter(x=>x.slot===g);return [g,choices[Math.floor(Math.random()*choices.length)].id];})));draw();};$('reset').onclick=()=>{outfit={...DEFAULT_OUTFIT};draw();};draw();
}
if(typeof document!=='undefined')startArmory().catch(e=>{document.getElementById('status').textContent=e.message;});
