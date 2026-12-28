// Optional bell challenge, using only real shared shamblers and legal hidden
// placement. Three escalating mass-clearing waves; missing actors are never kills.
import {distance} from '../src/simulation.js';
import {findLargePatrol} from './extraction-spawning.js';
import {nextWave} from '../src/expedition/loot.js';
import {sources} from '../src/expedition/heat.js';
import {undeadBudget} from './extraction-pressure.js';
import {sound,startPatrol} from './extraction-presence.js';

export const bellWaves=Object.freeze([10,14,18]);
const total=bellWaves.reduce((a,b)=>a+b,0),challengeLife=300,rewardLife=120;
const waveEnd=i=>bellWaves.slice(0,i+1).reduce((a,b)=>a+b,0);
const living=r=>r.state.units.filter(u=>u.owner!==1&&u.hp>0);
const nearby=(r,p)=>living(r).some(u=>distance(u,p)<1400);
function announce(r,c,text){
 for(const p of r.parties.values())if(!p.done&&p.team.some(u=>u.hp>0&&distance(u,c.point)<900))p.message=text;
}
export function ringFixture(r,cache){
 if(cache.bellSpent||cache.refillAt!=null||r.bellChallenges.has(cache.center.id)||[...r.bellChallenges.values()].filter(c=>!c.reward).length>=2)return false;
 const c={site:cache.center.id,point:cache.center,cache,ids:new Set(),spawned:0,killed:0,wave:0,target:bellWaves[0],next:r.clock+3,end:r.clock+challengeLife};
 r.bellChallenges.set(c.site,c);
 cache.bellPhase='calling';cache.bellRemaining=total;
 sound(r,c.point,'field-bell');return true;
}
function cancel(r,c){
 for(const u of r.state.units)if(u.fixtureBell===c.site)delete u.fixtureBell;
 c.cache.bellPhase=null;c.cache.bellRemaining=0;c.cache.bellReward=false;
 if(c.reward)c.cache.items=[];
 c.cache.refillAt=nextWave(r.clock);r.stock.onChange?.();
 r.bellChallenges.delete(c.site);
}
function addWave(r,c,cap){
 const heroes=living(r),zombies=r.state.units.filter(u=>u.owner===1&&u.chassis.aiPolicy==='shambler'&&u.hp>0);
 const count=c.target-c.spawned;
 // Recruit nearby existing idle roamers first; only open budget is filled
 // through the standard placement classifier and shambler factory.
 const recruits=zombies.filter(u=>!u.eventKind&&u.fixtureBell==null&&!u.attack&&u.focus==null&&distance(u,c.point)<1100)
  .sort((a,b)=>distance(a,c.point)-distance(b,c.point)||a.id-b.id).slice(0,count);
 const needed=count-recruits.length;
 // Wait for capacity instead of turning a mass encounter into a trickle.
 if(needed>cap-zombies.length){c.next=r.clock+3;return;}
 const positions=[],hot=sources(r.stock.cycle,r.clock);
 // Use compact ranks, with a few bounded attempts to complete a wave
 // around occupied scenery. No partial wave is released just because a
 // placement search failed; this preserves the burst of area targets.
 for(let attempt=0;attempt<4&&positions.length<needed;attempt++){
  positions.push(...findLargePatrol(r,c.point,needed-positions.length,heroes,[...zombies,...positions],hot));
 }
 if(positions.length<needed){c.next=r.clock+3;return;}
 for(const pos of positions){
  r.factory.state.time=Math.min(95,r.clock%600);
  const u=r.factory.live.spawnAt({...pos,bodyMod:r.random()<.5?'skeletal':'withered'});
  if(!u)continue;
  r.factory.state.units.pop();u.id=r.nextId++;delete u.menuSpawnTime;
  u.patrolHome={x:u.x,y:u.y};if(pos.exit)u.patrolExit=pos.exit;
  r.state.units.push(u);startPatrol(r,u,c.point,c.point);recruits.push(u);
 }
 for(const u of recruits){u.fixtureBell=c.site;c.ids.add(u.id);c.spawned++;}
 if(recruits.length){c.cache.bellPhase='wave';sound(r,c.point,'field-bell');announce(r,c,'Bell wave '+(c.wave+1)+'/'+bellWaves.length+' · '+(c.target-c.killed)+' in this wave.');}
 c.next=r.clock+3;
}
// One shared reward per tower, even if the chest expires unclaimed.
export function unlockBell(r,c,end){
 r.bellChallenges.set(c.site,c);
 c.reward=true;c.end=end;
 Object.assign(c.cache,{bellSpent:true,bellPhase:'reward',bellReward:true,bellRemaining:0,refillAt:null});
 c.cache.items=[{name:'Royal signet',kind:'relic',value:75},{name:'Amber scarab',kind:'relic',value:65},{name:'Silver astrolabe',kind:'relic',value:80}];
 r.stock.onChange?.();
}
export function updateBellChallenges(r,cap=undeadBudget){
 for(const c of r.bellChallenges.values()){
  if(c.reward){
   if(!c.cache.bellReward){r.bellChallenges.delete(c.site);continue;}
   if(r.clock>=c.end)cancel(r,c);
   continue;
  }
  if(r.clock>=c.end||!nearby(r,c.point)||[...c.ids].some(id=>!r.state.units.some(u=>u.id===id&&u.hp>0))){announce(r,c,'Bell challenge ended · no relic chest.');cancel(r,c);continue;}
  if(c.killed===total){
   unlockBell(r,c,r.clock+rewardLife);
   announce(r,c,'Bell challenge complete · relic chest unlocked.');continue;
  }
  if(r.clock<c.next)continue;
  if(c.spawned<c.target)addWave(r,c,cap);
 }
}
export function bellDeaths(r,dead){
 for(const u of dead){
  const c=r.bellChallenges.get(u.fixtureBell);
  if(!c||!c.ids.delete(u.id))continue;
  c.killed++;c.cache.bellRemaining=total-c.killed;
  if(!c.ids.size&&c.killed===c.target&&c.wave+1<bellWaves.length){
   c.wave++;c.target=waveEnd(c.wave);c.next=r.clock+6;
   c.cache.bellPhase='calling';
   announce(r,c,'Bell wave '+c.wave+'/'+bellWaves.length+' cleared · next wave approaching.');
  }
 }
}
