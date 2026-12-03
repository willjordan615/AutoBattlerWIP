import {ARMORY} from './armory-data.js?v=armory-1';
import {ARMORY_GROUPS as groups,DEFAULT_OUTFIT,normalizeOutfit,armoryItem,readOutfit,saveOutfit,createArmoryRenderer} from './armory-renderer.js?v=armory-1';
export {DEFAULT_OUTFIT,normalizeOutfit,tintPixels} from './armory-renderer.js?v=armory-1';
export async function startArmory(){
 const $=id=>document.getElementById(id),status=$('status'),ctx=$('preview').getContext('2d');
 let outfit={...DEFAULT_OUTFIT};try{outfit=readOutfit(localStorage)||outfit;}catch{}
 const renderer=createArmoryRenderer();await renderer.prepare();
 function draw(){
  ctx.clearRect(0,0,264,280);ctx.save();ctx.translate(12,25);
  try{renderer.draw(ctx,outfit,$('team').value,$('pose').value,{coin:true});}finally{ctx.restore();}
  const combined=armoryItem(outfit.outer)?.occupies.includes('head');
 for(const g of groups)$(g).value=outfit[g];status.textContent=combined?'Combined hood mantle occupies both head and outerwear slots.':'48 cosmetic pieces · outfit saved on this device';try{if(!saveOutfit(localStorage,outfit))status.textContent='Preview ready · local storage unavailable';}catch{status.textContent='Preview ready · local storage unavailable';}
 }
 for(const g of groups){const el=$(g);if(g!=='armor')el.add(new Option('None',''));for(const e of ARMORY.items.filter(x=>x.slot===g))el.add(new Option(e.name,e.id));el.disabled=false;el.addEventListener('change',()=>{outfit[g]=el.value;if(g==='head'&&outfit.head&&armoryItem(outfit.outer)?.occupies.includes('head'))outfit.outer='';outfit=normalizeOutfit(outfit);draw();});}
 for(const k of ['team','pose'])$(k).addEventListener('change',draw);
 $('random').disabled=$('reset').disabled=false;$('random').onclick=()=>{outfit=normalizeOutfit(Object.fromEntries(groups.map(g=>{const choices=ARMORY.items.filter(x=>x.slot===g);return [g,choices[Math.floor(Math.random()*choices.length)].id];})));draw();};$('reset').onclick=()=>{outfit={...DEFAULT_OUTFIT};draw();};draw();
}
if(typeof document!=='undefined')startArmory().catch(e=>{document.getElementById('status').textContent=e.message;});
