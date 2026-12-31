import {createExtractionGuide,guideLandmarks,drawGuideMarkers} from './training-guide.js?v=b12-626';
import {allowedDuringExit} from './exit-rules.js?v=gate30';
import {elapsedDay,daylightAt,paintDaylight} from './daylight.js?v=polish16i';
import {loadLandscapeArt} from './terrain-materials.js?v=bridge-kit5';
import {archetypeAt} from './archetypes.js?v=land1';
import {entrances} from './buildings.js?v=rooms1';
import {portraits,tint,markParties} from './diplomacy.js?v=mobile15d';
import {createLootVisual,lootCell} from './loot-visual.js?v=polish16i';
import {rallyFeedback,nearbyAction,discoveries,noticeController} from './field-feedback.js?v=mobile15g';
import {gatePresentation,sceneFeedback} from './scene-feedback.js?v=gate30';
import {drawGateMarker} from './scene-cues.js?v=gate30';
import {observeScene,paintLocalScene,updatePressure,updateLandmarks} from './scene-session.js?v=gate30';
import {mapCues,drawRallyPulse,drawThreatEdges} from './tactical-cues.js?v=mobile15e';
import {fieldPoint,screenPoint} from './field-input.js?v=mobile15';
import {fillWatchPosts} from './watch-posts.js?v=mobile15';
import {installDial} from './dial.js?v=mobile15c';
import {resolveOrderContext} from './order-context.js?v=mobile15g';
import {nearestOpen} from './orders.js?v=land1';
import {applySnapshot,connectWorld} from './shared.js?v=roster16';
import {drawRelics} from './relics.js?v=land1';
import {sources,shiftSeconds,shiftClock} from './heat.js?v=land1';
import {paintHeat} from './heat-overlay.js?v=wave16';
import {gateLabel,fighterGate} from './exit-feedback.js?v=gate30';
import {pack} from './loot.js?v=land1';
import {showLoot} from './loot-panel.js?v=gate30';
import {searchSites,knownSites,outdoorSites} from "./story-sites.js?v=land1";
import {encounterNames,prepareEventArt} from "./event-visual.js?v=roster1";
import {createFieldAudio,fieldMaterials,fieldCueTracker} from './field-audio.js?v=b910-audio';
import {createOrderVoice} from './order-voice.js?v=voice5';
import {createExtractionCombatAudio} from './combat-audio.js?v=b910-audio';
import {createAudioManager} from '../audio-manager.js?v=2026-12-20-population-rate-6122';
import {createBellCue} from "./event-bell.js?v=rooms1";
let bag,send,epoch,mapTime=0,worldEvents=[];
import {squadZoom,travelZoom,fieldSize,cameraBounds,mapFrame} from './viewport.js?v=land1';
import {resizeBacking} from '../browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {followCamera,nextFighter} from './follow.js?v=sweep1';
import {prepareOcclusion} from './occlusion.js?v=polish16i';
import {generateWorld,mapWidth,mapHeight} from './world.js?v=land1';
import {paint,X,Y,watchPostAt,markSearches,fillPlaces,prepareStoryArt} from './map.js?v=polish16i';
import {scale,landscape,deploy} from './travel.js?v=land1';
import {prepareCountry} from './countryside.js?v=polish16i';
import {concealed,spotted,visible} from './cover.js?v=land1';
import {encounter} from './undead.js?v=b3-621';
import {createLiveView} from './live-view.js?v=b3-621';
import {STEP,distance} from '../simulation.js?v=engine-360-r16';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
let guideStorage;try{guideStorage=globalThis.localStorage;}catch{}
const guide=createExtractionGuide(document,guideStorage);
const ground=canvas.cloneNode(),live=createLiveView(g),lootVisual=createLootVisual();
$('extractionGuide').closest('main').dataset.guideMotion=live.reducedMotion?'static':'normal';
// Share the ambient and combat output context on low-end phones.
let audioContext;
function fieldContext(){const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;return audioContext??=(Audio?new Audio():null);}
const combatAudio=createExtractionCombatAudio({manager:createAudioManager({createContext:fieldContext})});
const bell=createBellCue(),voice=createOrderVoice({onCommandFailure:()=>combatAudio.confirm()}),rally=rallyFeedback(),discovery=discoveries(),notice=noticeController($('fieldNotice'));
const fieldAudio=createFieldAudio({makeContext:fieldContext}),fieldCues=fieldCueTracker();
const scene=sceneFeedback(),enteredRooms=new Set();
let materials,gateView,searches=[],pressure=null;
let action=null,directive='Rally',pixelRatio=1,safeField;
const architecture={};
let landscapeArt=null;
const art=new Image(),detail=new Image(),harvest=new Image(),woodland=new Image();
let world,arena,country,battle,order,room,leaving,finished,watch,gate,lastReport;
const pending=[],camera=followCamera();
const selectors=Array.from($('health').children);
let lastWatch=null;
function selectMate(u){
 if(!u||u.hp<=0||finished)return;
 watch=u.id;
 if(atMap())zoom.value=squadZoom;
 draw();
}
function updateMates(){
 while(selectors.length<battle.team.length){
  const i=selectors.length,button=selectors[0].cloneNode(true);
  button.id='mate'+i;button.onclick=()=>selectMate(battle?.team[i]);
  $('health').append(button);selectors.push(button);
 }
 selectors.forEach((button,i)=>{
  const u=battle.team[i];
  button.hidden=!u;
  if(!u)return;
  const name=u.type+(battle.team.some(a=>a!==u&&a.type===u.type)?' '+(i+1):'');
  const text=name+' '+Math.max(0,Math.ceil(u.hp))+fighterGate(gate,u.id);
  const label=button.querySelector('b'),activity=button.querySelector('small');
  if(label.textContent!==text)label.textContent=text;
  const state=u.activity??'';
  if(activity.textContent!==state){activity.textContent=state;button.dataset.activity=state;}
  const hp=Math.max(0,100*u.hp/u.maxHp)+'%';
  if(button.style.getPropertyValue('--hp')!==hp)button.style.setProperty('--hp',hp);
  button.disabled=finished||u.hp<=0;
  const pressed=String(u.id===watch&&u.hp>0&&!atMap());
  if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
  if(pressed==='true'&&lastWatch!==watch){
   lastWatch=watch;
   const rail=$('health');
   rail.scrollLeft+=button.getBoundingClientRect().left-rail.getBoundingClientRect().left-(rail.clientWidth-button.offsetWidth)/2;
  }
 });
}
const zoom=$('worldZoom');
const atMap=()=>Number(zoom.value)===0;
let last=0,bank=0,timer=0;
const say=text=>{$('status').textContent=text;};
const living=()=>battle.team.filter(u=>u.hp>0);
let lost=false,needsReset=false;
function report(stage,error){
 console.error('Expedition',stage,world.seed,battle.state.tick,error);
 say(stage+' at seed '+world.seed+', tick '+battle.state.tick+' · '+String(error.message??error).slice(0,100));
}
function fallback(error){
 zoom.value=0;needsReset=true;
 canvas.width=canvas.width; // discard any partial canvas transforms and clipping
 report('Follow view failed. Tac map active',error);controls();
}
canvas.oncontextlost=e=>{e.preventDefault();lost=true;say('Display interrupted. Waiting for recovery…');};
canvas.oncontextrestored=()=>{
 lost=false;last=performance.now();bank=0;
 if(!world)return;
 country.occlusion=prepareOcclusion(harvest,world.seed);
 fitField();needsReset=true;zoom.value=0;controls();draw();
 say(battle?'Display restored. Slide right to follow.':'Choose a watch post.');
};
let sheet,paintedHeat,heatKey,claimed=0,occupied=[];
function markOccupied(){
 g.save();
 g.translate(sheet.x,sheet.y);
 g.scale(ground.width/mapWidth,ground.height/mapHeight);
 g.textAlign='center';g.font='bold 32px sans-serif';
 for(const id of occupied){
  const x=X(id),y=Y(id),tx=Math.max(110,Math.min(mapWidth-110,x));
  g.beginPath();g.roundRect(x-43,y-75,86,89,15);
  g.strokeStyle='#400e10';g.lineWidth=9;g.stroke();
  g.strokeStyle='#ff443e';g.lineWidth=5;g.stroke();
  g.fillStyle='#921c21';g.fillRect(tx-97,y+46,194,42);
  g.fillStyle='#fff';g.fillText('Occupied',tx,y+78);
 }
 g.restore();
}
function showMap(){
 g.setTransform(1,0,0,1,0,0);
 if(paintedHeat!==heatKey){
  const bg=ground.getContext('2d');
  bg.setTransform(ground.width/mapWidth,0,0,ground.height/mapHeight,0,0);
  paint(bg,world,art,false,!battle,architecture);
  paintHeat(bg,bag.cycle,mapTime,claimed);
  paintedHeat=heatKey;
 }
 g.fillStyle='#211810';
 g.fillRect(0,0,canvas.width,canvas.height);
 // A restrained map-sheet edge frames the fitted geography without changing projection.
 g.fillStyle='#493826';g.fillRect(sheet.x-2,sheet.y-2,ground.width+4,ground.height+4);
 g.drawImage(ground,sheet.x,sheet.y,ground.width,ground.height);
 paintDaylight(g,country.light,sheet.x,sheet.y,ground.width,ground.height,.45);
 mapCues(g,sheet,pixelRatio,{sites:battle?[...world.sites,...world.cottages,...outdoorSites(world).filter(s=>discovery.visited.has(s.id))]:world.sites,events:worldEvents,hot:sources(bag.cycle,mapTime),visited:discovery.visited,occupied:battle?[]:occupied,joining:!battle,xy:id=>({x:X(id),y:Y(id)})});
 if(!battle&&occupied.length)markOccupied();
 if(guide.step){
  const lead=battle?.team.find(u=>u.hp>0);
  const markers=guideLandmarks(guide.step,{sites:world.sites,rooms:world.rooms,occupied,lead,point:deploy,doors:entrances});
  drawGuideMarkers(g,markers,sheet,pixelRatio,id=>({x:X(id),y:Y(id)}));
 }
}
function fitField(){
 const b=canvas.getBoundingClientRect();
 if(!b.width||!b.height||!world)return;
 const {width,height}=fieldSize(b.width,b.height);
 resizeBacking(canvas,width,height);
 const hud=$('health').parentElement.getBoundingClientRect();
 const footer=$('status').closest('footer').getBoundingClientRect();
 pixelRatio=width/b.width;
 const side=footer.width<b.width*.8;
 safeField={left:0,right:side?(footer.left-b.left)*pixelRatio:width,top:side?0:(hud.bottom-b.top)*height/b.height,bottom:side?height:(footer.top-b.top)*height/b.height};
 $('fieldNotice').style.setProperty('--notice-top',(side?8:hud.bottom-b.top+8)+'px');
 $('fieldNotice').style.setProperty('--notice-width',(side?footer.left-b.left-16:b.width-16)+'px');
 $('extractionGuide').style.setProperty('--guide-width',Math.max(0,side?footer.left-b.left-16:b.width-16)+'px');
 $('extractionGuide').style.setProperty('--guide-bottom',Math.max(8,side?8:b.bottom-footer.top+8)+'px');
 sheet=mapFrame(width,height,(hud.bottom-b.top)*height/b.height,
  (footer.top-b.top)*height/b.height,footer.width<b.width*.8?(footer.left-b.left)*width/b.width:0);
 resizeBacking(ground,Math.round(mapWidth*sheet.zoom),Math.round(mapHeight*sheet.zoom));
 resizeBacking(country.occlusion.layer,width,height);
 paintedHeat=null;
 camera.reset();
}
function draw(){
 if(lost)return;
 const key=$('mapKeyToggle'),hideKey=!!battle&&!atMap();
 if(key.hidden!==hideKey)key.hidden=hideKey;
 if(!battle){showMap();return;}
 const team=living(),state=battle.state;
 const contacts=state.units.filter(u=>u.owner!==0&&spotted(arena,team,u));
 const count=concealed(arena,team);
 const label=gateView?.text||(atMap()?'Shift '+shiftClock(mapTime)+(worldEvents.length?' · '+worldEvents.length+' events':''):contacts.length?contacts.length+' nearby':count?count+' in cover':action?.site?action.site.bellPhase&&action.site.bellPhase!=='reward'?'Bell siege · '+(action.site.bellRemaining??0)+' left':action.label+' · '+action.site.name:country.sounds?.length?'Sounds nearby':'');
 if($('cover').textContent!==label)$('cover').textContent=label;
 const lead=team.find(u=>u.id===watch)??nextFighter(battle.team,watch);
 watch=lead?.id??null;
 updateMates();
 if(!atMap()&&lead){
  const {width,height}=canvas;
  const fit=Math.max(width/mapWidth,height/mapHeight);
  const z=scale*travelZoom(fit/scale,Number(zoom.value));

  try{
   if(needsReset){live.reset(battle);needsReset=false;}
   const alpha=Math.min(1,bank/STEP),sampled=live.sample(alpha);
   const focus=sampled.units.find(u=>u.id===watch)??lead;
   const rect=camera.frame(watch,cameraBounds(width,height,z,scale,focus),performance.now(),live.reducedMotion);
   const left=rect.left/scale,top=rect.top/scale;
   country.drops=bag.drops;
   country.chest=bag.caches.get(country.visualRoom);
   country.lootVisual=lootVisual;
   country.time=state.time;
   if(country.doorMotion&&performance.now()-country.doorMotion.born>650)country.doorMotion=null;
   liveView={left,top,z};
   live.draw({z,left,top,width,height},country,detail,country.visualRoom,null,contacts,alpha,sampled);
   const project=u=>screenPoint({x:u.x/scale,y:u.y/scale},liveView);
   const pulse=rally.pulse(performance.now());
   if(pulse)drawRallyPulse(g,project(pulse.point),pixelRatio,pulse.progress,live.reducedMotion);
   if(safeField)drawThreatEdges(g,contacts,project,safeField,pixelRatio);
   paintLocalScene(g,{gateView,sampled,project,safeField,pixelRatio,watch,directive,searches,team,lead,time:state.time,action,arena});
   markParties(g,sampled.units.filter(u=>u.relation&&contacts.some(c=>c.id===u.id)),liveView,scale,live.reducedMotion);
   return;
  }catch(error){liveView=null;fallback(error);}
 }
 camera.reset();
 showMap();
 g.save();g.translate(sheet.x,sheet.y);g.scale(sheet.zoom,sheet.zoom);
 function dot(x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill();
  g.lineWidth=pixelRatio/sheet.zoom;g.strokeStyle='#352317';g.stroke();
 }
 const markerSize=pixelRatio/sheet.zoom;
 for(const {goal,point} of pending)dot(point?point.x/scale:X(goal),point?point.y/scale:Y(goal),3*markerSize,'#fff1bf');
 markSearches(g,country.stashes);
 drawRelics(g,bag.drops,15);
 for(const t of contacts)dot(t.x/scale,t.y/scale,2.8*markerSize,t.owner===1?'#bd3c22':tint(t.relation,live.reducedMotion));
 for(const u of team)dot(u.x/scale,u.y/scale,3.5*markerSize,'#76daff');
 g.restore();
 if(gateView){
  const exit=world.sites.find(s=>s.kind==='exit');
  if(exit)drawGateMarker(g,gateView,{x:sheet.x+X(exit.id)*sheet.zoom,y:sheet.y+Y(exit.id)*sheet.zoom},safeField,pixelRatio);
 }
 const pulse=rally.pulse(performance.now());
 if(pulse){const p=pulse.point;drawRallyPulse(g,{x:sheet.x+p.x/scale*sheet.zoom,y:sheet.y+p.y/scale*sheet.zoom},pixelRatio,pulse.progress,live.reducedMotion);}
}
let liveView=null;
function dialContext(cx,cy){
 return resolveOrderContext(cx,cy,{battle,finished,canvas,sheet,liveView,atMap:atMap(),world,country,bag,directive,room,roomLabel,spentSite,worldEvents});
}
function confirmOrder(key,data){
 if(!send(key,data))return false;
 if(!voice.command(key,living()))combatAudio.confirm();
 return true;
}
function command(key,target){
 if(!battle||finished)return;
 if(gate?.channels.length&&!allowedDuringExit(key))return notice.show('Extraction underway','channel',3);
 if(key==='Extract'&&!bag.value&&!bag.risk.secured)return notice.show('Collect loot first','loot',3);
 if(!['Stance','Default','Relation','Inherit','Priority'].includes(key))rally.clear();
 if(key==='Relation'||key==='Inherit')return confirmOrder('Relation',{partyId:target.relation.id,value:!target.relation.hostile,inherit:key==='Inherit'});
 if(key==='Regroup')return confirmOrder(key,{leader:watch});
 if(key==='Priority'){
  const modes=['Nearest','Value','Healing','Gear'];
  return confirmOrder(key,{value:modes[(modes.indexOf(target.priority)+1)%modes.length]});
 }
 if(key==='Investigate')return target?.site&&confirmOrder(key,{goal:target.site.id});
 if(key==='Loot'){
  if(target?.drop)return confirmOrder('Recover',{x:target.drop.x,y:target.drop.y});
  return confirmOrder('Loot',{goal:(target?.site??room??action?.site)?.id});
 }
 const point=target?.point;
 if(key==='Rally'&&point&&target.goal!=null){
  const request=rally.request(target.goal,point,performance.now());
  if(!confirmOrder(key,{goal:target.goal,x:point.x,y:point.y,request}))rally.clear();
  draw();return;
 }
 confirmOrder(key,{goal:target?.goal,x:point?.x,y:point?.y});
}
function showMode(id,value){
 const button=$(id);
 if(button.textContent!==value)button.dataset.mode=button.textContent=value;
 const label=button.dataset.label+' · '+value;
 if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
}
function roomLabel(){
 if(room?.fixture)return 'Cancel use';
 return room?.outdoor||!living().some(u=>materials.inside(u)===room?.id)?'Stop loot':'Leave';
}
const spentSite=site=>!!site?.outdoor&&country.stashes.some(c=>c.center.id===site.id&&c.refillAt!=null);
function controls(){
 $('extractionFeedback').hidden=$('investCrowns').hidden=!!battle&&!finished;
 $('tactics').hidden=!!finished;
 const landmarkHost=battle?$('moreLandmark'):$('deployment');
 if($('places').parentElement!==landmarkHost)landmarkHost.append($('places'));
 $('deployment').hidden=!!battle;$('moreLandmark').hidden=!battle;
 $('moreToggle').textContent=finished?'New run':'More';
 action=battle&&!finished?nearbyAction({room,team:living(),drops:bag.drops,sites:knownSites(world,country.stashes),doors:entrances,position:deploy,forced:directive==='Extract'||directive==='Flee'}):null;
 if(action&&room)action.label=roomLabel();
 if(!room&&spentSite(action?.site))action={...action,label:action.site.bellPhase?'Defend '+(action.site.bellRemaining??0):action.site.fixture?'Depleted':'Searched',spent:true};
 $('enter').disabled=!!(finished||leaving||!action||action.spent);
 $('enter').dataset.action=$('enter').textContent=action?.label??'Interact';
 $('enter').title=action?.site?.name??(action?.drop?'Recover dropped relic':'No nearby interaction');
 $('enter').setAttribute('aria-label',action?(action.label+(action.site?' '+action.site.name:' dropped relic')):'No nearby interaction');
 zoom.disabled=!battle||finished;
 const committed=!!gate?.channels.length;
 $('hold').disabled=finished||!battle||committed; $('undo').disabled=finished||!order||committed;
 $('places').disabled=finished||committed||(!!room&&!leaving);
 $('travel').disabled=!battle||finished||committed;
 $('travel').dataset.action=$('travel').textContent=committed?'Locked':order?.extract?'Cancel':'Extract';
 guide.refresh({interact:!$('enter').disabled,action:action?.label});
}
function reset(){
 combatAudio.clear();fieldAudio.stop();fieldCues.clear();scene.clear();enteredRooms.clear();searches=[];gateView=pressure=null;voice.clear();lootVisual.clear();rally.clear();discovery.clear();notice.clear();directive='Rally';country.visualRoom=null;country.region='field';country.doorMotion=null;country.clues=[];country.sounds=[];country.environment=[];country.stashes=[];bag=pack(world);paintedHeat=null;fillWatchPosts($('places'),world,occupied);$('pack').textContent='Loot · 0';
 pending.length=0;cancelAnimationFrame(timer);bank=0;battle=order=room=watch=null;leaving=false;
 finished=false;gate=null;zoom.value=0;
 showMode('hostility','Neutral');showMode('stance','Normal');
 $('pace').dataset.pressure='quiet';camera.reset();lastWatch=null;$('health').scrollLeft=0;selectors.forEach(button=>button.hidden=true);$('cover').textContent='';
 say(world.archetype+' · Choose a watch post.');
 $('places').value='';controls();draw();
}
function issue(id){
 if(!world||finished)return;
 if(!battle)return send('Join',{goal:id,stance:$('stance').textContent,hostility:$('hostility').textContent});
 confirmOrder('Queue',{goal:world.rooms.find(s=>s.id===id)?.plan.doors[0].id??id});
}
function frame(now){
 if(!battle||finished)return;
 bank=STEP*Math.min(1,Math.max(0,(now-last)/130));
 if(!document.hidden&&live.due(now))draw();
 timer=requestAnimationFrame(frame);
}
function load(seed){
 world=generateWorld(seed,archetypeAt(epoch));arena=landscape(world);materials=fieldMaterials(world,arena,deploy);
 country?.terrain.clear();country=prepareCountry(world,art,country?.base??canvas.cloneNode(),{...landscapeArt,construction:architecture.construction});country.architecture=architecture;country.harvest=harvest;country.woodland=woodland.naturalWidth?woodland:null;country.occlusion=prepareOcclusion(harvest,world.seed);
 country.light=daylightAt(mapTime);fitField();reset();
}
function receive(d,baseline=false){
 guide.observe(d,baseline);
 const priorLightBucket=Math.floor(mapTime/15);
 mapTime=elapsedDay(d.left);
 claimed=d.claimed??0;
 heatKey=Math.floor(mapTime/shiftSeconds)+'/'+claimed;
 $('population').textContent=d.count+' player'+(d.count===1?'':'s')+' · shared';
 if(epoch!==d.epoch){
  const expired=epoch!=null;
  epoch=d.epoch;
  for(const id of ['dial','inventory','help','mapLegend','more'])if($(id).open)$(id).close();
  occupied=[];load(d.seed);
  if(expired)say(world.archetype+' · Map rotated. Choose a new watch post.');
 }
 country.light=daylightAt(mapTime);
 const phaseName=country.light.phase[0].toUpperCase()+country.light.phase.slice(1);
 $('remaining').textContent=phaseName+' · '+Math.floor(d.left/60)+':'+String(d.left%60).padStart(2,'0');
 $('remaining').title=phaseName+' · Shared world time remaining';
 const priorEvents=JSON.stringify(worldEvents);
 worldEvents=[...(d.events??[]),...(d.environment??[])];
 const eventChange=JSON.stringify(worldEvents)!==priorEvents;
 if(eventChange)roomLabels();
 portraits(d,send);
 if(!d.active){
  const next=d.occupied??[];
  const changed=next.join()!==occupied.join();
  occupied=next;
  if(battle)reset();
  else if(changed)fillWatchPosts($('places'),world,occupied);
  guide.refresh({interact:false});
  bag.bankTotal=d.bankTotal;
  bag.result=d.result??null;
  if(d.result&&lastReport!==d.result.receipt){lastReport=d.result.receipt;showLoot(bag,mapTime);}
  if(changed||eventChange||paintedHeat!==heatKey||Math.floor(mapTime/15)!==priorLightBucket)draw();
  $('pace').textContent=d.dusk?'Dusk':'Live';
  return;
 }
 if(finished){
  const changed=bag.bankTotal!==d.bankTotal||bag.result?.receipt!==d.result?.receipt;
  bag.bankTotal=d.bankTotal;bag.result=d.result;
  if(changed&&$('inventory').open)showLoot(bag,d.time);
  return;
 }
 const first=!battle;
 if(first){
  bag.result=null;
  battle=encounter(arena,deploy(world.sites[0].id),world.seed,null,bag.cycle);
  paintedHeat=null;needsReset=true;zoom.value=squadZoom;
  fillPlaces($('places'),world);
 }
 const dead=applySnapshot(battle,bag,d);
 combatAudio.receive({runId:d.runId,tick:d.tick,units:battle.state.units,dead,events:d.visualEvents,watch,baseline:first||baseline,done:d.done});
 directive=d.directive??'Rally';rally.receive(d.rallyReceipt,first||baseline);
 gate=d.gate;gateView=gatePresentation(gate);bag.bankTotal=d.bankTotal;bag.risk=d.risk;
 battle.hostility=d.hostility;battle.priority=d.priority??'Nearest';
 const relations=new Map(d.relations?.map(r=>[r.id,r]));
 for(const u of battle.state.units)if(u.partyId)u.relation=relations.get(u.partyId);
 const fresh=lootVisual.receive(d.runId,d.loot,first||baseline,performance.now());
 const finds=fresh.filter(e=>battle.team.some(u=>u.id===e.looterId)).flatMap(e=>e.items);
 if(finds.length){const top=finds.reduce((a,b)=>a.value>=b.value?a:b);notice.show(top.name+(finds.length>1?' +'+(finds.length-1):'')+' · +'+finds.reduce((n,i)=>n+i.value,0)+' Crowns','loot',2,lootCell(top.name));}
 country.visualRoom=d.furnitureRoom;
 country.clues=d.clues??[];country.sounds=d.sounds??[];country.environment=d.environment??[];
 bell.receive(country.sounds);
 country.stashes=(d.stashes??[]).map(({id,empty,start,value,bellReward,bellPhase,bellRemaining})=>{
  const cache=bag.caches.get(id);
  cache.refillAt=empty?1:null;cache.items=empty?[]:[{value:value??2}];Object.assign(cache,{bellReward,bellPhase,bellRemaining});
  cache.search=start==null?null:{start};
  return cache;
 });
 room=searchSites(world).find(r=>r.id===d.room);
 const observed=observeScene({d,units:battle.state.units,world,arena,country,bag,materials,team:living(),watch,discovery,enteredRooms,fieldCues,scene,gateView,now:performance.now(),baseline:first||baseline||document.hidden,close:!atMap(),finds});
 const {arrival,announcement,context,sound}=observed;country.region=sound.region;searches=observed.searches;pressure=observed.pressure;
 if(announcement)notice.show(announcement.title,announcement.kind,announcement.rank,null,announcement.detail);
 const voiced=voice.observe({team:living(),context,finds,signals:observed.signals,baseline:first||baseline||document.hidden,done:d.done});
 if(!d.done)fieldAudio.sync({active:true,zoomed:!atMap(),indoors:sound.inside,region:sound.region,phase:country.light.phase,pan:sound.pan,cue:sound.cue,context:voiced?null:context,tension:pressure.kind==='danger'||pressure.kind==='wave'});
 order=d.order;pending.splice(0,pending.length,...d.queue);
 showMode('stance',d.stance);
 showMode('hostility',d.hostility??(d.hostile?'Hostile':'Neutral'));
 updatePressure($('pace'),pressure,{dusk:d.dusk,events:worldEvents.map(e=>e.title??encounterNames[e.kind])});
 $('pack').textContent='Loot · '+bag.value;
 $('pack').setAttribute('aria-label','Carried '+bag.value+' Crowns, secured '+d.risk.secured+' Crowns. Open pack.');
 if(d.bag.caches||arrival)roomLabels();
 const status=gateLabel(gate);
 if(status)say(status+' · '+d.risk.secured+' secured · '+d.risk.dead+' fallen.');
 else if(first&&!baseline)say('Tap to rally · Hold and drag for orders.');
 else if(d.message&&$('status').textContent!==d.message)say(d.message);
 last=performance.now();
 if(!needsReset)try{live.capture(battle.state,dead,baseline);}catch(error){fallback(error);}
 if(d.done){
  finished=true;combatAudio.stop();fieldAudio.finish(voiced?null:context);fieldCues.clear();if(!voiced)voice.stop();rally.clear();notice.clear();
  bag.result=d.result;
  lastReport=d.result?.receipt;
  gate=gateView=null;
  if($('dial').open)$('dial').close();
  if($('more').open)$('more').close();
  showLoot(bag,d.time);
  controls();draw();return;
 }
 controls();
 if(first)timer=requestAnimationFrame(frame);
}
function roomLabels(){updateLandmarks($('places'),world,bag,worldEvents,discovery,mapTime,claimed);}
function start(){
 installDial(canvas,dialContext,(key,target)=>{guide.event('radial');command(key,target);},{get:()=>!zoom.disabled&&!atMap()?Number(zoom.value):null,set:value=>{if(Number(zoom.value)!==value){zoom.value=value;guide.event('zoom',value);draw();}}});
 canvas.addEventListener('pointerdown',bell.unlock);
 $('places').addEventListener('pointerdown',bell.unlock);
 const unlockAudio=()=>{fieldAudio.unlock();combatAudio.unlock();};
 document.addEventListener('pointerup',unlockAudio,{passive:true,capture:true});
 document.addEventListener('keydown',unlockAudio,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){voice.stop();fieldCues.clear();scene.clear();}fieldAudio.visibility();combatAudio.visibility(document.hidden);});
 window.addEventListener('pagehide',()=>{fieldAudio.stop();combatAudio.stop();voice.stop();});
 function cycle(id,action,modes){
  $(id).onclick=()=>{
   const values=Object.keys(modes);
   const next=values[(values.indexOf($(id).textContent)+1)%values.length];
   showMode(id,next);
   if(battle)confirmOrder(action,{value:next});
   say(modes[next]);
  };
 }
 cycle('stance','Stance',{Defensive:'Engage close threats.',Normal:'Engage at medium range.',Aggressive:'Engage at long range and contest guarded loot.'});
 cycle('hostility','Default',{Neutral:'Defend the squad if attacked.',Passive:'Never engage players, even when attacked.',Hostile:'Attack players on sight within engagement range.'});
 $('pack').onclick=()=>bag&&showLoot(bag,battle?.state.time??mapTime);
 const closeMore=()=>{if($('more').open)$('more').close();};
 $('moreToggle').onclick=()=>{if(finished)$('reset').click();else $('more').showModal();};
 $('helpToggle').onclick=()=>{closeMore();$('help').showModal();};
 $('replayFieldGuide').onclick=()=>{closeMore();guide.replay();guide.refresh({interact:!!battle&&!$('enter').disabled,action:action?.label});if(world)draw();};
 $('mapKeyToggle').onclick=()=>{closeMore();$('mapLegend').showModal();};
 if(typeof ResizeObserver==='function'){
  const resize=new ResizeObserver(()=>{if(world&&!lost){fitField();draw();}});
  for(const node of [canvas,$('health').parentElement,$('status').closest('footer')])resize.observe(node);
 }
 const fullscreen=$('fullscreenToggle');
 if(document.fullscreenEnabled){
  fullscreen.hidden=false;
  document.addEventListener('fullscreenchange',()=>{
   const active=!!document.fullscreenElement;
   fullscreen.setAttribute('aria-pressed',String(active));
   fullscreen.setAttribute('aria-label',active?'Exit fullscreen':'Enter fullscreen');
  });
  fullscreen.onclick=async()=>{
   try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
   }catch{say('Fullscreen unavailable.');}
  };
 }
 send=connectWorld(receive,say);
 selectors.forEach((button,i)=>button.onclick=()=>selectMate(battle?.team[i]));
 canvas.onclick=e=>{
  if(!world||finished)return;
  const b=canvas.getBoundingClientRect();
  const p=fieldPoint(e.clientX,e.clientY,b,canvas,sheet,atMap()?null:liveView);
  if(!p||p.x<0||p.x>=mapWidth||p.y<0||p.y>=mapHeight)return;
  if(!battle){
   const post=watchPostAt(world,p.x,p.y,canvas.width/b.width/sheet.zoom);
   if(post)issue(post.id);
   return;
  }
  const point={x:p.x*scale,y:p.y*scale},goal=nearestOpen(world,point);
  if(goal!=null)command('Rally',{goal,point});
 };
 $('places').onchange=e=>{if(e.target.value)issue(Number(e.target.value));e.target.value='';closeMore();};
 zoom.oninput=()=>{if(world&&!zoom.disabled){guide.event('zoom',zoom.value);if(atMap()){fieldCues.clear();fieldAudio.sync({active:!!battle&&!finished,zoomed:false});}draw();}};
 $('enter').onclick=()=>{if(action)command('Loot',action);};
 $('reset').onclick=()=>{closeMore();if(!battle||finished||confirm('Abandon fighters and unsecured loot?'))send('Reset');};
 $('undo').onclick=()=>{closeMore();confirmOrder('Undo');};
 $('hold').onclick=()=>command('Hold');
 $('travel').onclick=()=>command(order?.extract?'Hold':'Extract');
}
function loadArt(image,src){
 return new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=src;});
}
async function loadBuildingSheet(name,file=name){
 const image=new Image();
 try{
  await loadArt(image,'./assets/art/arena-skins/expedition/'+file+'.webp?v=architecture6');
  architecture[name]=image;
 }catch{ /* Keep vector fallback available on a partial download. */ }
}
Promise.all([loadLandscapeArt(loadArt).then(art=>{landscapeArt=art;}),loadBuildingSheet('rooftops'),loadBuildingSheet('interiors'),loadBuildingSheet('materials','architecture-materials'),loadBuildingSheet('walls','architecture-walls'),loadBuildingSheet('construction'),loadArt(harvest,'./assets/art/arena-skins/expedition/harvest.webp'),loadArt(art,'./assets/art/expedition.webp'),
 loadArt(detail,'./assets/art/arena-skins/expedition/country.webp'),
 loadArt(woodland,'./assets/art/arena-skins/expedition/woodland.webp?v=terrain1').catch(()=>{}),live.prepare(),prepareEventArt(),prepareStoryArt()])
 .then(start).catch(error=>{console.error(error);say('Terrain or fighters failed to load. Refresh to retry.');});

