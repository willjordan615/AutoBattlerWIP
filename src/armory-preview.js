import {loadSettings,saveSettings} from './performance-settings.js?v=2026-12-03-armory-5338';
import {ARMORY} from './armory-data.js?v=2026-12-03-armory-5338';
import {ARMORY_GROUPS as groups,DEFAULT_OUTFIT,normalizeOutfit,armoryItem,readOutfit,saveOutfit,createArmoryRenderer} from './armory-renderer.js?v=2026-12-03-armory-5338';
import {ARMORY_CLIPS,sampleArmoryClip} from './armory-motion.js?v=2026-12-03-armory-5338';
export {DEFAULT_OUTFIT,normalizeOutfit,tintPixels} from './armory-renderer.js?v=2026-12-03-armory-5338';
export async function startArmory(){
 const $=id=>document.getElementById(id),status=$('status'),ctx=$('preview').getContext('2d');
 let outfit={...DEFAULT_OUTFIT};try{outfit=readOutfit(localStorage)||outfit;}catch{}
 const renderer=createArmoryRenderer();await renderer.prepare();
 let playing=false,start=0,raf=0;
 function render(pose){ctx.clearRect(0,0,264,280);ctx.save();ctx.translate(12,25);try{renderer.draw(ctx,outfit,$('team').value,pose,{coin:true,type:$('role').value});}finally{ctx.restore();}}
 function draw(){
  render($('pose').value);
  const combined=armoryItem(outfit.outer)?.occupies.includes('head');
 for(const g of groups)$(g).value=outfit[g];status.textContent=combined?'Combined hood mantle occupies both head and outerwear slots.':'48 cosmetic pieces · outfit saved on this device';try{if(!saveOutfit(localStorage,outfit))status.textContent='Preview ready · local storage unavailable';}catch{status.textContent='Preview ready · local storage unavailable';}
 }
 for(const g of groups){const el=$(g);if(g!=='armor')el.add(new Option('None',''));for(const e of ARMORY.items.filter(x=>x.slot===g))el.add(new Option(e.name,e.id));el.disabled=false;el.addEventListener('change',()=>{outfit[g]=el.value;if(g==='head'&&outfit.head&&armoryItem(outfit.outer)?.occupies.includes('head'))outfit.outer='';outfit=normalizeOutfit(outfit);draw();});}
 for(const k of ['team','pose','role'])$(k).addEventListener('change',()=>{stop();draw();});
 function stop(){playing=false;cancelAnimationFrame(raf);$('play').textContent='Play clip';}
 function tick(now){if(!playing)return;const duration=$('clip').value==='walk'?950:1100;const t=((now-start)/duration)%1;render(sampleArmoryClip($('clip').value,t));$('scrub').value=String(Math.round(t*100));raf=requestAnimationFrame(tick);}
 for(const name of Object.keys(ARMORY_CLIPS))$('clip').add(new Option(name,name));
 $('play').disabled=$('scrub').disabled=$('clip').disabled=false;
 $('play').onclick=()=>{if(playing){stop();return;}playing=true;start=performance.now();$('play').textContent='Pause clip';raf=requestAnimationFrame(tick);};
 $('scrub').oninput=()=>{stop();render(sampleArmoryClip($('clip').value,Number($('scrub').value)/100));};
 $('clip').onchange=()=>{stop();$('scrub').value='0';render(sampleArmoryClip($('clip').value,0));};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 $('equip').disabled=false;$('equip').onclick=()=>{stop();try{saveOutfit(localStorage,outfit);saveSettings({...loadSettings(),theme:'armory'});}catch{}location.href='./';};
 $('random').disabled=$('reset').disabled=false;$('random').onclick=()=>{outfit=normalizeOutfit(Object.fromEntries(groups.map(g=>{const choices=ARMORY.items.filter(x=>x.slot===g);return [g,choices[Math.floor(Math.random()*choices.length)].id];})));draw();};$('reset').onclick=()=>{outfit={...DEFAULT_OUTFIT};draw();};draw();
}
if(typeof document!=='undefined')startArmory().catch(e=>{document.getElementById('status').textContent=e.message;});
