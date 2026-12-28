import {unlockBell} from './extraction-fixture-bell.js';
// The wave uses the same four-by-four regions as patrols, but checks every
// living fighter, including rivals, rather than one population anchor.
import {chunkOf} from './extraction-pressure.js';
import {shiftSeconds} from '../src/expedition/heat.js';
import {restock} from '../src/expedition/loot.js';
import {deploy} from '../src/expedition/travel.js';
import {searchSites} from '../src/expedition/story-sites.js';

export function refreshStock(r){
 if(Math.floor(r.clock/shiftSeconds)<=r.stock.wave)return;
 const occupied=new Set(),blocked=new Set();
 for(const p of r.parties.values()){
  if(p.done)continue;
  for(const u of p.team)if(u.hp>0)occupied.add(chunkOf(u));
  if(p.room)blocked.add(p.room.id);
 }
 // A doorway or the approach to a fixture may straddle a region boundary.
 for(const site of searchSites(r.world)){
  const c=r.stock.caches.get(site.id);
  if(occupied.has(chunkOf(c.center))||occupied.has(chunkOf(deploy(site.id)))||
    site.plan?.doors.some(d=>occupied.has(chunkOf(deploy(d.id)))))blocked.add(site.id);
 }
 restock(r.stock,r.world,r.clock,blocked);
 r.stock.onChange?.();
}

// Record only depleted slots and cleared bells, never party or combat state.
// A restart in a later wave naturally releases ordinary stock.
export function stockCheckpoint(r){
 const slots=[];
 for(const [id,main] of r.stock.caches){
  const bell=main.bellSpent;
  if(bell){
   const challenge=r.bellChallenges.get(id);
   slots.push([id,-1,main.bellReward?challenge?.end:0]);
   continue;
  }
  let mask=main.refillAt!=null?1:0;
  for(const c of main.side)if(c.refillAt!=null)mask|=1<<c.slot;
  if(mask)slots.push([id,mask]);
 }
 return {epoch:r.epoch,wave:r.stock.wave,slots};
}

export function restoreStock(r,saved){
 if(saved?.epoch!==r.epoch)return;
 for(const [id,mask,until] of saved.slots){
  const main=r.stock.caches.get(id);
  if(!main)continue;
  if(mask===-1){
   main.bellSpent=true;
   if(until>r.clock){
    unlockBell(r,{site:id,point:main.center,cache:main,ids:new Set()},until);
    continue;
   }
  }else if(saved.wave!==r.stock.wave)continue;
  for(const c of [main,...main.side]){
   if(!(mask&(1<<c.slot)))continue;
   c.items=[];c.refillAt=(r.stock.wave+1)*shiftSeconds;
  }
 }
}
