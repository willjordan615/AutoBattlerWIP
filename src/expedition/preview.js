import {installDial} from './dial.js?v=guard2';
import {respondToPressure,directive,contacts,defended,escapePoint,nearestOpen} from './orders.js?v=guard2';
import {sweep,cancelSweep} from './sweep.js?v=orders1';
import {stocked} from './furniture.js?v=orders1';
import {drawRelics,updateRelics} from './relics.js?v=orders1';
import {sources,shiftSeconds,shiftClock} from './heat.js?v=tiers1';
import {paintHeat} from './heat-overlay.js?v=tiers1';
import {pack,restock,searchSeconds,updatePotions,settle} from './loot.js?v=orders1';
import {showLoot} from './loot-panel.js?v=orders1';
let bag,lastStockCheck;
import {fieldSize,cameraBounds,mapFrame,mapPoint} from './viewport.js?v=screen1';
import {resizeBacking} from '../browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {followCamera,nextFighter} from './follow.js?v=sweep1';
import {worldZoomScale} from '../browser/arena-lod.js?v=zoom1';
import {prepareOcclusion} from './occlusion.js?v=fill1';
import {generateWorld,open,W,H} from './world.js?v=houses1';
import {paint,X,Y} from './map.js?v=houses1';
import {scale,landscape,deploy} from './travel.js?v=brush1';
import {prepareCountry} from './countryside.js?v=orders1';
import {concealed,spotted} from './cover.js?v=brush1';
import {encounter,assignPoint,stepBattle,evacuate} from './undead.js?v=guard2';
import {createLiveView} from './live-view.js?v=orders1';
import {STEP,distance} from '../simulation.js?v=engine-360-r16';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
const ground=canvas.cloneNode(),live=createLiveView(g);
const art=new Image(),detail=new Image(),harvest=new Image();
let world,arena,country,battle,order,room,leaving,finished,watch;
const pending=[],camera=followCamera();
const selectors=[0,1,2].map(i=>$('mate'+i));
function selectMate(u){
 if(!u||u.hp<=0||finished)return;
 watch=u.id;
 if(atMap())zoom.value=100;
 draw();
}
function updateMates(){
 selectors.forEach((button,i)=>{
  const u=battle.team[i];
  button.hidden=!u;
  if(!u)return;
  const name=u.type+(battle.team.some(a=>a!==u&&a.type===u.type)?' '+(i+1):'');
  const text=name+' '+Math.max(0,Math.ceil(u.hp));
  if(button.textContent!==text){
   button.textContent=text;
   button.style.setProperty('--hp',Math.max(0,100*u.hp/u.maxHp)+'%');
  }
  button.disabled=finished||u.hp<=0;
  const pressed=String(u.id===watch&&u.hp>0&&!atMap());
  if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
 });
}
const zoom=$('worldZoom');
const atMap=()=>Number(zoom.value)===0;
let last=0,bank=0,timer=0,pace=1;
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
let sheet,paintedShift;
function showMap(){
 const time=battle?.state.time??0;
 if(paintedShift!==Math.floor(time/shiftSeconds)){
  const bg=ground.getContext('2d');
  bg.setTransform(ground.width/720,0,0,ground.height/960,0,0);
  paint(bg,world,art);
  paintHeat(bg,bag.cycle,time);
  paintedShift=Math.floor(time/shiftSeconds);
 }
 g.fillStyle='#26190f';
 g.fillRect(0,0,canvas.width,canvas.height);
 g.drawImage(ground,sheet.x,sheet.y,ground.width,ground.height);
}
function fitField(){
 const b=canvas.getBoundingClientRect();
 if(!b.width||!b.height||!world)return;
 const {width,height}=fieldSize(b.width,b.height);
 resizeBacking(canvas,width,height);
 const hud=$('health').parentElement.getBoundingClientRect();
 const footer=$('status').parentElement.getBoundingClientRect();
 sheet=mapFrame(width,height,(hud.bottom-b.top)*height/b.height,
  (footer.top-b.top)*height/b.height,footer.width<b.width*.8?(footer.left-b.left)*width/b.width:0);
 resizeBacking(ground,Math.round(720*sheet.zoom),Math.round(960*sheet.zoom));
 resizeBacking(country.occlusion.layer,width,height);
 paintedShift=null;
 camera.reset();
}
function draw(){
 if(lost)return;
 if(!battle){showMap();return;}
 const team=living(),state=battle.state;
 const time=Math.floor(state.time);
 const clock=Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
 if($('clock').textContent!==clock)$('clock').textContent=clock;
 const contacts=state.units.filter(u=>u.owner!==0&&spotted(arena,team,u));
 const count=concealed(arena,team);
 const label=atMap()?'Shift '+shiftClock(time):contacts.length?contacts.length+' undead':count?count+' in cover':'';
 if($('cover').textContent!==label)$('cover').textContent=label;
 const lead=team.find(u=>u.id===watch)??nextFighter(battle.team,watch);
 watch=lead?.id??null;
 updateMates();
 if(!atMap()&&lead){
  const {width,height}=canvas;
  const fit=Math.max(width/720,height/960);
  const z=scale*worldZoomScale(fit/scale,Number(zoom.value)/100);
  const rect=camera.frame(watch,cameraBounds(width,height,z,scale,lead),performance.now(),live.reducedMotion);
  const left=rect.left/scale,top=rect.top/scale;
  try{
   if(needsReset){live.reset(battle);needsReset=false;}
   country.drops=bag.drops;
   country.chest=bag.caches.get(room?.id);
   country.time=state.time;liveView={left,top,z};
   live.draw({z,left,top,width,height},country,detail,room?.id,order?.goal,contacts,Math.min(1,bank/STEP));
   return;
  }catch(error){liveView=null;fallback(error);}
 }
 camera.reset();
 showMap();
 g.save();g.translate(sheet.x,sheet.y);g.scale(sheet.zoom,sheet.zoom);
 function dot(x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill();
  g.lineWidth=3;g.strokeStyle='#352317';g.stroke();
 }
 if(order){
  g.save();g.textAlign='center';g.textBaseline='middle';g.font='bold 23px system-ui';
  [order,...pending].forEach(({goal},i)=>{
   dot(X(goal),Y(goal),17,i?'#fff1bf':'#ffbd32');
   g.fillStyle='#352317';g.fillText(String(i+1),X(goal),Y(goal),30);
  });
  g.restore();
 }
 drawRelics(g,bag.drops,15);
 for(const t of contacts)dot(t.x/scale,t.y/scale,8,'#bd3c22');
 for(const u of team)dot(u.x/scale,u.y/scale,8,'#76daff');
 g.restore();
}
let liveView=null,autoRoom=false;
function stopTasks(){
 cancelSweep(bag);bag.indoorDrop=null;
 pending.length=0;room=order=null;leaving=autoRoom=false;
 assignPoint(battle,null);
}
function moveNow(mode,goal,point){
 if(goal==null)return;
 stopTasks();
 directive(battle,mode);
 order={goal,extract:mode==='Extract',forced:mode==='Flee'||mode==='Extract',name:mode==='Flee'?'safety':'marked ground'};
 assignPoint(battle,goal);
 if(point){
  const plan=battle.state.exploration;
  plan.march={...point,id:goal};
  const party=living();
  party.forEach((u,i)=>{plan.goals[u.id]={x:point.x+(i-(party.length-1)/2)*48,y:point.y};});
 }
 say(mode==='Extract'?'Extracting at Crown Gate.':mode==='Flee'?'Fleeing. Searches and pursuit cancelled.':'Rallying at marked ground.');
 controls();draw();
}
function enterSite(site,automatic){
 if(!site||defended(battle)){say('Guarded area. Choose Aggressive to contest it.');return;}
 room=site;leaving=false;autoRoom=automatic;
 directive(battle,'Loot');assignPoint(battle,room.id-W);
 if(!automatic){zoom.value=100;watch=living()[0].id;}
 say(stocked(bag.caches.get(room.id))?'Searching '+room.name+'.':room.name+' is empty.');
 controls();
}
function leaveSite(){
 cancelSweep(bag);bag.indoorDrop=null;leaving=true;
 directive(battle,'Rally');assignPoint(battle,room.id);
 say('Regrouping outside.');controls();
}
function localPolicy(){
 if(order?.forced||leaving||battle.directive==='Hold')return;
 // A defensive squad may decline to loot but must never flee automatically.
 if(defended(battle))return;
 if(room||order?.drop||battle.directive==='Flee')return;
 const site=world.rooms.find(s=>stocked(bag.caches.get(s.id))&&living().some(u=>
  u.focus==null&&!u.attack&&!u.cast&&distance(u,deploy(s.id))<245));
 if(!site)return;
 if(order&&order.goal!==site.id)pending.unshift(order);
 order=null;enterSite(site,true);
}
function dialContext(cx,cy){
 if(!battle||finished)return null;
 const rect=canvas.getBoundingClientRect();
 const px=(cx-rect.left)*canvas.width/rect.width,py=(cy-rect.top)*canvas.height/rect.height;
 const p=atMap()||!liveView?mapPoint(sheet,px,py):
  {x:liveView.left+px/liveView.z,y:liveView.top+py/liveView.z};
 const point={x:p.x*scale,y:p.y*scale};
 const site=world.rooms.find(s=>distance(point,deploy(s.id-W))<450||distance(point,deploy(s.id))<260);
 const goal=nearestOpen(world,point);
 return {point,site,goal,name:site?.name??battle.stance,
  action:room?'Leave':site?'Loot':'Search',canLoot:!!room||!!site||!!doorway()};
}
function command(key,target){
 if(!battle||finished)return;
 if(key==='Extract')return moveNow(key,world.sites.find(s=>s.kind==='exit').id);
 if(key==='Flee')return moveNow(key,escapePoint(battle,world,target.point));
 if(key==='Hold'){
  stopTasks();directive(battle,'Hold');
  for(const u of living())battle.state.exploration.goals[u.id]={x:u.x,y:u.y};
  say('Holding position. Local defense only.');controls();draw();return;
 }
 if(key==='Loot'){
  if(room){leaveSite();return;}
  const site=target.site??doorway();
  if(!site)return;
  if(defended(battle)){say('Guarded area. Choose Aggressive to contest it.');return;}
  if(doorway()===site){enterSite(site,false);return;}
  moveNow('Rally',site.id);order.name=site.name;return;
 }
 if(target.goal==null){say('Choose accessible ground.');return;}
 const exact=!atMap()&&distance(target.point,deploy(target.goal))<145;
 moveNow('Rally',target.goal,exact?target.point:null);
}
function doorway(){
 return battle&&!order&&world.rooms.find(r=>living().some(u=>distance(u,deploy(r.id))<100));
}
function controls(){
 const tool=$('orderTool'),hide=!battle||!!finished;
 if(tool.hidden!==hide)tool.hidden=hide;
 $('stance').disabled=finished;
 $('enter').disabled=finished||leaving||(!room&&!doorway());
 $('enter').textContent=room?'Leave':'Enter';
 zoom.disabled=!battle||finished;
 $('hold').disabled=finished||!battle; $('undo').disabled=finished||!order;
 $('places').disabled=finished||(!!room&&!leaving);
 $('travel').disabled=!battle||finished||!!order?.extract;
}
function reset(){
 bag=pack(world);paintedShift=null;fillPlaces();roomLabels(0);lastStockCheck=-1;$('pack').textContent='Loot · 0';
 pending.length=0;cancelAnimationFrame(timer);bank=0;battle=order=room=watch=null;leaving=false;
 finished=false;zoom.value=0;
 $('clock').textContent='0:00';camera.reset();selectors.forEach(button=>button.hidden=true);$('cover').textContent='';
 say('Choose a watch post. Red +150 Crowns · Gold +50, next in line.');
 $('places').value='';controls();draw();
}
function issue(id,extract=false){
 if(finished||(room&&!leaving)||!open(world,id))return;
 if(leaving){room=null;leaving=false;}
 const site=world.sites.find(s=>s.id===id)??world.cottages.find(s=>s.id===id);
 if(!battle){
  if(site?.kind!=='start'){say('Choose a blue watch post first.');return;}
  battle=encounter(arena,deploy(id),world.seed,globalThis.localStorage,bag.cycle);
  battle.stance=$('stance').textContent;directive(battle,'Rally');needsReset=true;zoom.value=100;last=performance.now();timer=requestAnimationFrame(frame);
  say('Tap Orders, then a point on the field or map. Long press also works.');controls();draw();return;
 }
 const point={goal:id,extract,name:site?.name||'marked ground'};
 if(extract)pending.length=0;
 else if(order&&!order.extract){
  if(!(pending.at(-1)??order).drop&&(pending.at(-1)??order).goal===id)return;
  pending.push(point);describe();draw();return;
 }
 begin(point);
}
function describe(){
 say(order.extract?'Extracting at Crown Gate.':'Rallying at '+order.name+'. '+(pending.length?pending.length+' queued.':'Tap the tac map to add POIs.'));
}
function begin(point){
 directive(battle,'Rally');order=point;assignPoint(battle,order.goal);describe();controls();draw();
}
function frame(now){
 try{advance(now);}
 catch(error){finished=true;report('Playback stopped',error);controls();}
}
function advance(now){
 if(document.hidden||lost||$('inventory').open||$('dial').open){last=now;timer=requestAnimationFrame(frame);return;}
 bank+=Math.min(.08,Math.max(0,(now-last)/1000))*(battle.engaged||bag.search?1:pace);last=now;
 while(bank>=STEP&&!finished){
  bank-=STEP;
  if(battle.state.tick%6===0)localPolicy();
  updatePotions(bag,battle);
  respondToPressure(battle,world);
  const dead=stepBattle(battle);
  const notice=updateRelics(bag,battle,dead);
  if(notice){
   $('pack').textContent='Loot · '+bag.value;
   say(notice);
  }
  if(bag.indoorDrop&&!bag.drops.includes(bag.indoorDrop)){
   bag.indoorDrop=null;
   assignPoint(battle,room.id-W);
  }
  if(order?.drop&&!bag.drops.includes(order.drop)){
   order=null;
   assignPoint(battle,null);
   if(pending.length)begin(pending.shift());
  }
  if(!needsReset){
   try{live.capture(battle.state,dead);}catch(error){fallback(error);}
  }
  if(battle.live.finished){
   finished=true;settle(bag,false);
   say(battle.escaped?battle.escaped+' escaped. Remaining squad lost the haul.':'Squad defeated. Haul lost. Reset to deploy again.');break;
  }
  if(evacuate(battle)){
   if(!living().length){
    finished=true;order=null;settle(bag,true);
    say('Extracted at Crown Gate. Reset to deploy again.');break;
   }
   say(battle.escaped+' safe. '+living().length+' still extracting.');
  }
  if(Math.floor(battle.state.time)!==lastStockCheck){
   lastStockCheck=Math.floor(battle.state.time);
   const ready=restock(bag,world,battle.state.time,room?.id);
   if(ready.length||lastStockCheck%shiftSeconds===0)roomLabels(battle.state.time);
  }
  if(room&&!leaving&&!bag.indoorDrop){
   const searching=bag.search;
   const finds=sweep(bag,battle,room);
   if(finds.length){
    $('pack').textContent='Loot · '+bag.value;
    say('Found '+finds.length+' items · +'+finds.reduce((n,i)=>n+i.value,0)+' Crowns.');
    roomLabels(battle.state.time);
    if(autoRoom&&!stocked(bag.caches.get(room.id)))leaveSite();
   }else if(searching&&!bag.search){
    say('Search interrupted. Retrying when clear.');
   }else if(bag.search){
    const left=Math.ceil(searchSeconds-(battle.state.time-bag.search.start));
    const message=bag.search.name+' searching '+bag.search.type+' · '+left+'s';
    if($('status').textContent!==message)say(message);
    bank=Math.min(bank,STEP);
   }
  }
  const goals=battle.state.exploration.goals;
  if(room&&leaving&&living().every(u=>distance(u,goals[u.id])<45)){
   room=null;leaving=autoRoom=false;
   if(pending.length){begin(pending.shift());continue;}
   say('Back outside. Choose another rally point.');
  }
  if(order&&!order.extract&&!order.drop&&living().every(u=>distance(u,goals[u.id])<45)&&(order.forced||!battle.engaged)){
   if(battle.directive==='Flee'&&contacts(battle).length){moveNow('Flee',escapePoint(battle,world,living()[0]));continue;}
   if(battle.directive==='Flee')directive(battle,'Hold');
   if(pending.length){begin(pending.shift());continue;}
   order=null;
   say(doorway()?'At '+doorway().name+'. Choose Enter to move the squad inside.':'Holding the rally point.');
  }
  if(battle.engaged)bank=Math.min(bank,STEP);
 }
 controls();draw();
 if(finished&&bag.result)showLoot(bag,battle.state.time);
 if(!finished)timer=requestAnimationFrame(frame);
}
function load(seed){
 $('seed').value=seed;world=generateWorld(seed);arena=landscape(world);
 country=prepareCountry(world,art,country?.base??canvas.cloneNode());country.harvest=harvest;country.occlusion=prepareOcclusion(harvest,world.seed);
 fitField();
 history.replaceState(null,'','?seed='+seed);reset();
}
function roomLabels(time){
 const hot=sources(bag.cycle,time);
 for(const option of $('places').options){
  const id=Number(option.value),cache=bag.caches.get(id);
  if(!cache)continue;
  const site=world.rooms.find(r=>r.id===id);
  const status=!stocked(cache)?'searched':cache.cycle?'restocked':'enterable';
  option.textContent=(hot[0].id===id?'Primary +150 · ':hot[1].id===id?'Next +50 · ':'')+site.name+' · '+status;
 }
}
function fillPlaces(){
 $('places').replaceChildren(new Option('Landmark',''));
 for(const s of [...world.sites,...world.cottages])$('places').add(new Option(s.name+' · '+(world.rooms.includes(s)?'enterable':s.kind),String(s.id)));
 world.fields.forEach((f,i)=>$('places').add(new Option('Wheat field '+(i+1),String(f.id))));
}
function start(){
 installDial(canvas,dialContext,command);
 const stance=$('stance');
 stance.onclick=()=>{
  const modes=['Defensive','Normal','Aggressive'];
  const next=modes[(modes.indexOf(stance.textContent)+1)%modes.length];
  stance.dataset.mode=stance.textContent=next;
  if(battle){battle.stance=next;directive(battle,battle.directive);}
  say(({Normal:'Normal · Avoid hordes and search nearby rooms.',Aggressive:'Aggressive · Contest guarded objectives.',Defensive:'Defensive · Withdraw on sight.'})[next]);
 };
 $('pack').onclick=()=>showLoot(bag,battle?.state.time??0);
 if(typeof ResizeObserver==='function'){
  const resize=new ResizeObserver(()=>{if(world&&!lost){fitField();draw();}});
  for(const node of [canvas,$('health').parentElement,$('status').parentElement])resize.observe(node);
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
 load(Number(new URLSearchParams(location.search).get('seed')??617)>>>0);
 selectors.forEach((button,i)=>button.onclick=()=>selectMate(battle?.team[i]));
 canvas.onclick=e=>{
  if(finished)return;
  const b=canvas.getBoundingClientRect();
  const {x,y}=mapPoint(sheet,(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height);
  if(!atMap()){
   selectMate(nextFighter(battle.team,watch));return;
  }
  if(x<0||x>=720||y<0||y>=960)return;
  const drop=bag.drops.find(d=>Math.hypot(x-d.x/scale,y-d.y/scale)<19);
  if(drop&&battle&&!leaving){
   if(order?.forced){say('Cancel Flee or Extract before recovering relics.');return;}
   if(room&&distance(drop,deploy(room.id-W))>280){say('Leave the building first.');return;}
   if(room){
    cancelSweep(bag);bag.indoorDrop=drop;
   }else{
    if(order&&!order.drop)pending.unshift(order);
    order={drop,goal:Math.floor(drop.y/(20*scale))*W+Math.floor(drop.x/(20*scale)),name:'dropped relics'};
   }
   assignPoint(battle,null);
   for(const u of living())battle.state.exploration.goals[u.id]={x:drop.x,y:drop.y};
   say('Recovering relics worth '+drop.value+' Crowns.');controls();draw();return;
  }
  const unit=battle&&living().find(u=>Math.hypot(x-u.x/scale,y-u.y/scale)<17);
  if(unit){selectMate(unit);return;}
  const site=world.cottages.find(s=>Math.abs(X(s.id)-x)<20&&y>=Y(s.id)-36&&y<=Y(s.id)+6)??world.sites.find(s=>Math.abs(X(s.id)-x)<(battle?30:50)&&y>=Y(s.id)-62&&y<=Y(s.id)+(battle?6:34));
  if(x>=0&&x<720&&y>=0&&y<960)issue(site?.id??Math.floor(y/20)*W+Math.floor(x/20));
 };
 $('places').onchange=e=>{if(e.target.value)issue(Number(e.target.value));e.target.value='';};
 zoom.oninput=()=>{if(!zoom.disabled)draw();};
 $('enter').onclick=()=>room?leaveSite():enterSite(doorway(),false);
 $('reset').onclick=reset;
 $('pace').onclick=()=>{pace=pace===8?1:pace===1?4:8;$('pace').textContent=pace+'×';};
 $('undo').onclick=()=>{
  if(!pending.length){$('hold').onclick();return;}
  pending.pop();describe();draw();
 };
 $('hold').onclick=()=>command('Hold');
 $('travel').onclick=()=>command('Extract');
 $('load').onclick=()=>{if($('seed').value&&$('seed').reportValidity())load(Number($('seed').value));};
 $('new').onclick=()=>load(Math.floor(Math.random()*4294967296));
}
function loadArt(image,src){
 return new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=src;});
}
Promise.all([loadArt(harvest,'./assets/art/arena-skins/expedition/harvest.webp'),loadArt(art,'./assets/art/expedition.webp'),
 loadArt(detail,'./assets/art/arena-skins/expedition/country.webp'),live.prepare()])
 .then(start).catch(error=>{console.error(error);say('Terrain or fighters failed to load. Refresh to retry.');});
