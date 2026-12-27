// Optional bell challenge, using only real shared shamblers and legal hidden
// placement. Two waves of four; a missing/despawned actor is never a kill.
import {distance} from '../src/simulation.js';
import {findPack} from './extraction-spawning.js';
import {sources} from '../src/expedition/heat.js';
import {undeadBudget} from './extraction-pressure.js';
import {sound,startPatrol} from './extraction-presence.js';

const waveSize=4,total=waveSize*2,challengeLife=150,rewardLife=120;
const living=r=>r.state.units.filter(u=>u.owner!==1&&u.hp>0);
const nearby=(r,p)=>living(r).some(u=>distance(u,p)<1400);
function announce(r,c,text){
 for(const p of r.parties.values())if(!p.done&&p.team.some(u=>u.hp>0&&distance(u,c.point)<900))p.message=text;
}
export function ringFixture(r,cache){
 if(r.bellChallenges.has(cache.center.id)||[...r.bellChallenges.values()].filter(c=>!c.reward).length>=2)return false;
 const c={site:cache.center.id,point:cache.center,cache,ids:new Set(),spawned:0,killed:0,next:r.clock+1,end:r.clock+challengeLife};
 r.bellChallenges.set(c.site,c);
 cache.bellPhase='calling';cache.bellRemaining=total;
 sound(r,c.point,'field-bell');return true;
}
function cancel(r,c){
 for(const u of r.state.units)if(u.fixtureBell===c.site)delete u.fixtureBell;
 c.cache.bellPhase=null;c.cache.bellRemaining=0;c.cache.bellReward=false;
 if(c.reward){c.cache.items=[];c.cache.refillAt=r.clock+90;}
 r.bellChallenges.delete(c.site);
}
function addWave(r,c,cap){
 const heroes=living(r),zombies=r.state.units.filter(u=>u.owner===1&&u.chassis.aiPolicy==='shambler'&&u.hp>0);
 const count=Math.min(waveSize-(c.spawned%waveSize),total-c.spawned);
 // Recruit nearby existing idle roamers first; only open budget is filled
 // through the standard placement classifier and shambler factory.
 const recruits=zombies.filter(u=>!u.eventKind&&u.fixtureBell==null&&!u.attack&&u.focus==null&&distance(u,c.point)<1100)
  .sort((a,b)=>distance(a,c.point)-distance(b,c.point)||a.id-b.id).slice(0,count);
 const free=Math.min(count-recruits.length,cap-zombies.length);
 const positions=free>0?findPack(r,c.point,free,heroes,zombies,sources(r.stock.cycle,r.clock)):[];
 for(const pos of positions){
  r.factory.state.time=Math.min(95,r.clock%600);
  const u=r.factory.live.spawnAt({...pos,bodyMod:r.random()<.5?'skeletal':'withered'});
  if(!u)continue;
  r.factory.state.units.pop();u.id=r.nextId++;delete u.menuSpawnTime;
  u.patrolHome={x:u.x,y:u.y};if(pos.exit)u.patrolExit=pos.exit;
  r.state.units.push(u);startPatrol(r,u,c.point,c.point);recruits.push(u);
 }
 for(const u of recruits){u.fixtureBell=c.site;c.ids.add(u.id);c.spawned++;}
 if(recruits.length){c.cache.bellPhase='wave';announce(r,c,'Bell wave '+Math.min(2,Math.ceil(c.spawned/waveSize))+'/2 · '+(total-c.killed)+' undead remain.');}
 c.next=r.clock+3;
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
   c.reward=true;c.end=r.clock+rewardLife;c.cache.bellPhase='reward';c.cache.bellReward=true;c.cache.bellRemaining=0;c.cache.refillAt=null;
   c.cache.items=[{name:'Royal signet',kind:'relic',value:40},{name:'Amber scarab',kind:'relic',value:30}];
   announce(r,c,'Bell challenge complete · relic chest unlocked.');continue;
  }
  if(r.clock<c.next)continue;
  // Admit an unfinished wave in bounded installments when capacity allows.
  // The next whole wave waits for the previous one to be defeated.
  if(c.spawned<total&&(c.spawned%waveSize||!c.ids.size))addWave(r,c,cap);
 }
}
export function bellDeaths(r,dead){
 for(const u of dead){
  const c=r.bellChallenges.get(u.fixtureBell);
  if(!c||!c.ids.delete(u.id))continue;
  c.killed++;c.cache.bellRemaining=total-c.killed;
  if(!c.ids.size)c.next=r.clock+3;
 }
}
