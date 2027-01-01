// Same map and orders as profile.js. The normal worker remains authoritative.
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../../server/extraction-world.js';
import {command} from '../../server/extraction-party.js';
import {regionPlanner} from './regions.js';

const epoch=Number(process.argv[2]??128);
const steps=Number(process.argv[3]??150);
assert.ok(Number.isSafeInteger(epoch)&&epoch>=0&&Number.isInteger(steps)&&steps>0&&steps<=900);
for(const layout of ['spread','crowded']){
 const world=createWorld(epoch),plan=regionPlanner(),humans=new Set(),costs=[],histogram={};
 const posts=world.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<20;i++){
  const post=layout==='spread'?i%posts.length:0;
  const p=join(world,String(i),{goal:posts[post].id});
  humans.add(p.owner);
  command(p,{action:'Rally',goal:posts[(post+1)%posts.length].id});
 }
 let crossLinks=0,largest=0,peak=0,activeMin=20;
 for(let i=0;i<steps;i++){
  const start=performance.now(),groups=plan(world.state);
  costs.push(performance.now()-start);
  const counts=groups.map(g=>g.owners.filter(id=>humans.has(id)).length).filter(Boolean);
  histogram[counts.length]=(histogram[counts.length]??0)+1;
  activeMin=Math.min(activeMin,counts.reduce((a,b)=>a+b,0));
  largest=Math.max(largest,...counts);
  peak=Math.max(peak,world.state.units.length);
  const before=new Map();
  groups.forEach((group,index)=>{for(const id of group.actors)before.set(id,index);});
  advance(world,(i+1)/10,.1);
  // Flag observed target links between previously separate groups.
  for(const u of world.state.units){
   if(!before.has(u.id))continue;
   for(const target of [u.focus,u.attack?.targetId,u.cast?.targetId,u.cast?.enemyId,u.hookPull?.sourceId]){
    if(before.has(target)&&before.get(u.id)!==before.get(target))crossLinks++;
   }
  }
 }
 costs.sort((a,b)=>a-b);
 console.log(JSON.stringify({epoch,steps,layout,peak,activeMin,largestSquadGroup:largest,
  crossLinks,ticksByPlayerGroupCount:histogram,plannerP95Ms:+costs[Math.ceil(.95*steps)-1].toFixed(3)}));
}
