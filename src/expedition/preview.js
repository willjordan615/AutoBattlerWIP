import {loadLandscapeArt} from './terrain-materials.js?v=bridge-kit5';
import {archetypeAt} from './archetypes.js?v=land1';
import {entrances} from './buildings.js?v=rooms1';
import {portraits,tint,markParties} from './diplomacy.js?v=mobile15d';
import {createLootVisual,lootCell} from './loot-visual.js?v=mobile15b';
import {rallyFeedback,nearbyAction,discoveries,noticeController} from './field-feedback.js?v=mobile15g';
import {gatePresentation,pressureStatus,sceneFeedback,interactionPoint,activeSearchCue} from './scene-feedback.js?v=mobile15g';
import {drawInteractionCue,drawSearchCue,drawExitChannels,drawGateMarker} from './scene-cues.js?v=mobile15g';
import {containers} from './furniture.js?v=land1';
import {mapCues,drawRallyPulse,drawThreatEdges} from './tactical-cues.js?v=mobile15e';
import {fieldPoint,screenPoint} from './field-input.js?v=mobile15';
import {fillWatchPosts} from './watch-posts.js?v=mobile15';
import {installDial} from './dial.js?v=mobile15c';
import {nearestOpen} from './orders.js?v=land1';
import {applySnapshot,connectWorld} from './shared.js?v=mobile15b';
import {drawRelics} from './relics.js?v=land1';
import {sources,shiftSeconds,shiftClock} from './heat.js?v=land1';
import {paintHeat} from './heat-overlay.js?v=land1';
import {gateLabel,fighterGate} from './exit-feedback.js?v=rooms1';
import {pack} from './loot.js?v=land1';
import {showLoot} from './loot-panel.js?v=mobile15g';
import {searchSites,knownSites} from "./story-sites.js?v=land1";
import {encounterNames,prepareEventArt} from "./event-visual.js?v=roster1";
import {createFieldAudio,fieldMaterials,fieldCueTracker} from './field-audio.js?v=field2';
import {createOrderVoice} from './order-voice.js?v=mobile15e';
import {createBellCue} from "./event-bell.js?v=rooms1";
let bag,send,epoch,mapTime=0,worldEvents=[];
import {squadZoom,travelZoom,fieldSize,cameraBounds,mapFrame} from './viewport.js?v=land1';
import {resizeBacking} from '../browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {followCamera,nextFighter} from './follow.js?v=sweep1';
import {prepareOcclusion} from './occlusion.js?v=rooms1';
import {generateWorld,W,mapWidth,mapHeight} from './world.js?v=land1';
import {paint,X,Y,watchPostAt,markSearches,fillPlaces,prepareStoryArt} from './map.js?v=story-scenes1';
import {scale,landscape,deploy} from './travel.js?v=land1';
import {prepareCountry} from './countryside.js?v=mobile15g';
import {concealed,spotted,visible} from './cover.js?v=land1';
import {encounter} from './undead.js?v=land1';
import {createLiveView} from './live-view.js?v=mobile15g';
import {STEP,distance} from '../simulation.js?v=engine-360-r16';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
const ground=canvas.cloneNode(),live=createLiveView(g),lootVisual=createLootVisual();
const bell=createBellCue(),voice=createOrderVoice(),rally=rallyFeedback(),discovery=discoveries(),notice=noticeController($('fieldNotice'));
const fieldAudio=createFieldAudio(),fieldCues=fieldCueTracker();
const scene=sceneFeedback(),enteredRooms=new Set();
let materials,gateView,searches=[],pressure=null;
let action=null,directive='Rally',pixelRatio=1,safeField;
const architecture={};
let landscapeArt=null;
const art=new Image(),detail=new Image(),harvest=new Image(),woodland=new Image();
let world,arena,country,battle,order,room,leaving,finished,watch,gate,lastReport;
const pending=[],camera=followCamera();
const selectors=[0,1,2].map(i=>$('mate'+i));
function selectMate(u){
 if(!u||u.hp<=0||finished)return;
 watch=u.id;
 if(atMap())zoom.value=squadZoom;
 draw();
}
function updateMates(){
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
let sheet,paintedShift,occupied=[];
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
 const time=battle?.state.time??mapTime;
 if(paintedShift!==Math.floor(time/shiftSeconds)){
  const bg=ground.getContext('2d');
  bg.setTransform(ground.width/mapWidth,0,0,ground.height/mapHeight,0,0);
  paint(bg,world,art,false,!battle,architecture);
  paintHeat(bg,bag.cycle,time);
  paintedShift=Math.floor(time/shiftSeconds);
 }
 g.fillStyle='#26190f';
 g.fillRect(0,0,canvas.width,canvas.height);
 g.drawImage(ground,sheet.x,sheet.y,ground.width,ground.height);
 mapCues(g,sheet,pixelRatio,{sites:battle?[...world.sites,...world.cottages,...world.stashes.filter(s=>discovery.visited.has(s.id))]:world.sites,events:worldEvents,hot:sources(bag.cycle,time),visited:discovery.visited,occupied:battle?[]:occupied,joining:!battle,xy:id=>({x:X(id),y:Y(id)})});
 if(!battle&&occupied.length)markOccupied();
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
 sheet=mapFrame(width,height,(hud.bottom-b.top)*height/b.height,
  (footer.top-b.top)*height/b.height,footer.width<b.width*.8?(footer.left-b.left)*width/b.width:0);
 resizeBacking(ground,Math.round(mapWidth*sheet.zoom),Math.round(mapHeight*sheet.zoom));
 resizeBacking(country.occlusion.layer,width,height);
 paintedShift=null;
 camera.reset();
}
function draw(){
 if(lost)return;
 const key=$('mapKeyToggle'),hideKey=!!battle&&!atMap();
 if(key.hidden!==hideKey)key.hidden=hideKey;
 if(!battle){showMap();return;}
 const team=living(),state=battle.state;
 const time=Math.floor(state.time);
 const clock=Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
 if($('clock').textContent!==clock)$('clock').textContent=clock;
 const contacts=state.units.filter(u=>u.owner!==0&&spotted(arena,team,u));
 const count=concealed(arena,team);
 const label=gateView?.text||(atMap()?'Shift '+shiftClock(time)+(worldEvents.length?' · '+worldEvents.length+' events':''):contacts.length?contacts.length+' nearby':count?count+' in cover':action?.site?action.label+' · '+action.site.name:country.sounds?.length?'Sounds nearby':'');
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
   if(gateView)drawExitChannels(g,gateView,sampled.units,project,safeField,pixelRatio,watch);
   else if(directive!=='Flee'){
    const search=activeSearchCue(searches,team,lead,state.time);
    if(search)drawSearchCue(g,search,project,safeField,pixelRatio);
    else{
     const cue=interactionPoint(action,lead,entrances,deploy);
     if(cue&&distance(cue.point,lead)<500&&visible(arena,lead,cue.point))drawInteractionCue(g,cue,project,safeField,pixelRatio);
    }
   }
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
 if(!battle||finished)return null;
 const rect=canvas.getBoundingClientRect();
 const p=fieldPoint(cx,cy,rect,canvas,sheet,atMap()?null:liveView);
 if(!p||p.x<0||p.y<0||p.x>=mapWidth||p.y>=mapHeight)return null;
 const point={x:p.x*scale,y:p.y*scale};
 const goal=nearestOpen(world,point);
 const radius=16*canvas.width/rect.width*scale/(atMap()||!liveView?sheet.zoom:liveView.z);
 const ranked=knownSites(world,country.stashes).map(s=>({s,d:Math.min(distance(point,deploy(s.outdoor?s.id:s.id-W)),...entrances(s).map(id=>distance(point,deploy(id))))})).sort((a,b)=>a.d-b.d);
 const siteRadius=atMap()?Math.max(450,Math.min(1800,radius)):Math.max(260,Math.min(650,radius));
 const site=ranked[0]?.d<siteRadius?ranked[0].s:null;
 const forced=directive==='Extract'||directive==='Flee';
 const drop=forced?null:bag.drops.filter(d=>distance(d,point)<radius).sort((a,b)=>distance(a,point)-distance(b,point))[0];
 const relation=battle.state.units.filter(u=>u.relation&&distance(u,point)<radius)
  .sort((a,b)=>distance(a,point)-distance(b,point))[0]?.relation;
 return {point,site,goal,drop,relation:battle.hostility==='Passive'?null:relation,priority:battle.priority,
  name:relation?'Squad #'+relation.id.split('-').at(-1):drop?'Dropped relic':worldEvents.find(e=>e.site===site?.id)?.title??site?.name??'Open ground',
  action:drop?'Recover':room?roomLabel():spentSite(site)?'Searched':site?.outdoor?'Loot':site?'Enter':'Loot',canLoot:!!drop||!!room||!!site&&!spentSite(site),canInvestigate:!!site,canRally:goal!=null};
}
function command(key,target){
 if(!battle||finished)return;
 if(!['Stance','Default','Relation','Inherit','Priority'].includes(key))rally.clear();
 if(key==='Relation'||key==='Inherit')return send('Relation',{partyId:target.relation.id,value:!target.relation.hostile,inherit:key==='Inherit'});
 if(key==='Regroup')return send(key,{leader:watch});
 if(key==='Priority'){
  const modes=['Nearest','Value','Healing','Gear'];
  return send(key,{value:modes[(modes.indexOf(target.priority)+1)%modes.length]});
 }
 if(key==='Investigate')return target?.site&&send(key,{goal:target.site.id});
 if(key==='Loot'){
  if(target?.drop)return send('Recover',{x:target.drop.x,y:target.drop.y});
  return send('Loot',{goal:(target?.site??room??action?.site)?.id});
 }
 const point=target?.point;
 if(key==='Rally'&&point&&target.goal!=null){
  const request=rally.request(target.goal,point,performance.now());
  if(!send(key,{goal:target.goal,x:point.x,y:point.y,request}))rally.clear();
  else{const team=living(),lead=team.find(u=>u.id===watch)??team[0];if(lead)voice.play(lead.type);}
  draw();return;
 }
 send(key,{goal:target?.goal,x:point?.x,y:point?.y});
}
function showMode(id,value){
 const button=$(id);
 if(button.textContent!==value)button.dataset.mode=button.textContent=value;
 const label=button.dataset.label+' · '+value;
 if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
}
function roomLabel(){
 return room?.outdoor||!living().some(u=>materials.inside(u)===room?.id)?'Stop loot':'Leave';
}
const spentSite=site=>!!site?.outdoor&&country.stashes.some(c=>c.center.id===site.id&&c.refillAt!=null);
function controls(){
 $('tactics').hidden=!!finished;
 const landmarkHost=battle?$('moreLandmark'):$('deployment');
 if($('places').parentElement!==landmarkHost)landmarkHost.append($('places'));
 $('deployment').hidden=!!battle;$('moreLandmark').hidden=!battle;
 $('moreToggle').textContent=finished?'New run':'More';
 action=battle&&!finished?nearbyAction({room,team:living(),drops:bag.drops,sites:knownSites(world,country.stashes),doors:entrances,position:deploy,forced:directive==='Extract'||directive==='Flee'}):null;
 if(action&&room)action.label=roomLabel();
 if(action?.label==='Loot'&&spentSite(action.site))action={...action,label:'Searched',spent:true};
 $('enter').disabled=!!(finished||leaving||!action||action.spent);
 $('enter').dataset.action=$('enter').textContent=action?.label??'Interact';
 $('enter').title=action?.site?.name??(action?.drop?'Recover dropped relic':'No nearby interaction');
 $('enter').setAttribute('aria-label',action?(action.label+(action.site?' '+action.site.name:' dropped relic')):'No nearby interaction');
 zoom.disabled=!battle||finished;
 $('hold').disabled=finished||!battle; $('undo').disabled=finished||!order;
 $('places').disabled=finished||(!!room&&!leaving);
 $('travel').disabled=!battle||finished;
 $('travel').dataset.action=$('travel').textContent=order?.extract?'Cancel':'Extract';
}
function reset(){
 fieldAudio.stop();fieldCues.clear();scene.clear();enteredRooms.clear();searches=[];gateView=pressure=null;voice.stop();lootVisual.clear();rally.clear();discovery.clear();notice.clear();directive='Rally';country.visualRoom=null;country.dusk=false;country.doorMotion=null;country.clues=[];country.sounds=[];country.stashes=[];bag=pack(world);paintedShift=null;fillWatchPosts($('places'),world,occupied);$('pack').textContent='Loot · 0';
 pending.length=0;cancelAnimationFrame(timer);bank=0;battle=order=room=watch=null;leaving=false;
 finished=false;gate=null;zoom.value=0;
 showMode('hostility','Neutral');showMode('stance','Normal');
 $('clock').textContent='0:00';$('pace').dataset.pressure='quiet';camera.reset();selectors.forEach(button=>button.hidden=true);$('cover').textContent='';
 say(world.archetype+' · Tap a watch post or choose one below.');
 $('places').value='';controls();draw();
}
function issue(id){
 if(!world||finished)return;
 if(!battle){
  if(world.sites.some(s=>s.id===id&&s.kind==='start'))send('Join',{goal:id,stance:$('stance').textContent,hostility:$('hostility').textContent});
  return;
 }
 const site=world.rooms.find(s=>s.id===id);
 send('Queue',{goal:site?.plan.doors[0].id??id});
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
 fitField();reset();
}
function receive(d,baseline=false){
 mapTime=5400-d.left;
 $('population').textContent=d.count+' player'+(d.count===1?'':'s')+' · shared';
 $('remaining').textContent=Math.floor(d.left/60)+':'+String(d.left%60).padStart(2,'0')+' left';
 if(epoch!==d.epoch){
  const expired=epoch!=null;
  epoch=d.epoch;
  for(const id of ['dial','inventory','help','mapLegend','more'])if($(id).open)$(id).close();
  occupied=[];load(d.seed);
  if(expired)say(world.archetype+' · Map rotated. Choose a new watch post.');
 }
 const priorEvents=JSON.stringify(worldEvents);
 worldEvents=d.events??[];
 const eventChange=JSON.stringify(worldEvents)!==priorEvents;
 if(eventChange)roomLabels(mapTime);
 portraits(d,send);
 if(!d.active){
  const next=d.occupied??[];
  const changed=next.join()!==occupied.join();
  occupied=next;
  if(battle)reset();
  else if(changed)fillWatchPosts($('places'),world,occupied);
  bag.bankTotal=d.bankTotal;
  bag.result=d.result??null;
  if(d.result&&lastReport!==d.result.receipt){lastReport=d.result.receipt;showLoot(bag,mapTime);}
  if(changed||eventChange)draw();
  $('pace').textContent=d.dusk?'Dusk':'Live';
  if(paintedShift!==Math.floor(mapTime/shiftSeconds)){roomLabels(mapTime);draw();}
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
  battle=encounter(arena,deploy(world.sites[0].id),world.seed,globalThis.localStorage,bag.cycle);
  paintedShift=null;needsReset=true;zoom.value=squadZoom;
  fillPlaces($('places'),world);
 }
 const dead=applySnapshot(battle,bag,d);
 directive=d.directive??'Rally';rally.receive(d.rallyReceipt,first||baseline);
 gate=d.gate;gateView=gatePresentation(gate);bag.bankTotal=d.bankTotal;bag.risk=d.risk;
 battle.hostility=d.hostility;battle.priority=d.priority??'Nearest';
 const relations=new Map(d.relations?.map(r=>[r.id,r]));
 for(const u of battle.state.units)if(u.partyId)u.relation=relations.get(u.partyId);
 const fresh=lootVisual.receive(d.runId,d.loot,first||baseline,performance.now());
 const finds=fresh.filter(e=>battle.team.some(u=>u.id===e.looterId)).flatMap(e=>e.items);
 if(finds.length){const top=finds.reduce((a,b)=>a.value>=b.value?a:b);notice.show(top.name+(finds.length>1?' +'+(finds.length-1):'')+' · +'+finds.reduce((n,i)=>n+i.value,0)+' Crowns','loot',2,lootCell(top.name));}
 country.visualRoom=d.furnitureRoom;country.dusk=!!d.dusk;
 country.clues=d.clues??[];country.sounds=d.sounds??[];
 bell.receive(country.sounds);
 country.stashes=(d.stashes??[]).map(({id,empty,start,value})=>{
  const cache=bag.caches.get(id);
  cache.refillAt=empty?1:null;cache.items=empty?[]:[{value:value??2}];
  cache.search=start==null?null:{start};
  return cache;
 });
 room=searchSites(world).find(r=>r.id===d.room);
 const team=living(),lead=team.find(u=>u.id===watch)??team[0];
 const discovered=discovery.update([...country.stashes.map(c=>world.stashes.find(s=>s.id===c.center.id)).filter(Boolean),...world.sites.filter(s=>s.kind!=='start'),...world.cottages],team,site=>entrances(site).map(deploy),(u,p)=>visible(arena,u,p));
 const entered=world.rooms.find(s=>team.some(u=>materials.inside(u)===s.id)&&!enteredRooms.has(s.id));
 if(entered){enteredRooms.add(entered.id);discovery.visited.add(entered.id);}
 const arrival=entered??discovered;
 const localUndead=!!lead&&battle.state.units.some(u=>u.owner===1&&u.hp>0&&distance(u,lead)<300&&spotted(arena,team,u));
 const hostile=battle.state.units.some(u=>u.hp>0&&(u.owner===1||u.relation?.hostile||u.relation?.alert)&&team.some(t=>distance(u,t)<480)&&spotted(arena,team,u));
 const sound=fieldCues.observe({lead,materials,now:performance.now(),baseline:first||baseline||document.hidden,close:!atMap(),loot:finds.length>0,undead:!atMap()&&localUndead});
 if(sound.door)country.doorMotion={...sound.door,born:performance.now()};
 const interior=country.visualRoom!=null?bag.caches.get(country.visualRoom):null;
 searches=[...(interior&&d.furniture?containers(interior):[]),...country.stashes].filter(c=>c.search);
 pressure=pressureStatus({gate:gateView,hostile,wave:d.wave,dusk:d.dusk,concealed:concealed(arena,team),heard:country.sounds.length>0});
 const announcement=scene.receive({runId:d.runId,baseline:first||baseline||document.hidden,now:performance.now(),gate:gateView,risk:d.risk,wave:d.wave,dusk:d.dusk,hostile,discovery:discovered,entered,done:d.done});
 if(announcement)notice.show(announcement.title,announcement.kind,announcement.rank,null,announcement.detail);
 const context=announcement?.kind==='place'?(announcement.detail!=='Entered'&&!atMap()&&!finds.length?'discovery':null):announcement?.kind;
 if(!d.done)fieldAudio.sync({active:true,zoomed:!atMap(),indoors:sound.inside,cue:sound.cue,context,tension:pressure.kind==='danger'||pressure.kind==='wave'});
 order=d.order;pending.splice(0,pending.length,...d.queue);
 showMode('stance',d.stance);
 showMode('hostility',d.hostility??(d.hostile?'Hostile':'Neutral'));
 const pressureText=({danger:gateView?.blocked?'Blocked':'Threat',wave:d.dusk?'Dusk wave':'Wave',watch:d.dusk?'Dusk':'Sounds',cover:'Cover',quiet:'Quiet'})[pressure.kind];
 if($('pace').textContent!==pressureText)$('pace').textContent=pressureText;
 $('pace').dataset.pressure=pressure.kind;
 $('pace').title=[pressure.text,...worldEvents.map(e=>e.title??encounterNames[e.kind])].join(' · ');
 $('pack').textContent='Loot · '+bag.value;
 $('pack').setAttribute('aria-label','Carried '+bag.value+' Crowns, secured '+d.risk.secured+' Crowns. Open pack.');
 if(d.bag.caches||arrival)roomLabels(d.time);
 const status=gateLabel(gate);
 if(status)say((gateView?.blocked?gateView.text+' · Cancel to regroup':status)+' · '+d.risk.secured+' secured · '+d.risk.dead+' fallen.');
 else if(first&&!baseline)say('Tap to rally · Hold and drag for orders.');
 else if(d.message&&$('status').textContent!==d.message)say(d.message);
 last=performance.now();
 if(!needsReset)try{live.capture(battle.state,dead,baseline);}catch(error){fallback(error);}
 if(d.done){
  finished=true;fieldAudio.finish(context);fieldCues.clear();voice.stop();rally.clear();notice.clear();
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
function roomLabels(time){
 const hot=sources(bag.cycle,time);
 for(const option of $('places').options){
  const id=Number(option.value),cache=bag.caches.get(id);
  if(!cache)continue;
  const site=searchSites(world).find(r=>r.id===id);
  const event=worldEvents.find(e=>e.site===id);
  const rumor=event?(event.title??encounterNames[event.kind])+' · ':'';
  if(site?.outdoor){option.textContent=rumor+site.name+' · scavenging';continue;}
  const status=discovery.visited.has(id)?'explored':'enterable';
  option.textContent=rumor+(hot[0].id===id?'Primary +150 · ':hot[1].id===id?'Next +50 · ':'')+site.name+' · '+status;
 }
}
function start(){
 installDial(canvas,dialContext,command,{get:()=>!zoom.disabled&&!atMap()?Number(zoom.value):null,set:value=>{if(Number(zoom.value)!==value){zoom.value=value;draw();}}});
 canvas.addEventListener('pointerdown',bell.unlock);
 $('places').addEventListener('pointerdown',bell.unlock);
 document.addEventListener('pointerdown',fieldAudio.unlock,{passive:true});
 document.addEventListener('keydown',fieldAudio.unlock,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){voice.stop();fieldCues.clear();scene.clear();}fieldAudio.visibility();});
 window.addEventListener('pagehide',fieldAudio.stop);
 function cycle(id,action,modes){
  $(id).onclick=()=>{
   const values=Object.keys(modes);
   const next=values[(values.indexOf($(id).textContent)+1)%values.length];
   showMode(id,next);
   if(battle)send(action,{value:next});
   say(modes[next]);
  };
 }
 cycle('stance','Stance',{Defensive:'Engage close threats.',Normal:'Engage at medium range.',Aggressive:'Engage at long range and contest guarded loot.'});
 cycle('hostility','Default',{Neutral:'Defend the squad if attacked.',Passive:'Never engage players, even when attacked.',Hostile:'Attack players on sight within engagement range.'});
 $('pack').onclick=()=>bag&&showLoot(bag,battle?.state.time??mapTime);
 const closeMore=()=>{if($('more').open)$('more').close();};
 $('moreToggle').onclick=()=>{if(finished)$('reset').click();else $('more').showModal();};
 $('helpToggle').onclick=()=>{closeMore();$('help').showModal();};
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
 zoom.oninput=()=>{if(world&&!zoom.disabled){if(atMap()){fieldCues.clear();fieldAudio.sync({active:!!battle&&!finished,zoomed:false});}draw();}};
 $('enter').onclick=()=>{if(action)command('Loot',action);};
 $('reset').onclick=()=>{closeMore();if(!battle||finished||confirm('Abandon fighters and unsecured loot?'))send('Reset');};
 $('undo').onclick=()=>{closeMore();send('Undo');};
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
