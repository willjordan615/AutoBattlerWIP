import {drawRelics,updateRelics} from './relics.js?v=drops1';
import {sources,shiftSeconds,shiftClock} from './heat.js?v=tiers1';
import {paintHeat} from './heat-overlay.js?v=tiers1';
import {pack,collect,restock,searchSeconds,updatePotions,settle} from './loot.js?v=drops1';
import {showLoot} from './loot-panel.js?v=drops1';
let bag,lastStockCheck;
import {fieldSize,cameraBounds,mapFrame,mapPoint} from './viewport.js?v=screen1';
import {resizeBacking} from '../browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {followCamera,nextFighter} from './follow.js?v=sweep1';
import {worldZoomScale} from '../browser/arena-lod.js?v=zoom1';
import {prepareOcclusion} from './occlusion.js?v=fill1';
import {generateWorld,open,W,H} from './world.js?v=houses1';
import {paint,X,Y} from './map.js?v=houses1';
import {scale,landscape,deploy} from './travel.js?v=brush1';
import {prepareCountry} from './countryside.js?v=drops1';
import {concealed,spotted} from './cover.js?v=brush1';
import {encounter,assignPoint,stepBattle} from './undead.js?v=tiers1';
import {createLiveView} from './live-view.js?v=drops1';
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
   country.progress=bag.search?(state.time-bag.search.start)/searchSeconds:0;
   live.draw({z,left,top,width,height},country,detail,room?.id,order?.goal,contacts,Math.min(1,bank/STEP));
   return;
  }catch(error){fallback(error);}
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
function doorway(){
 return battle&&!order&&world.rooms.find(r=>living().some(u=>distance(u,deploy(r.id))<100));
}
function controls(){
 $('enter').disabled=finished||leaving||(!room&&!doorway());
 $('enter').textContent=room?'Leave':'Enter';
 zoom.disabled=!battle||finished;
 $('hold').disabled=$('undo').disabled=finished||!order;
 $('places').disabled=finished||(!!room&&!leaving);
 $('travel').disabled=!battle||finished||!!order?.extract||(!!room&&!leaving);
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
  needsReset=true;zoom.value=100;last=performance.now();timer=requestAnimationFrame(frame);
  say('Enter buildings for loot. Extract at Crown Gate to bank Crowns.');controls();draw();return;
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
 order=point;assignPoint(battle,order.goal);describe();controls();draw();
}
function frame(now){
 try{advance(now);}
 catch(error){finished=true;report('Playback stopped',error);controls();}
}
function advance(now){
 if(document.hidden||lost||$('inventory').open){last=now;timer=requestAnimationFrame(frame);return;}
 bank+=Math.min(.08,Math.max(0,(now-last)/1000))*(battle.engaged||bag.search?1:pace);last=now;
 while(bank>=STEP&&!finished){
  bank-=STEP;
  updatePotions(bag,battle);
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
  if(battle.live.finished){finished=true;settle(bag,false);say('Squad defeated. Haul lost. Reset to deploy again.');break;}
  if(Math.floor(battle.state.time)!==lastStockCheck){
   lastStockCheck=Math.floor(battle.state.time);
   const ready=restock(bag,world,battle.state.time,room?.id);
   if(ready.length||lastStockCheck%shiftSeconds===0)roomLabels(battle.state.time);
  }
  if(room&&!leaving&&!bag.indoorDrop){
   const searching=bag.search;
   const finds=collect(bag,battle,room);
   if(finds){
    $('pack').textContent='Loot · '+bag.value;
    say(finds[0].looter+' found '+finds.map(i=>i.name+' +'+i.value).join(' · '));
    roomLabels(battle.state.time);
   }else if(searching&&!bag.search){
    say('Search interrupted. Retrying when clear.');
   }else if(bag.search){
    const left=Math.ceil(searchSeconds-(battle.state.time-bag.search.start));
    const message=bag.search.name+' opening chest · '+left+'s';
    if($('status').textContent!==message)say(message);
    bank=Math.min(bank,STEP);
   }
  }
  const goals=battle.state.exploration.goals;
  if(room&&leaving&&living().every(u=>distance(u,goals[u.id])<45)){
   room=null;leaving=false;say('Back outside. Choose another rally point.');
  }
  if(order&&!order.drop&&living().every(u=>distance(u,goals[u.id])<45)&&!battle.engaged){
   if(pending.length){begin(pending.shift());continue;}
   finished=order.extract;order=null;
   if(finished)settle(bag,true);
   say(finished?'Extracted at Crown Gate. Reset to deploy again.':doorway()?'At '+doorway().name+'. Choose Enter to move the squad inside.':'Holding the rally point.');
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
  const status=cache.refillAt!=null?'searched':cache.cycle?'restocked':'enterable';
  option.textContent=(hot[0].id===id?'Primary +150 · ':hot[1].id===id?'Next +50 · ':'')+site.name+' · '+status;
 }
}
function fillPlaces(){
 $('places').replaceChildren(new Option('Landmark',''));
 for(const s of [...world.sites,...world.cottages])$('places').add(new Option(s.name+' · '+(world.rooms.includes(s)?'enterable':s.kind),String(s.id)));
 world.fields.forEach((f,i)=>$('places').add(new Option('Wheat field '+(i+1),String(f.id))));
}
function start(){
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
   if(room&&distance(drop,deploy(room.id-W))>280){say('Leave the building first.');return;}
   if(room){
    bag.search=null;bag.indoorDrop=drop;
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
 $('enter').onclick=()=>{
  if(!room){
   room=doorway();if(!room)return;
   const p=deploy(room.id);
   const scout=living().sort((a,b)=>distance(a,p)-distance(b,p))[0];watch=scout.id;zoom.value=100;leaving=false;
  }else {leaving=true;bag.search=null;bag.indoorDrop=null;}
  assignPoint(battle,leaving?room.id:room.id-W);
  say(leaving?'Regrouping outside.':bag.caches.get(room.id).refillAt==null?'Approaching the chest in '+room.name+'.':'Empty chest. Return after it restocks.');controls();
 };
 $('reset').onclick=reset;
 $('pace').onclick=()=>{pace=pace===8?1:pace===1?4:8;$('pace').textContent=pace+'×';};
 $('undo').onclick=()=>{
  if(!pending.length){$('hold').onclick();return;}
  pending.pop();describe();draw();
 };
 $('hold').onclick=()=>{pending.length=0;order=null;assignPoint(battle,null);say('Holding position. Combat remains active.');controls();};
 $('travel').onclick=()=>issue(world.sites.find(s=>s.kind==='exit').id,true);
 $('load').onclick=()=>{if($('seed').value&&$('seed').reportValidity())load(Number($('seed').value));};
 $('new').onclick=()=>load(Math.floor(Math.random()*4294967296));
}
function loadArt(image,src){
 return new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=src;});
}
Promise.all([loadArt(harvest,'./assets/art/arena-skins/expedition/harvest.webp'),loadArt(art,'./assets/art/expedition.webp'),
 loadArt(detail,'./assets/art/arena-skins/expedition/country.webp'),live.prepare()])
 .then(start).catch(error=>{console.error(error);say('Terrain or fighters failed to load. Refresh to retry.');});
