import {createExpedition,startRoom,stepExpedition,advanceRoom,DUNGEON_ROOMS,LAB_REWARDS,expeditionRooms} from '../dungeon-lab.js';
import {createCourse,stepCourse,courseSummary} from '../dungeon-course.js?v=course-1';
import {nextRewardKills} from '../dungeon-progression.js';
import {createDescent,stepDescent} from '../dungeon-descent.js?v=descent-1';
import {STEP,radiusOf} from '../simulation.js?v=engine-360-r16';
import {runtimeTerrainLayers,terrainActive} from '../engine/terrain.js?v=engine-360-r16';
const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d');
const color=['#7bd0b4','#e98673'],labels={bruiser:'B',rogue:'R',ranged:'A'};
let run,paused=false,previous=0,acc=0,lastStatus='',lastHud=-1;
for(const [i,r] of DUNGEON_ROOMS.entries())$('room').add(new Option(r.name,i));
$('room').add(new Option('Connected chambers','-1'));
$('room').add(new Option('Expedition circuit','-2'));
$('room').add(new Option('Procedural descent','-3'));
$('room').value='-3';
function reset(room=-3,connected=false){
 const rawSeed=Number($('seed').value);const seed=Number.isSafeInteger(rawSeed)?rawSeed:8127;
 run=room===-3?createDescent(seed,{utilities:$('utilities').checked,loadout:$('utilities').checked?$('loadout').value:'bare'}):room===-2?createCourse(seed,{utilities:$('utilities').checked}):createExpedition(seed,Math.max(0,room),{connected:room===-1||connected});if(!run.course)startRoom(run);paused=false;acc=0;lastStatus='';lastHud=-1;$('pause').textContent='Pause';refresh()}
function refresh(){
 const b=run.battle,room=run.course?{name:run.descent?'Depth '+run.depth+' / '+run.maxDepth+' · Seed '+run.seed:'Expedition Circuit',description:run.descent?run.layout.lanes+' connected halls · Find the exit to descend. HP, builds and cooldowns carry forward.':'Explore connected halls, encounter resident enemies, reach the exit. No room resets.'}:expeditionRooms(run)[run.room];
 $('description').textContent=room.name+' — '+room.description;
 $('status').textContent=({exploring:'Exploring / engaging',fighting:'Encounter in progress',traveling:'Traveling through the corridor',reward:'Room cleared — choose a reward',complete:'Expedition complete',failed:'Encounter failed or timed out'})[run.status]+' · '+(run.status==='traveling'?run.travelSeconds:b.time).toFixed(1)+'s';
 const allies=b.units.filter(u=>u.owner===0);
 $('party').replaceChildren(...allies.map(u=>{const card=document.createElement('span'),meter=document.createElement('meter');card.textContent=u.type+' '+Math.ceil(u.hp)+'/'+Math.ceil(u.maxHp);meter.max=u.maxHp;meter.value=u.hp;card.append(meter);const inventory=document.createElement('small');inventory.style.display='block';inventory.textContent=u.chassis.modules.map(m=>m.name.replace(/^(Utility|Attack|Tactics|Morphology): /,'')).join(' · ')||'No modules';card.append(inventory);return card}));
 const records=Object.values(b.diagnostics.units);
 $('telemetry').textContent='Attacks: '+b.units.reduce((n,u)=>n+u.combatStats.attacks,0)+' · Replans: '+records.reduce((n,u)=>n+u.replans,0)+' · Stuck events: '+records.reduce((n,u)=>n+u.stuck,0);
 if(run.course){const s=courseSummary(run);$('telemetry').textContent='Discovered '+s.discovered+'/'+s.totalEnemies+' · Cleared '+s.defeated+'/'+s.totalEnemies+' · Checkpoints '+s.checkpoints+'/'+run.layout.checkpoints.length+' · Dash crossings '+s.dashCrossings+' · Wake '+s.wakePatches+(run.descent?' · Total '+(run.elapsed+s.seconds).toFixed(1)+'s':'');}
 if(run.descent){const last=run.rewards.at(-1);$('telemetry').textContent+=' · '+run.loadout+' loadout · Kills '+run.kills+' · Modules '+run.earned+' · Next at '+nextRewardKills(run.earned)+(last?' · Latest '+last.type+': '+last.name:'');}
 if(lastStatus!==run.status){
  lastStatus=run.status;$('rewards').replaceChildren();
  if(run.status==='reward')for(const u of allies.filter(u=>u.hp>0))for(const reward of LAB_REWARDS){
   const button=document.createElement('button');button.textContent=u.type+' · '+reward.name;button.title=reward.detail;
   button.addEventListener('click',()=>{if(advanceRoom(run,u.id%100,reward.key)){acc=0;lastStatus='';lastHud=-1;refresh()}});$('rewards').append(button);
  }
 }
}
const zoneStyle={
 damage:['#a74b34','#ffd6a1','Damage'],
 slow:['#69563a','#f1d1a0','Slow'],
 lethal:['#14151e','#dfc2ed','Lethal'],
 solid:['#353c3b','#ddd0ae','Wall'],
 barrier:['#3b7892','#d2f1ff','Low barrier'],
 obscure:['#768a81','#e5eee5','Fog'],
 beneficial:['#38684b','#cbf5b4','Healing'],
 periodic:['#8e557d','#f8cef1','Pulse']
};
function drawTerrain(b){
 for(const o of runtimeTerrainLayers(b.arena)?.regions||[]){
  const key=o.periodic?'periodic':o.tags[0],style=zoneStyle[key]||zoneStyle.slow;
  const active=terrainActive(o,b.time);
  ctx.globalAlpha=active?.84:.35;
  ctx.fillStyle=style[0];ctx.fillRect(o.x,o.y,o.w,o.h);
  ctx.globalAlpha=1;ctx.strokeStyle=style[1];ctx.lineWidth=1.5;
  ctx.setLineDash(o.periodic&&!active?[5,4]:[]);ctx.strokeRect(o.x+1,o.y+1,o.w-2,o.h-2);ctx.setLineDash([]);
  ctx.fillStyle=style[1];ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px system-ui';
  const text=style[2]+(o.periodic?(active?' ON':' OFF'):'');
  if(o.w<65&&o.h>o.w){
   ctx.save();ctx.translate(o.x+o.w/2,o.y+o.h/2);ctx.rotate(-Math.PI/2);ctx.fillText(text,0,0,o.h-6);ctx.restore();
  }else ctx.fillText(text,o.x+o.w/2,o.y+o.h/2,Math.max(12,o.w-6));
 }
}
function draw(){
 const b=run.battle;ctx.fillStyle='#24271f';ctx.fillRect(0,0,720,520);
 ctx.fillStyle='#575743';ctx.fillRect(20,20,680,480);
 ctx.strokeStyle='#66634d';ctx.lineWidth=1;
 for(let x=20;x<=700;x+=40){ctx.beginPath();ctx.moveTo(x,20);ctx.lineTo(x,500);ctx.stroke()}
 for(let y=20;y<=500;y+=40){ctx.beginPath();ctx.moveTo(20,y);ctx.lineTo(700,y);ctx.stroke()}
 for(const o of b.arena.obstacles){ctx.fillStyle='#2b302c';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.strokeStyle='#a39a7c';ctx.strokeRect(o.x+.5,o.y+.5,o.w-1,o.h-1)}
 drawTerrain(b);
 if(run.course)for(const bridge of run.layout.bridges){const {x,y,w,h}=bridge;ctx.fillStyle='#ad9263';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#e4c68c';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);ctx.lineWidth=1;for(let i=x+5;i<x+w;i+=5){ctx.beginPath();ctx.moveTo(i,y);ctx.lineTo(i,y+h);ctx.stroke();}}
 if(run.course){ctx.fillStyle='#a9ce9c';ctx.strokeStyle='#d0edbb';ctx.lineWidth=2;const goals=run.layout.goals;const minX=Math.min(...goals.map(g=>g.x))-20,minY=Math.min(...goals.map(g=>g.y))-20;ctx.strokeRect(minX,minY,Math.max(...goals.map(g=>g.x))-minX+20,Math.max(...goals.map(g=>g.y))-minY+20);ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(run.descent?'DESCEND':'EXIT',goals[1].x,minY+8);for(const u of b.units.filter(u=>u.owner===0)){const g=goals[u.id];ctx.beginPath();ctx.arc(g.x,g.y,6,0,Math.PI*2);ctx.stroke();}}
 for(const z of b.zones||[]){
  if(z.until<=b.time)continue;
  ctx.beginPath();ctx.arc(z.x,z.y,z.radius,0,Math.PI*2);
  ctx.fillStyle=z.slow?'rgba(116,204,224,.28)':'rgba(230,115,70,.45)';ctx.fill();
  ctx.strokeStyle=z.slow?'#99e9ec':'#ed9b70';ctx.lineWidth=1.5;ctx.stroke();
 }
 for(const u of b.units){
  if(u.hp<=0)continue;
  const assisted=u.assistedRoute?.steps;
  const path=assisted?.length?assisted.map(s=>s.point):u.terrainGoal?.path||u.navigation?.path;
  if($('routes').checked&&path?.length){
   ctx.strokeStyle=color[u.owner];ctx.globalAlpha=.65;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(u.x,u.y);
   for(const p of path)ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
  }
  const r=radiusOf(u);
  if(run.course&&u.owner===1&&!run.discovered.has(u.id))ctx.globalAlpha=.45;
  ctx.beginPath();ctx.arc(u.x,u.y,r,0,Math.PI*2);ctx.fillStyle=color[u.owner];ctx.fill();ctx.strokeStyle='#181c19';ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(u.x+Math.cos(u.facing)*(r+5),u.y+Math.sin(u.facing)*(r+5));ctx.stroke();
  ctx.fillStyle='#17211b';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(labels[u.type],u.x,u.y);
  ctx.fillStyle='#2a211d';ctx.fillRect(u.x-r,u.y-r-9,r*2,4);ctx.fillStyle=color[u.owner];ctx.fillRect(u.x-r,u.y-r-9,r*2*u.hp/u.maxHp,4);ctx.globalAlpha=1;
 }
 for(const p of b.projectiles){ctx.beginPath();ctx.arc(p.x,p.y,p.radius,0,Math.PI*2);ctx.fillStyle='#eedca0';ctx.fill()}
}
function frame(now){
 const elapsed=previous?Math.min(.1,(now-previous)/1000):0;previous=now;
 if(!paused&&['fighting','traveling','exploring'].includes(run.status)){acc+=elapsed;while(acc>=STEP&&['fighting','traveling','exploring'].includes(run.status)){(run.descent?stepDescent:run.course?stepCourse:stepExpedition)(run);acc-=STEP}}
 if(run.battle.tick-lastHud>=6||run.battle.tick<lastHud||lastStatus!==run.status||lastHud<0){refresh();lastHud=run.battle.tick}
 draw();requestAnimationFrame(frame);
}
$('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Resume':'Pause'});
$('restart').addEventListener('click',()=>reset(Number($('room').value)));
$('jump').addEventListener('click',()=>reset(Number($('room').value),false));
$('newseed').addEventListener('click',()=>{$('seed').value=String((Number($('seed').value)||8127)+1);reset(Number($('room').value));});
reset();requestAnimationFrame(frame);
