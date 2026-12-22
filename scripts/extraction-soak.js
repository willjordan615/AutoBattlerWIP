// Accelerated world clock, one continuously occupied seat. No network or bank.
import assert from 'node:assert/strict';
import {advance,createWorld,join,leave,lifetime,rotation} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {finishRun} from '../server/extraction-exit.js';
import {snapshot} from '../server/extraction-stream.js';
import {deploy} from '../src/expedition/travel.js';
import {distance,STEP} from '../src/simulation.js';

const r=createWorld(128),posts=r.world.sites.filter(s=>s.kind==='start');
let stranded=0,runs=0,dead=0,escaped=0,secured=0,lost=0,firstHits=0,quiet=0,peak=0;
const started=performance.now();
for(let i=0;i<Math.round(lifetime/STEP);i++){
 const t=i*STEP;
 let p=r.parties.get('solo');
 if(!p){
  const post=posts[runs++%posts.length];
  p=join(r,'solo',{goal:post.id});
  const d=s=>distance(deploy(post.id),deploy(s.id));
  const site=[...r.world.stashes].sort((a,b)=>d(a)-d(b))[0];
  command(p,{action:'Loot',goal:site.id});
 }
 if(i%30===0&&t-p.risk.started>=60)command(p,{action:'Extract'});
 const hp=p.team.reduce((n,u)=>n+u.hp,0);
 advance(r,t);
 if(p.team.reduce((n,u)=>n+u.hp,0)<hp&&!p.risk.escaped){
  if(!p.hit){firstHits++;quiet+=t-p.risk.started;p.hit=true;}
 }
 if(i%30===0){
  JSON.stringify(snapshot(r,p));
  peak=Math.max(peak,r.clues.marks.length);
  assert.ok(peak<=384&&Number.isFinite(r.state.time));
 }
 if((i+1)%18000===0)console.log({t,runs,peak,caches:r.stock.caches.size,cooldowns:r.cooldown.size,lootEvents:r.stock.lootFeed.serial,noise:r.noise.size,rooms:r.roomVisited.size,drops:r.stock.drops.length,rss:process.memoryUsage().rss,elapsed:(performance.now()-started)/1000});
 if(i+1===Math.round(lifetime/STEP)&&!p.done)finishRun(p,'rotation');
 if(p.done){
  stranded+=p.result.stranded;dead+=p.risk.dead;escaped+=p.risk.escaped;secured+=p.risk.secured;lost+=p.result.lost;
  leave(r,'solo');
 }
}
assert.equal(dead+escaped+stranded,runs*3);
const next=createWorld(rotation((r.epoch+1)*lifetime*1000));
assert.equal(next.epoch,r.epoch+1);
assert.equal(next.parties.size+next.stock.drops.length+next.clues.marks.length+next.dynamic.actors.size,0);
assert.ok(join(next,'solo',{goal:next.world.sites.find(s=>s.kind==='start').id}));
advance(next,0);
console.log({runs,stranded,dead,escaped,secured,lost,firstHits,meanFirstHit:firstHits?quiet/firstHits:null,next:next.epoch});
