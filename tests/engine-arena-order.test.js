import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,chooseTarget,makeChassis,spawn,tick} from '../src/simulation.js';

const roster=(count=4,size=1)=>Array.from({length:count},(_,i)=>({
 name:'Team '+i,hp:100,squad:Array.from({length:size},()=>makeChassis('bruiser'))
}));
function intents(b){
 b.decisionAudit={interval:1,units:{}};
 tick(b);
 return b.units.map(u=>[u.id,b.decisionAudit.units[u.id].intentTarget]).sort(([a],[b])=>a-b);
}
test('arena planning is independent of roster traversal, including across allies',()=>{
 for(const n of [3,4])for(const size of [1,2,3])for(const seed of [0,153,712345]){
  const a=spawn(roster(n,size),ARENAS[0],seed),b=spawn(roster(n,size),ARENAS[0],seed);
  // Preserve intra-team order even when two members of one squad are tied.
  b.units.sort((u,v)=>v.owner-u.owner);
  assert.deepEqual(intents(a),intents(b));
 }
});
test('equal rivals use their physical slots, independent of seat and enumeration order',()=>{
 const chosen=new Set();
 for(let seed=0;seed<24;seed++){
  const b=spawn(roster(),ARENAS[0],seed);
  const [u,a,z]=b.units;
  Object.assign(u,{x:360,y:260});
  Object.assign(a,{x:160,y:260});
  Object.assign(z,{x:560,y:260});
  const before=b.random.checkpoint();
  const winner=chooseTarget(b,u,[a,z]);
  assert.equal(chooseTarget(b,u,[z,a]),winner);
  chosen.add(winner.x);
  [b.spawnSlots[1],b.spawnSlots[2]]=[b.spawnSlots[2],b.spawnSlots[1]];
  [a.x,z.x]=[z.x,a.x];
  assert.notEqual(chooseTarget(b,u,[a,z]),winner);
  assert.equal(b.random.checkpoint(),before);
 }
 assert.equal(chosen.size,2);
});
test('previous enemy focus still triggers retaliation and protection, with taunt taking precedence',()=>{
 const p=roster(3);p[2].squad.push(makeChassis('bruiser'));
 const b=spawn(p),[a,z,u,ally]=b.units;
 Object.assign(u,{x:360,y:260});Object.assign(ally,{x:360,y:320});
 Object.assign(a,{x:160,y:260});Object.assign(z,{x:560,y:260});
 const rival=chooseTarget(b,u,[a,z])===a?z:a;
 rival.focus=u.id;
 assert.equal(chooseTarget(b,u,[a,z]),rival);
 rival.focus=ally.id;
 assert.equal(chooseTarget(b,u,[a,z]),rival);
 u.tauntedBy=rival===a?z.id:a.id;u.tauntedUntil=1;
 assert.equal(chooseTarget(b,u,[a,z]).id,u.tauntedBy);
});
test('custom formations retain their original selection policy',()=>{
 const p=roster(3),points=[160,360,560].map(x=>[{x,y:260}]);
 const b=spawn(p,ARENAS[0],9,1,null,points),[a,u,z]=b.units;
 assert.equal(chooseTarget(b,u,[a,z]),a);
 assert.equal(chooseTarget(b,u,[z,a]),z);
});
