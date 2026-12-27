import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';
import {canImprove} from './cargo.js?v=settlement1';
import {fixtureTypes} from './fixtures.js?v=mobile16f';

const wounded=u=>u.hp>0&&u.hp<u.maxHp*.95;
const protectedNow=(u,time)=>u.shield>0&&u.shieldUntil>time;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function fixtureUseful(b,site,cache,automatic=false){
 if(!site.fixture)return true;
 if(!cache||cache.refillAt!=null)return false;
 if(site.fixture==='bell')return cache.bellReward?cache.items.some(i=>b.team.some(u=>u.hp>0&&canImprove(b.bag,b,i,u))):!automatic&&!cache.bellPhase;
 if(site.fixture==='well'||site.fixture==='campfire')return b.team.some(wounded);
 if(site.fixture==='shrine')return b.team.some(u=>u.hp>0&&!protectedNow(u,b.state.time));
 return cache.items.some(i=>b.team.some(u=>u.hp>0&&canImprove(b.bag,b,i,u)));
}
export function applyFixture(b,site,cache,worker){
 const time=b.state.time,near=b.team.filter(u=>u.hp>0&&distance(u,cache.center)<240&&!(u.stasisUntil>time)&&physicalLineClear(u,cache.center,b.arena,1));
 const heal=(u,fraction)=>{
  const before=u.hp;u.hp=Math.min(u.maxHp,u.hp+u.maxHp*fraction);
  const amount=u.hp-before;
  if(amount>0){
   if(u.combatStats)u.combatStats.healing=(u.combatStats.healing||0)+amount;
   b.state.visualEvents?.push({kind:'heal',ability:'terrain',targetId:u.id,owner:u.owner,x:u.x,y:u.y,value:amount});
  }
  return amount;
 };
 let message;
 if(site.fixture==='well'){
  const patient=near.filter(wounded).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.id-b.id)[0];
  if(patient)message='Well · restored '+Math.round(heal(patient,.25))+' HP.';
 }else if(site.fixture==='campfire'){
  const healed=near.filter(wounded).reduce((n,u)=>n+heal(u,.14),0);
  if(healed>0)message='Campfire · recovered '+Math.round(healed)+' HP.';
 }else if(site.fixture==='shrine'){
  const targets=near.filter(u=>!protectedNow(u,time));
  for(const u of targets){u.shield=15;u.shieldUntil=time+25;delete u.shieldSource;}
  if(targets.length)message='Shrine · warded '+targets.length+' fighter'+(targets.length===1?'':'s')+' for 25s.';
 }else if(site.fixture==='bell'){
  if(!b.signalFixture?.(cache)){cache.refillAt=(b.fixtureClock?.()??time)+10;b.message='Bell challenge unavailable · try again shortly.';return false;}
  message='Bell rung · three large waves incoming. Defeat all 42 undead to unlock a relic chest.';
 }
 if(!message)return false;
 b.message=message;
 return true;
}
export const fixtureCooldown=site=>fixtureTypes[site.fixture]?.cooldown??120;
