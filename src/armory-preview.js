import {sceneFps,createSceneClock} from './browser/resource-governor.js?v=2026-12-12-champions-rewards-611';
import {performanceTelemetry} from './browser/performance-telemetry.js?v=2026-12-12-champions-rewards-611';
import {resizeBacking,clearSurface} from './browser/render-surface.js?v=2026-12-12-champions-rewards-611';
import {skinToneFor,cycleSkinTone} from './armory-skin-tones.js?v=2026-12-12-champions-rewards-611';
import {pieceScale,PIECE_SCALE_MIN,PIECE_SCALE_MAX,PIECE_SCALE_STEP} from './armory-piece-scale.js?v=2026-12-12-champions-rewards-611';
import {FACE_SLOTS,FACE_ITEMS,faceItem,faceColor,faceOffset,updateFace,isNaturalHairSlot,naturalHairColor,cycleHairColor} from './armory-face-data.js?v=2026-12-12-champions-rewards-611';
import {BODY_MODS,bodyModId} from './armory-body-mods.js?v=2026-12-12-champions-rewards-611';
import {loadSettings,saveSettings} from './performance-settings.js?v=2026-12-12-champions-rewards-611';
import {ARMORY} from './armory-data.js?v=2026-12-12-champions-rewards-611';
import {ARMORY_GROUPS as groups,normalizeOutfit,armoryItem,STARTER_OUTFITS,defaultArmoryProfile,readArmoryProfile,saveArmoryProfile,outfitOffset,nudgeOutfit,equipArmoryItem,ARMORY_NUDGE_LIMIT,armoryRangedWeapon,setArmoryWeapon,setArmoryBody,setPieceScale,setSkinTone} from './armory-outfit.js?v=2026-12-12-champions-rewards-611';
import {createArmoryRenderer} from './armory-renderer.js?v=2026-12-12-champions-rewards-611';
import {ARMORY_CLIPS,sampleArmoryClip,ARMORY_MOBILITY_LABELS,ARMORY_MOVEMENT_ATTACKS} from './armory-motion.js?v=2026-12-12-champions-rewards-611';
import {EMOTE_GROUPS,EMOTE_NAMES,EMOTE_SECONDS,equippedEmotes,toggleEmote} from './armory-emotes.js?v=2026-12-12-champions-rewards-611';
export {DEFAULT_OUTFIT,normalizeOutfit,tintPixels} from './armory-renderer.js?v=2026-12-12-champions-rewards-611';
export async function startArmory({root=document,sharedRenderer=null,onExit=()=>{location.href='./';},external=false,onPlaybackChange=()=>{},onDraw=()=>{}}={}){
 const $=id=>root.querySelector('#'+id),status=$('status'),canvas=$('preview'),ctx=canvas.getContext('2d');
 const desktop=globalThis.matchMedia?.('(min-width:960px)');
 const roles=[...root.querySelectorAll('.armory-roles button')],tabs=[...root.querySelectorAll('.armory-tabs button[data-slot]')],swatches=[...root.querySelectorAll('.armory-swatches button')];
 let profile=defaultArmoryProfile(),role='bruiser',slot='head',color='#64b3ff';
 try{profile=readArmoryProfile(localStorage)||profile;}catch{}
 const renderer=sharedRenderer||createArmoryRenderer();await renderer.prepare();const [faceReady]=await Promise.all([renderer.prepareFaces(),...Object.values(profile).map(fit=>renderer.prepareBody(bodyModId(fit)))]);
 for(const id of BODY_MODS.ids)$('bodyMod').add(new Option(BODY_MODS.catalog[id].name,id));$('bodyMod').disabled=false;
 const lifetime=new AbortController(),clock=createSceneClock();let playing=false,start=0,nextDraw=0;const previewFps=sceneFps('armory',loadSettings().frameRate??(loadSettings().preset==='high'?60:loadSettings().preset==='saver'?20:30));
 const outfit=()=>profile[role];
 const facial=()=>FACE_SLOTS.includes(slot);
 const selected=()=>facial()?outfit().face?.[slot]||'':outfit()[slot];
 const selectedItem=id=>facial()?faceItem(id):armoryItem(id);
 const offset=()=>facial()?faceOffset(outfit(),slot):outfitOffset(outfit(),slot);
 const cycleRows=[...root.querySelectorAll('[data-cycle-slot]')];
 const slotItems=key=>{const items=(FACE_SLOTS.includes(key)?FACE_ITEMS:ARMORY.items).filter(x=>x.slot===key);if(key!=='armor')items.unshift({id:'',name:key==='eyes'?'Classic eyes':key==='hair'?'Bald':'None'});return items;};
 const slotValue=key=>FACE_SLOTS.includes(key)?outfit().face?.[key]||'':outfit()[key];
 function updateCycles(){for(const row of cycleRows){const key=row.dataset.cycleSlot,body=key==='body',items=body?BODY_MODS.ids.map(id=>({id,name:BODY_MODS.catalog[id].name})):slotItems(key),value=body?bodyModId(outfit()):slotValue(key);const name=items.find(x=>x.id===value)?.name||'None';row.querySelector('output').textContent=name;row.querySelector('output').title=name;row.querySelector('[data-cycle-select]').setAttribute('aria-pressed',String(!body&&slot===key));for(const b of row.querySelectorAll('[data-cycle-step]'))b.disabled=body?$('bodyMod').disabled:FACE_SLOTS.includes(key)&&!faceReady;}}
 function selectSlot(key){if(key===slot)return;slot=key;$('gearSearch').value='';gearPage=0;gear();updateCycles();}
 for(const row of cycleRows){const key=row.dataset.cycleSlot;row.querySelector('[data-cycle-select]').onclick=()=>{if(key!=='body')selectSlot(key);};for(const b of row.querySelectorAll('[data-cycle-step]'))b.onclick=()=>{const step=Number(b.dataset.cycleStep);if(key==='body'){const ids=BODY_MODS.ids,i=ids.indexOf(bodyModId(outfit()));$('bodyMod').value=ids[(i+step+ids.length)%ids.length];$('bodyMod').onchange();updateCycles();return;}selectSlot(key);const items=slotItems(key),i=items.findIndex(x=>x.id===slotValue(key));if(items.length)choose(items[(i+step+items.length)%items.length].id);};}
 function setFace(patch){const current=outfit(),scales={...current.scales};if(Object.hasOwn(patch,'id')&&patch.id!==selected())delete scales[slot];profile[role]=normalizeOutfit({...current,scales,face:updateFace(current,slot,patch)});}
 function moveSelected(dx,dy,reset=false){if(facial()){const [x,y]=offset();setFace({offset:reset?[0,0]:[x+dx,y+dy]});}else profile[role]=nudgeOutfit(outfit(),slot,dx,dy,{reset});}
 function updatePersonal(){const visible=facial();$('personalColorPanel').hidden=!visible;if(visible){$('personalColorLabel').textContent=({hair:'Hair color',eyes:'Iris color',mouth:'Mouth color',beard:'Facial hair color'})[slot];const natural=isNaturalHairSlot(slot),current=faceColor(outfit(),slot);$('personalColor').hidden=natural;$('personalColor').value=current;$('personalColor').disabled=!faceReady||natural;$('naturalColorCycle').hidden=!natural;if(natural){const swatch=naturalHairColor(current);$('naturalColorName').textContent=swatch.name;$('naturalColorSwatch').style.backgroundColor=swatch.color;}for(const id of ['naturalColorPrev','naturalColorNext'])$(id).disabled=!faceReady||!natural;$('faceNote').textContent=bodyModId(outfit())!=='default'?'This body style has an authored face. Your selections are retained for Classic.':!faceReady?'Facial artwork unavailable.':'Personal colors are independent of team colors. Full headwear can cover hair and facial features.';}}
 function persist(){try{return saveArmoryProfile(localStorage,profile);}catch{return false;}}
 function render(pose){
  const sample=performanceTelemetry.enabled?performanceTelemetry.begin({scene:'armory',active:playing,preset:'legacy',fps:previewFps,canvas,estimate:()=>{const c=renderer.cacheSizes();return c.frames*128*144*4+c.teams*(3*384*384+576*240)*4;}}):null;
  resizeBacking(canvas,264,280);
  clearSurface(ctx);ctx.save();ctx.translate(12,25);
  try{renderer.draw(ctx,outfit(),color,pose==='idle'?sampleArmoryClip(role+'Idle',0):pose,{coin:true,type:role});}finally{ctx.restore();if(sample)performanceTelemetry.finish(sample);onDraw();}
 }
 function stop(){playing=false;clock.cancel();$('play').textContent='Play clip';onPlaybackChange();}
 function portraits(){
  for(const b of roles){const type=b.dataset.art,art=renderer.frame(profile[type],color,sampleArmoryClip(type+'Idle',0),type);if(art)b.style.setProperty('--portrait-'+type,'url("'+art.toDataURL('image/png')+'")');b.setAttribute('aria-pressed',String(type===role));}
 }
 const favoriteKey='autobattler.armory.favorites.v1';
 const knownFavorites=new Set([...ARMORY.items,...FACE_ITEMS].map(item=>item.slot+':'+item.id));
 let favorites=new Set();
 try{const saved=JSON.parse(localStorage.getItem(favoriteKey)||'[]');if(Array.isArray(saved))favorites=new Set(saved.filter(id=>knownFavorites.has(id)));}catch{}
 const favoriteId=id=>slot+':'+id;
 let gearPage=0;
 const wideCatalog=globalThis.matchMedia?.('(min-width:1200px)');
 const narrowCatalog=globalThis.matchMedia?.('(max-width:350px)');
 function filterGear(resetPage=false){
  if(resetPage)gearPage=0;
  const query=$('gearSearch').value.trim().toLowerCase(),only=$('favoritesOnly').getAttribute('aria-pressed')==='true';
  const tiles=Array.from($('gear').children),matches=[];
  for(const b of tiles){const liked=favorites.has(favoriteId(b.dataset.item));b.classList.toggle('is-favorite',liked);b.hidden=!!(query&&!b.dataset.name.includes(query)||only&&!liked);if(!b.hidden)matches.push(b);}
  const pageSize=wideCatalog?.matches?6:narrowCatalog?.matches?3:4;
  const pageCount=Math.max(1,Math.ceil(matches.length/pageSize));
  gearPage=Math.min(Math.max(0,gearPage),pageCount-1);
  for(const [i,b] of matches.entries())b.hidden=i<gearPage*pageSize||i>=(gearPage+1)*pageSize;
  $('gearCount').textContent=matches.length+' of '+tiles.length+' pieces';$('gearEmpty').hidden=matches.length!==0;
  $('gearPages').hidden=pageCount<=1;
  $('gearPageLabel').textContent=(gearPage+1)+' / '+pageCount;
  $('gearPrev').disabled=gearPage===0;$('gearNext').disabled=gearPage+1>=pageCount;
 }
 function markGear(){
  for(const b of $('gear').children)b.setAttribute('aria-pressed',String(b.dataset.item===selected()));
  const id=selected(),liked=!!id&&favorites.has(favoriteId(id)),star=$('favoritePiece');star.disabled=!id;star.setAttribute('aria-pressed',String(liked));star.textContent=liked?'★ Favorited':'☆ Favorite equipped';filterGear();
 }
 const nudgeButtons=[...root.querySelectorAll('[data-nudge]')],adjustSlot=$('adjustSlot');
 if(adjustSlot){
  for(const o of adjustSlot.options)o.disabled=FACE_SLOTS.includes(o.value)&&!faceReady;
  adjustSlot.onchange=()=>selectSlot(adjustSlot.value);
  for(const b of root.querySelectorAll('[data-adjust-step]'))b.onclick=()=>{
   const slots=[...adjustSlot.options].filter(o=>!o.disabled),i=slots.findIndex(o=>o.value===slot);
   if(slots.length)selectSlot(slots[(i+Number(b.dataset.adjustStep)+slots.length)%slots.length].value);
  };
 }
 function updateNudge(){const id=selected(),p=offset();if(adjustSlot){adjustSlot.value=slot;const label=$('adjustSlotLabel');if(label)label.textContent=adjustSlot.selectedOptions[0]?.textContent||slot;}$('nudgeName').textContent=id?selectedItem(id).name:slot==='head'&&armoryItem(outfit().outer)?.occupies.includes('head')?'Hood mantle · select Outerwear':'No piece equipped';$('nudgeValue').textContent='X '+(p[0]>0?'+':'')+p[0]+' · Y '+(p[1]>0?'+':'')+p[1];for(const b of nudgeButtons){const [dx,dy]=b.dataset.nudge.split(',').map(Number);b.disabled=!id||dx<0&&p[0]<=-ARMORY_NUDGE_LIMIT||dx>0&&p[0]>=ARMORY_NUDGE_LIMIT||dy<0&&p[1]<=-ARMORY_NUDGE_LIMIT||dy>0&&p[1]>=ARMORY_NUDGE_LIMIT;}$('nudgeReset').disabled=!id||!(p[0]||p[1]);const percent=pieceScale(outfit(),slot);$('pieceScaleValue').textContent=percent+'%';$('pieceScaleDown').disabled=!id||percent<=PIECE_SCALE_MIN;$('pieceScaleUp').disabled=!id||percent>=PIECE_SCALE_MAX;}
 const weapons=[...root.querySelectorAll('[data-weapon]')];
 function updateWeapons(){$('rangedEquipment').hidden=role!=='ranged';for(const b of weapons)b.setAttribute('aria-pressed',String(b.dataset.weapon===armoryRangedWeapon(outfit())));}
 function updateSkin(){const classic=bodyModId(outfit())==='default',tone=skinToneFor(outfit());$('skinTonePanel').hidden=!classic;$('skinToneName').textContent=tone.name;$('skinToneSwatch').style.backgroundColor=tone.color;for(const id of ['skinTonePrev','skinToneNext'])$(id).disabled=!classic;}
 function draw(save=false){
  render($('pose').value);portraits();markGear();updateNudge();updateWeapons();updatePersonal();updateSkin();updateEmotes();$('bodyMod').value=bodyModId(outfit());updateCycles();
  const combined=armoryItem(outfit().outer)?.occupies.includes('head');
  const saved=!save||persist();
  status.textContent=!saved?'Changes could not be saved on this device.':combined?'Hood mantle replaces separate headwear.':'Outfit saved on this device.';
 }
 function choose(id){
  stop();if(facial())setFace({id});else profile[role]=equipArmoryItem(outfit(),slot,id);draw(true);
 }
 function gear(){
  $('gear').replaceChildren();
  const items=slotItems(slot);
  for(const item of items){
   const b=document.createElement('button');b.type='button';b.className='choice armory-item';b.dataset.item=item.id;b.dataset.name=item.name.toLowerCase();
   const art=facial()?renderer.faceThumbnail(item.id,outfit()):renderer.thumbnail(item.id,color);if(art){art.setAttribute('aria-hidden','true');b.append(art);}else{const empty=document.createElement('span');empty.className='armory-empty';empty.textContent='—';b.append(empty);}
   const title=document.createElement('span');title.textContent=item.name;b.append(title);b.onclick=()=>choose(item.id);$('gear').append(b);
  }
  for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.slot===slot));markGear();updateNudge();updatePersonal();
 }
 function updateEmotes(){
  const choices=$('emoteChoices'),group=$('emoteCategory').value;choices.replaceChildren();
  for(const id of EMOTE_GROUPS[group]){
   const row=document.createElement('div');row.className='armory-personal-row';
   const check=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=equippedEmotes(outfit(),group).includes(id);input.dataset.emote=id;
   input.onchange=()=>{profile[role]=normalizeOutfit(toggleEmote(outfit(),group,id));persist();};
   check.append(input,document.createTextNode(' '+EMOTE_NAMES[id]));
   const preview=document.createElement('button');preview.type='button';preview.className='secondary';preview.textContent='Preview';preview.dataset.previewEmote=id;
   preview.onclick=()=>{stop();$('clip').value=role+'Emote:'+id;root.querySelector('.armory-motion').open=true;$('play').click();if(!desktop?.matches)$('preview').scrollIntoView({block:'center',behavior:'instant'});};
   row.append(check,preview);choices.append(row);
  }
 }
 $('emoteCategory').onchange=updateEmotes;
 function clips(){
  $('clip').replaceChildren();for(const [key,label] of [[role+'Idle','Idle'],[role+'Walk','Walk'],[role+'Attack','Full attack'],...Object.keys(ARMORY_CLIPS).filter(k=>k.startsWith(role+'Attack')&&/\d$/.test(k)).map(k=>[k,'Alternate '+k.slice(-1)]),...ARMORY_MOVEMENT_ATTACKS.map(ability=>[role+'MobilityAttack:'+ability,ARMORY_MOBILITY_LABELS[ability]+' → attack']),[role+'Windup','Anticipation'],[role+'Recovery','Release & recovery'],...Object.entries(ARMORY_MOBILITY_LABELS).map(([ability,label])=>[role+'Mobility:'+ability,label]),...Object.entries(EMOTE_NAMES).map(([id,label])=>[role+'Emote:'+id,label])])$('clip').add(new Option(label,key));
  $('scrub').value='0';$('pose').value='idle';
 }
 for(const b of roles){b.disabled=false;b.onclick=()=>{stop();role=b.dataset.art;clips();gear();draw();};}
 for(const b of tabs){if(FACE_SLOTS.includes(b.dataset.slot))b.disabled=!faceReady;b.onclick=()=>{selectSlot(b.dataset.slot);gear();updateCycles();};}
 $('gearSearch').disabled=$('favoritesOnly').disabled=false;
 $('gearSearch').oninput=()=>filterGear(true);
 $('gearPrev').onclick=()=>{gearPage--;filterGear();};
 $('gearNext').onclick=()=>{gearPage++;filterGear();};
 for(const media of [wideCatalog,narrowCatalog])media?.addEventListener?.('change',()=>filterGear(true),{signal:lifetime.signal});
 $('favoritesOnly').onclick=()=>{const b=$('favoritesOnly');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));filterGear(true);};
 $('favoritePiece').onclick=()=>{const id=selected();if(!id||!knownFavorites.has(favoriteId(id)))return;const key=favoriteId(id);if(favorites.has(key))favorites.delete(key);else favorites.add(key);try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites]));}catch{status.textContent='Favorites could not be saved on this device.';}markGear();};
 for(const [id,step] of [['naturalColorPrev',-1],['naturalColorNext',1]])$(id).onclick=()=>{if(!isNaturalHairSlot(slot)||!faceReady)return;stop();setFace({color:cycleHairColor(faceColor(outfit(),slot),step).color});gear();draw(true);};
 $('personalColor').oninput=()=>{stop();if(facial()&&!isNaturalHairSlot(slot)){setFace({color:$('personalColor').value});draw(true);}};
 $('personalColor').onchange=()=>{if(facial())gear();};
 for(const b of swatches){b.style.setProperty('--swatch',b.dataset.color);b.onclick=()=>{stop();color=b.dataset.color;for(const s of swatches)s.setAttribute('aria-pressed',String(s===b));gear();draw();};}
 for(const [id,step] of [['skinTonePrev',-1],['skinToneNext',1]])$(id).onclick=()=>{if(bodyModId(outfit())!=='default')return;stop();profile[role]=setSkinTone(outfit(),cycleSkinTone(outfit(),step).id);draw(true);};
 let bodyRequest=0;
 $('bodyMod').onchange=async()=>{const id=$('bodyMod').value,chosenRole=role,request=++bodyRequest;stop();$('bodyMod').disabled=true;const ok=await renderer.prepareBody(id);$('bodyMod').disabled=false;updateCycles();if(request!==bodyRequest)return;if(ok){profile[chosenRole]=setArmoryBody(profile[chosenRole],id);draw(true);}else{$('bodyMod').value=bodyModId(outfit());status.textContent='Body artwork unavailable; existing outfit retained.';}};
 for(const b of weapons)b.onclick=()=>{stop();profile[role]=setArmoryWeapon(outfit(),b.dataset.weapon);draw(true);};
 for(const b of nudgeButtons)b.onclick=()=>{stop();const step=Number($('nudgeStep').value)===4?4:1,[dx,dy]=b.dataset.nudge.split(',').map(Number);moveSelected(dx*step,dy*step);draw(true);};
 for(const [id,step] of [['pieceScaleDown',-1],['pieceScaleUp',1]])$(id).onclick=()=>{if(!selected())return;stop();profile[role]=setPieceScale(outfit(),slot,pieceScale(outfit(),slot)+step*PIECE_SCALE_STEP);draw(true);};
 $('nudgeReset').onclick=()=>{stop();moveSelected(0,0,true);draw(true);};
 $('pose').onchange=()=>{stop();draw();};
 function tick(now){if(!playing)return;if(now<nextDraw-1){if(!external)clock.schedule(tick,{active:playing,visible:!document.hidden,fps:previewFps,sleep:true});return;}nextDraw=now+1000/previewFps;const emote=$('clip').value.split('Emote:')[1],group=Object.keys(EMOTE_GROUPS).find(g=>EMOTE_GROUPS[g].includes(emote));const duration=group?EMOTE_SECONDS[group]*1000:$('clip').value.endsWith('Walk')?950:(/Attack\d*$/.test($('clip').value)||$('clip').value.includes('MobilityAttack:'))?1600:$('clip').value.includes('Mobility:')?850:1100;const t=((now-start)/duration)%1;render(sampleArmoryClip($('clip').value,t));$('scrub').value=String(Math.round(t*100));if(!external)clock.schedule(tick,{active:playing,visible:!document.hidden,fps:previewFps,sleep:true});}
 $('play').disabled=$('scrub').disabled=$('clip').disabled=false;
 $('play').onclick=()=>{if(playing){stop();return;}playing=true;start=performance.now();nextDraw=0;$('play').textContent='Pause clip';if(external)onPlaybackChange();else clock.schedule(tick,{active:playing,visible:!document.hidden,fps:previewFps,sleep:true});};
 $('scrub').oninput=()=>{stop();render(sampleArmoryClip($('clip').value,Number($('scrub').value)/100));};
 $('clip').onchange=()=>{stop();$('scrub').value='0';render(sampleArmoryClip($('clip').value,0));};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();},{signal:lifetime.signal});
 $('armoryArenas')?.addEventListener('click',stop);
 $('equip').disabled=false;$('equip').onclick=()=>{stop();if(!persist()){status.textContent='Changes could not be saved on this device.';return;}saveSettings({...loadSettings(),theme:'standees'});onExit();};
 $('random').disabled=$('reset').disabled=false;
 $('random').onclick=()=>{stop();profile[role]=normalizeOutfit({...Object.fromEntries(groups.map(g=>{const choices=ARMORY.items.filter(x=>x.slot===g);return [g,choices[Math.floor(Math.random()*choices.length)].id];})),weapon:outfit().weapon,bodyMod:outfit().bodyMod,face:outfit().face,skinTone:outfit().skinTone,emotes:outfit().emotes});gear();draw(true);};
 $('reset').onclick=()=>{stop();profile[role]={...STARTER_OUTFITS[role]};gear();draw(true);};
 clips();gear();draw(false);
 return {frame:tick,draw:()=>render($('pose').value),get targetFps(){return previewFps;},get playing(){return playing;},dispose(){lifetime.abort();bodyRequest++;stop();}};
}
if(typeof document!=='undefined'&&document.querySelector('.armory-page')){const heartbeat=()=>{if(!document.hidden)fetch('./health',{cache:'no-store',signal:AbortSignal.timeout(5000)}).catch(()=>{});};import('./guest-client.js?v=2026-12-12-champions-rewards-611').then(m=>m.loadGuest()).then(heartbeat).catch(()=>{});setInterval(heartbeat,30000);document.addEventListener('visibilitychange',heartbeat);}
if(typeof document!=='undefined'&&document.querySelector('.armory-page'))startArmory().catch(e=>{document.getElementById('status').textContent=e.message;});
