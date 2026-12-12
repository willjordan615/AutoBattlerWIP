// Synthetic menu-like density, fixed duration and paired initial positions.
// All units retain ordinary shared mechanics; no rendering in this benchmark.
import {performance} from 'node:perf_hooks';
import {ARENAS,STEP,spawn,makeChassis,tick} from '../src/simulation.js?v=engine-360-r16';
function run(count,seed,simple){
 const heroes=['bruiser','rogue','ranged'].map(makeChassis);
 const enemy=Array.from({length:count},(_,i)=>{const c=makeChassis(i%3===0?'rogue':'bruiser');c.mods.hp=20;c.mods.damage=-6;c.mods.speed=-1;if(simple)c.aiPolicy='shambler';return c;});
 const b=spawn([{name:'Party',hp:100,squad:heroes},{name:'Horde',hp:100,squad:enemy.slice(0,3)}],ARENAS[0],seed);
 // Use ordinary initializer for each crowd token; put them in a grid.
 const units=b.units.filter(u=>u.owner===0);
 for(let i=0;i<count;i++){
  const u=spawn([{name:'Party',hp:100,squad:[makeChassis('bruiser')]},{name:'Horde',hp:100,squad:[enemy[i]]}],ARENAS[0],seed+i).units[1];
  Object.assign(u,{id:100+i,x:65+(i%10)*58,y:60+Math.floor(i/10)*65});units.push(u);
 }
 b.units=units;b.arena={...ARENAS[0],terrain:[{x:160,y:120,w:128,h:128,shape:'circle',tags:['damage']}]};
 for(let i=0;i<3;i++){Object.assign(units[i],{x:290+i*60,y:370,hp:10000,maxHp:10000});}
 const start=performance.now();for(let i=0;i<300;i++)tick(b,STEP);
 return {count,seed,simple,msPerTick:(performance.now()-start)/300,alive:b.units.filter(u=>u.hp>0).length};
}
const rows=[];for(const count of [12,30])for(const seed of [17,71,193])for(const simple of seed%2?[true,false]:[false,true])rows.push(run(count,seed,simple));
console.log('SHAMBLER BENCH '+JSON.stringify(rows));
