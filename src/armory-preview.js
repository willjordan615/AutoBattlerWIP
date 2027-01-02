import {fixedWeaponFit,weaponSlotItems,estimateArmoryBytes} from './armory-weapon-controls.js?v=b3-626';
import {primaryWeapon,weaponSkinId,equipWeaponCosmetic} from './armory-weapon-cosmetics.js?v=b3-626';
import {createShop} from './armory-shop.js?v=phase5-crowns-629';
import {bindArmoryVoice} from './browser-armory-voice.js?v=voice-menu-641';
import {createArmoryCatalogBrowser} from './armory-catalog-browser.js?v=portrait-fit-644';
import {sceneFps,createSceneClock} from './browser/resource-governor.js?v=2026-12-20-population-rate-6122';
import {performanceTelemetry} from './browser/performance-telemetry.js?v=extraction-broadcast-637';
import {resizeBacking,clearSurface} from './browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {skinToneFor,cycleSkinTone} from './armory-skin-tones.js?v=2026-12-20-population-rate-6122';
import {pieceScale,PIECE_SCALE_MIN,PIECE_SCALE_MAX,PIECE_SCALE_STEP} from './armory-piece-scale.js?v=2026-12-20-population-rate-6122';
import {FACE_SLOTS,FACE_ITEMS,faceItem,faceColor,faceOffset,updateFace,isNaturalHairSlot,naturalHairColor,cycleHairColor} from './armory-face-data.js?v=portrait-fit-644';
import {BODY_MODS,bodyModId} from './armory-body-mods.js?v=b3-627';
import {loadSettings,saveSettings} from './performance-settings.js?v=2026-12-20-population-rate-6122';
import {ARMORY} from './armory-data.js?v=portrait-fit-644';
import {ARMORY_GROUPS as groups,normalizeOutfit,armoryItem,STARTER_OUTFITS,defaultArmoryProfile,readArmoryProfile,saveArmoryProfile,outfitOffset,nudgeOutfit,equipArmoryItem,ARMORY_NUDGE_LIMIT,armoryRangedWeapon,setArmoryWeapon,setArmoryBody,setPieceScale,setSkinTone} from './armory-outfit.js?v=portrait-fit-644';
import {createArmoryRenderer} from './armory-renderer.js?v=portrait-fit-644';
import {ARMORY_CLIPS,sampleArmoryClip,ARMORY_MOBILITY_LABELS,ARMORY_MOVEMENT_ATTACKS} from './character-motion.js?v=b3-621';
import {EMOTE_GROUPS,EMOTE_NAMES,EMOTE_SECONDS,equippedEmotes,toggleEmote} from './armory-emotes.js?v=2026-12-20-population-rate-6122';
export {DEFAULT_OUTFIT,normalizeOutfit,tintPixels} from './armory-renderer.js?v=portrait-fit-644';
export async function startArmory({root=document,sharedRenderer=null,onExit=()=>{location.href='./';},external=false,onPlaybackChange=()=>{},onDraw=()=>{}}={}){
 const $=id=>root.querySelector('#'+id),status=$('status'),canvas=$('preview'),ctx=canvas.getContext('2d');
 const desktop=globalThis.matchMedia?.('(min-width:960px)');
 const roles=[...root.querySelectorAll('.armory-roles button')],tabs=[...root.querySelectorAll('.armory-tabs button[data-slot]')],tintPicker=$('teamTint'),autoTint=$('autoTint');
 let profile=defaultArmoryProfile(),role='bruiser',slot='head',color='#64b3ff';
 try{profile=readArmoryProfile(localStorage)||profile;}catch{}
 function syncTint(){color=profile.tint||'#64b3ff';tintPicker.value=color;autoTint.setAttribute('aria-pressed',String(!profile.tint));}
 syncTint();
 const renderer=sharedRenderer||createArmoryRenderer();await renderer.prepare();const [faceReady]=await Promise.all([renderer.prepareFaces(),renderer.prepareExpansion(),renderer.prepareWeapons(),...['bruiser','rogue','ranged'].map(type=>renderer.prepareBody(bodyModId(profile[type])))]);
 for(const id of BODY_MODS.ids)$('bodyMod').add(new Option(BODY_MODS.catalog[id].name,id));$('bodyMod').disabled=false;
 const lifetime=new AbortController(),clock=createSceneClock();let playing=false,start=0,nextDraw=0;const previewFps=sceneFps('armory',loadSettings().frameRate??(loadSettings().preset==='high'?60:loadSettings().preset==='saver'?20:30));
 const voiceStyle=bindArmoryVoice(root,()=>role);
 const outfit=()=>profile[role];
 const facial=()=>FACE_SLOTS.includes(slot);
 const heldSlot=key=>key==='weapon'||key==='shield',held=()=>heldSlot(slot),kindForSlot=key=>key==='shield'?'shield':primaryWeapon(role,outfit());
 const selected=()=>slotValue(slot);
 const selectedItem=id=>facial()?faceItem(id):armoryItem(id);
 const offset=()=>facial()?faceOffset(outfit(),slot):outfitOffset(outfit(),slot);
 const cycleRows=[...root.querySelectorAll('[data-cycle-slot]')];
 const slotItems=key=>{if(heldSlot(key))return weaponSlotItems(kindForSlot(key));const items=(FACE_SLOTS.includes(key)?FACE_ITEMS:ARMORY.items).filter(x=>x.slot===key);if(key!=='armor')items.unshift({id:'',name:key==='eyes'?'Classic eyes':key==='hair'?'Bald':'None'});return items;};
 const slotValue=key=>heldSlot(key)?weaponSkinId(outfit(),kindForSlot(key)):FACE_SLOTS.includes(key)?outfit().face?.[key]||'':outfit()[key];
 function updateCycles(){for(const row of cycleRows){const key=row.dataset.cycleSlot;row.hidden=key==='shield'&&role!=='bruiser';const body=key==='body',items=body?BODY_MODS.ids.map(id=>({id,name:BODY_MODS.catalog[id].name})):slotItems(key),value=body?bodyModId(outfit()):slotValue(key);const name=shop.price(value)+(items.find(x=>x.id===value)?.name||'None');row.querySelector('output').textContent=name;row.querySelector('output').title=name;row.querySelector('[data-cycle-select]').setAttribute('aria-pressed',String(!body&&slot===key));for(const b of row.querySelectorAll('[data-cycle-step]'))b.disabled=body?$('bodyMod').disabled:FACE_SLOTS.includes(key)&&!faceReady;}}
 function selectSlot(key){if(key===slot||key==='shield'&&role!=='bruiser')return;slot=key;$('gearSearch').value='';catalogBrowser.resetPage();gear();updateCycles();}
 for(const row of cycleRows){const key=row.dataset.cycleSlot;row.querySelector('[data-cycle-select]').onclick=()=>{if(key!=='body')selectSlot(key);};for(const b of row.querySelectorAll('[data-cycle-step]'))b.onclick=()=>{const step=Number(b.dataset.cycleStep);if(key==='body'){const ids=BODY_MODS.ids,i=ids.indexOf(bodyModId(outfit()));$('bodyMod').value=ids[(i+step+ids.length)%ids.length];$('bodyMod').onchange();updateCycles();return;}selectSlot(key);const items=slotItems(key),i=items.findIndex(x=>x.id===slotValue(key));if(items.length)choose(items[(i+step+items.length)%items.length].id);};}
 function setFace(patch){const current=outfit(),scales={...current.scales};if(Object.hasOwn(patch,'id')&&patch.id!==selected())delete scales[slot];profile[role]=normalizeOutfit({...current,scales,face:updateFace(current,slot,patch)});}
 function moveSelected(dx,dy,reset=false){if(held())return;if(facial()){const [x,y]=offset();setFace({offset:reset?[0,0]:[x+dx,y+dy]});}else profile[role]=nudgeOutfit(outfit(),slot,dx,dy,{reset});}
 function updatePersonal(){const visible=facial();$('personalColorPanel').hidden=!visible;if(visible){$('personalColorLabel').textContent=({hair:'Hair color',eyes:'Iris color',mouth:'Mouth color',beard:'Facial hair color'})[slot];const natural=isNaturalHairSlot(slot),current=faceColor(outfit(),slot);$('personalColor').hidden=natural;$('personalColor').value=current;$('personalColor').disabled=!faceReady||natural;$('naturalColorCycle').hidden=!natural;if(natural){const swatch=naturalHairColor(current);$('naturalColorName').textContent=swatch.name;$('naturalColorSwatch').style.backgroundColor=swatch.color;}for(const id of ['naturalColorPrev','naturalColorNext'])$(id).disabled=!faceReady||!natural;$('faceNote').textContent=bodyModId(outfit())!=='default'?'This body style has an authored face. Your selections are retained for Classic.':!faceReady?'Facial artwork unavailable.':'Personal colors are independent of team colors. Full headwear can cover hair and facial features.';}}
 function render(pose){
  const sample=performanceTelemetry.enabled?performanceTelemetry.begin({scene:'armory',active:playing,preset:'legacy',fps:previewFps,canvas,estimate:()=>estimateArmoryBytes(renderer)}):null;
  resizeBacking(canvas,264,280);
  clearSurface(ctx);ctx.save();ctx.translate(12,25);
  try{renderer.draw(ctx,outfit(),color,pose==='idle'?sampleArmoryClip(role+'Idle',0):pose,{coin:true,type:role});}finally{ctx.restore();if(sample)performanceTelemetry.finish(sample);onDraw();}
 }
 function stop(){voiceStyle.stop();playing=false;clock.cancel();$('play').textContent='Play clip';onPlaybackChange();}
 function portraits(){
  for(const b of roles){const type=b.dataset.art,art=renderer.frame(profile[type],color,sampleArmoryClip(type+'Idle',0),type);if(art)b.style.setProperty('--portrait-'+type,'url("'+art.toDataURL('image/png')+'")');b.setAttribute('aria-pressed',String(type===role));}
 }
 const catalogBrowser=createArmoryCatalogBrowser({$,getSlot:()=>slot,selected,lifetime,onFailure:()=>{status.textContent='Favorites could not be saved on this device.';}});
 const {markGear}=catalogBrowser;
 const nudgeButtons=[...root.querySelectorAll('[data-nudge]')],adjustSlot=$('adjustSlot');
 if(adjustSlot){
  for(const o of adjustSlot.options)o.disabled=FACE_SLOTS.includes(o.value)&&!faceReady;
  adjustSlot.onchange=()=>selectSlot(adjustSlot.value);
  for(const b of root.querySelectorAll('[data-adjust-step]'))b.onclick=()=>{
   const slots=[...adjustSlot.options].filter(o=>!o.disabled),i=slots.findIndex(o=>o.value===slot);
   if(slots.length)selectSlot(slots[(i+Number(b.dataset.adjustStep)+slots.length)%slots.length].value);
  };
 }
 function updateNudge(){if(held()){fixedWeaponFit($,adjustSlot,nudgeButtons,kindForSlot(slot),selectedItem(selected())?.name);return;}const id=selected(),p=offset();if(adjustSlot){adjustSlot.value=slot;const label=$('adjustSlotLabel');if(label)label.textContent=adjustSlot.selectedOptions[0]?.textContent||slot;}$('nudgeName').textContent=id?selectedItem(id).name:slot==='head'&&armoryItem(outfit().outer)?.occupies.includes('head')?'Hood mantle · select Outerwear':'No piece equipped';$('nudgeValue').textContent='X '+(p[0]>0?'+':'')+p[0]+' · Y '+(p[1]>0?'+':'')+p[1];for(const b of nudgeButtons){const [dx,dy]=b.dataset.nudge.split(',').map(Number);b.disabled=!id||dx<0&&p[0]<=-ARMORY_NUDGE_LIMIT||dx>0&&p[0]>=ARMORY_NUDGE_LIMIT||dy<0&&p[1]<=-ARMORY_NUDGE_LIMIT||dy>0&&p[1]>=ARMORY_NUDGE_LIMIT;}$('nudgeReset').disabled=!id||!(p[0]||p[1]);const percent=pieceScale(outfit(),slot);$('pieceScaleValue').textContent=percent+'%';$('pieceScaleDown').disabled=!id||percent<=PIECE_SCALE_MIN;$('pieceScaleUp').disabled=!id||percent>=PIECE_SCALE_MAX;}
 const weapons=[...root.querySelectorAll('[data-weapon]')];
 function updateWeapons(){for(const b of tabs)if(b.dataset.slot==='shield')b.hidden=role!=='bruiser';$('rangedEquipment').hidden=role!=='ranged';for(const b of weapons)b.setAttribute('aria-pressed',String(b.dataset.weapon===armoryRangedWeapon(outfit())));}
 function updateSkin(){const classic=bodyModId(outfit())==='default',tone=skinToneFor(outfit());$('skinTonePanel').hidden=!classic;$('skinToneName').textContent=tone.name;$('skinToneSwatch').style.backgroundColor=tone.color;for(const id of ['skinTonePrev','skinToneNext'])$(id).disabled=!classic;}
 function draw(){
  render($('pose').value);portraits();markGear();updateNudge();updateWeapons();updatePersonal();updateSkin();updateEmotes();$('bodyMod').value=bodyModId(outfit());updateCycles();voiceStyle.update();
  shop.update();
 }
 function choose(id){
  if(held()&&id&&!renderer.weaponReady(id)){status.textContent='Weapon art unavailable.';return;}
  if(!held()&&!facial()&&armoryItem(id)?.page&&!renderer.expansionReady(slot,armoryItem(id).page)){status.textContent='Artwork unavailable; outfit retained.';return;}
  stop();if(facial())setFace({id});else profile[role]=held()?normalizeOutfit(equipWeaponCosmetic(outfit(),kindForSlot(slot),id)):equipArmoryItem(outfit(),slot,id);draw();
 }
 function gear(){
  $('gear').replaceChildren();
  const items=slotItems(slot);
  for(const item of items){
   const b=document.createElement('button');b.type='button';b.className='choice armory-item';b.dataset.item=item.id;b.dataset.name=[item.name,item.collection,item.rarity].filter(Boolean).join(' ').toLowerCase();if(item.page&&(held()?!renderer.weaponReady(item.id):!renderer.expansionReady(slot,item.page)))b.disabled=true;
   const art=facial()?renderer.faceThumbnail(item.id,outfit()):renderer.thumbnail(item.id,color);if(art){art.setAttribute('aria-hidden','true');b.append(art);}else{const empty=document.createElement('span');empty.className='armory-empty';empty.textContent='—';b.append(empty);}
   const title=document.createElement('span');title.textContent=shop.price(item.id)+item.name;b.append(title);b.onclick=()=>choose(item.id);$('gear').append(b);
  }
  for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.slot===slot));markGear();updateNudge();updatePersonal();
 }
 function updateEmotes(){
  const choices=$('emoteChoices'),group=$('emoteCategory').value;choices.replaceChildren();
  for(const id of EMOTE_GROUPS[group]){
   const row=document.createElement('div');row.className='armory-personal-row';
   const check=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=equippedEmotes(outfit(),group).includes(id);input.dataset.emote=id;
   input.onchange=()=>{profile[role]=normalizeOutfit(toggleEmote(outfit(),group,id));shop.update();};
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
 for(const b of roles){b.disabled=false;b.onclick=()=>{stop();role=b.dataset.art;if(slot==='shield'&&role!=='bruiser')slot='weapon';clips();gear();draw();};}
 for(const b of tabs){if(FACE_SLOTS.includes(b.dataset.slot))b.disabled=!faceReady;b.onclick=()=>selectSlot(b.dataset.slot);}
 for(const [id,step] of [['naturalColorPrev',-1],['naturalColorNext',1]])$(id).onclick=()=>{if(!isNaturalHairSlot(slot)||!faceReady)return;stop();setFace({color:cycleHairColor(faceColor(outfit(),slot),step).color});gear();draw();};
 $('personalColor').oninput=()=>{stop();if(facial()&&!isNaturalHairSlot(slot)){setFace({color:$('personalColor').value});draw();}};
 $('personalColor').onchange=()=>{if(facial())gear();};
 tintPicker.oninput=()=>{stop();profile.tint=tintPicker.value;color=profile.tint;autoTint.setAttribute('aria-pressed','false');render($('pose').value);};
 tintPicker.onchange=()=>{syncTint();gear();draw();};
 autoTint.onclick=()=>{stop();delete profile.tint;syncTint();gear();draw();};
 for(const [id,step] of [['skinTonePrev',-1],['skinToneNext',1]])$(id).onclick=()=>{if(bodyModId(outfit())!=='default')return;stop();profile[role]=setSkinTone(outfit(),cycleSkinTone(outfit(),step).id);draw();};
 let bodyRequest=0;
 $('bodyMod').onchange=async()=>{const id=$('bodyMod').value,chosenRole=role,request=++bodyRequest;stop();$('bodyMod').disabled=true;const ok=await renderer.prepareBody(id);$('bodyMod').disabled=false;updateCycles();if(request!==bodyRequest)return;if(ok){profile[chosenRole]=setArmoryBody(profile[chosenRole],id);draw();}else{$('bodyMod').value=bodyModId(outfit());status.textContent='Body artwork unavailable; existing outfit retained.';}};
 for(const b of weapons)b.onclick=()=>{stop();profile[role]=setArmoryWeapon(outfit(),b.dataset.weapon);if(held())gear();draw();};
 for(const b of nudgeButtons)b.onclick=()=>{stop();const step=Number($('nudgeStep').value)===4?4:1,[dx,dy]=b.dataset.nudge.split(',').map(Number);moveSelected(dx*step,dy*step);draw();};
 for(const [id,step] of [['pieceScaleDown',-1],['pieceScaleUp',1]])$(id).onclick=()=>{if(!selected()||held())return;stop();profile[role]=setPieceScale(outfit(),slot,pieceScale(outfit(),slot)+step*PIECE_SCALE_STEP);draw();};
 $('nudgeReset').onclick=()=>{stop();moveSelected(0,0,true);draw();};
 $('pose').onchange=()=>{stop();draw();};
 function tick(now){if(!playing)return;if(now<nextDraw-1){if(!external)clock.schedule(tick,{active:playing,visible:!document.hidden,fps:previewFps,sleep:true});return;}nextDraw=now+1000/previewFps;const emote=$('clip').value.split('Emote:')[1],group=Object.keys(EMOTE_GROUPS).find(g=>EMOTE_GROUPS[g].includes(emote));const duration=group?EMOTE_SECONDS[group]*1000:$('clip').value.endsWith('Walk')?950:(/Attack\d*$/.test($('clip').value)||$('clip').value.includes('MobilityAttack:'))?1600:$('clip').value.includes('Mobility:')?850:1100;const t=((now-start)/duration)%1;render(sampleArmoryClip($('clip').value,t));$('scrub').value=String(Math.round(t*100));if(!external)clock.schedule(tick,{active:playing,visible:!document.hidden,fps:previewFps,sleep:true});}
 $('play').disabled=$('scrub').disabled=$('clip').disabled=false;
 $('play').onclick=()=>{if(playing){stop();return;}playing=true;start=performance.now();nextDraw=0;$('play').textContent='Pause clip';if(external)onPlaybackChange();else clock.schedule(tick,{active:playing,visible:!document.hidden,fps:previewFps,sleep:true});};
 $('scrub').oninput=()=>{stop();render(sampleArmoryClip($('clip').value,Number($('scrub').value)/100));};
 $('clip').onchange=()=>{stop();$('scrub').value='0';render(sampleArmoryClip($('clip').value,0));};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();},{signal:lifetime.signal});
 $('armoryArenas')?.addEventListener('click',stop);
 const shop=createShop({$,getProfile:()=>profile,signal:lifetime.signal,
  restore(saved){
   if(saved)profile=saved;
   else try{profile=readArmoryProfile(localStorage)||defaultArmoryProfile();}catch{}
   syncTint();gear();draw();
   Promise.all(['bruiser','rogue','ranged'].map(type=>renderer.prepareBody(bodyModId(profile[type])))).then(()=>{if(!lifetime.signal.aborted)draw();}).catch(()=>{});
  },
  commit(saved,online){
   stop();let stored=false;
   try{stored=saveArmoryProfile(localStorage,saved);}catch{}
   if(!stored&&!online){status.textContent='Could not save on this device.';return;}
   saveSettings({...loadSettings(),theme:'standees'});onExit();
  }
 });
 $('random').disabled=$('reset').disabled=false;
 $('random').onclick=()=>{stop();profile[role]=normalizeOutfit({...Object.fromEntries(groups.map(g=>{const choices=ARMORY.items.filter(x=>x.slot===g&&(!x.page||renderer.expansionReady(g,x.page)));return [g,choices[Math.floor(Math.random()*choices.length)].id];})),weapon:outfit().weapon,weaponSkin:outfit().weaponSkin,shieldSkin:outfit().shieldSkin,bodyMod:outfit().bodyMod,face:outfit().face,skinTone:outfit().skinTone,emotes:outfit().emotes});gear();draw();};
 $('reset').onclick=()=>{stop();profile[role]={...STARTER_OUTFITS[role]};gear();draw();};
 clips();gear();draw();if(!external)shop.open();
 return {openShop:shop.open,frame:tick,draw:()=>render($('pose').value),get targetFps(){return previewFps;},get playing(){return playing;},dispose(){lifetime.abort();bodyRequest++;stop();}};
}
if(typeof document!=='undefined'&&document.querySelector('.armory-page')){const heartbeat=()=>{if(!document.hidden)fetch('./health',{cache:'no-store',signal:AbortSignal.timeout(5000)}).catch(()=>{});};import('./guest-client.js?v=2026-12-20-population-rate-6122').then(m=>m.loadGuest()).then(heartbeat).catch(()=>{});setInterval(heartbeat,30000);document.addEventListener('visibilitychange',heartbeat);}
if(typeof document!=='undefined'&&document.querySelector('.armory-page'))startArmory().catch(e=>{document.getElementById('status').textContent=e.message;});

