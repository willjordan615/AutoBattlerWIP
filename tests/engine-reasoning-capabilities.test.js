import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,spawn,makeChassis,stats,tick} from '../src/simulation.js';
import {equip} from '../scripts/final-audit-builds.js';
import {hasReasoning} from '../src/engine/reasoning-capabilities.js?v=engine-360-r16';
import {groundCastProposal} from '../src/engine/ground-cast.js?v=engine-360-r16';
import {selectObjective} from '../src/engine/objectives.js?v=engine-360-r16';
function fixture(carriers=[],module=true){
 const players=[{name:'Team',hp:50,squad:[makeChassis('ranged'),makeChassis('rogue'),makeChassis('bruiser')]},{name:'Other',hp:50,squad:[makeChassis('bruiser')]},{name:'Third',hp:50,squad:[makeChassis('bruiser')]}];
 if(module)equip(players,0,0,'hazardous');
 for(const i of carriers)equip(players,0,i,'combatsense');
 const b=spawn(players,ARENAS[0],3109,7);
 b.arena={name:'Fantasy ability test',obstacles:[{x:208,y:185,w:20,h:30}],terrain:[],navigationMode:'exact'};
 const [u,a,c,e,f]=b.units;
 Object.assign(u,{x:100,y:200,cd:0});Object.assign(a,{x:70,y:420});Object.assign(c,{x:130,y:420});
 Object.assign(e,{x:250,y:212,hp:1.5,cd:1});Object.assign(f,{x:145,y:310,cd:1});
 return {b,u,a,c,e,f,players};
}
const capability='hazardousGroundPlacement';
test('legacy remains default; shared gate does not copy stats, weights or equipment',()=>{
 const {b,u,a,e,f,players}=fixture([1]);const before=structuredClone(players),s=stats(u),legacy=groundCastProposal(b,u,s,[e,f]);assert.ok(legacy?.finishing);
 b.reasoningPolicy='personal';assert.equal(groundCastProposal(b,u,s,[e,f]),null);
 b.reasoningPolicy='shared';assert.ok(hasReasoning(b,u,capability));assert.deepEqual(groundCastProposal(b,u,s,[e,f]),legacy);
 assert.deepEqual(stats(u),s);assert.deepEqual(players,before);assert.equal(u.chassis.tactics?.combatsense,undefined);
 a.hp=0;assert.equal(hasReasoning(b,u,capability),false);assert.equal(groundCastProposal(b,u,s,[e,f]),null);
});
test('backup carriers preserve access and the last living carrier removes it',()=>{
 const {b,u,a,c}=fixture([1,2]);b.reasoningPolicy='shared';assert.equal(hasReasoning(b,u,capability),true);
 a.hp=0;assert.equal(hasReasoning(b,u,capability),true);c.hp=0;assert.equal(hasReasoning(b,u,capability),false);
});
test('personal ownership is independent of teammates; opponents never grant access',()=>{
 const {b,u,a,c,e}=fixture([0]);b.reasoningPolicy='personal';a.hp=c.hp=0;assert.equal(hasReasoning(b,u,capability),true);
 const z=fixture();z.b.reasoningPolicy='shared';z.e.chassis.tactics={combatsense:1};assert.equal(hasReasoning(z.b,z.u,capability),false);
});
test('capability never grants missing equipment',()=>{
 const {b,u,e,f}=fixture([1],false);b.reasoningPolicy='shared';assert.ok(hasReasoning(b,u,capability));assert.equal(groundCastProposal(b,u,stats(u),[e,f]),null);
});
test('carrier loss invalidates cached unstarted ground ability plans even within the same tick',()=>{
 const {b,u,a,e,f}=fixture([1]);b.reasoningPolicy='shared';const s=stats(u);
 const plan=selectObjective(b,u,e,s,[e,f]);assert.equal(plan.kind,'ground-cast');
 a.hp=0;assert.notEqual(selectObjective(b,u,e,s,[e,f]).kind,'ground-cast');
});
test('shared loop preserves ordinary ability execution when enabled',()=>{
 const {b,u}=fixture([1]);b.reasoningPolicy='shared';tick(b,STEP);assert.ok(u.attack?.groundPoint||u.objectivePlan?.kind==='ground-cast');
});
test('legacy mode equals default for seeded ticks',()=>{
 const {b:a}=fixture([1]),{b}=fixture([1]);b.reasoningPolicy='legacy';
 for(let i=0;i<120;i++)assert.deepEqual(tick(a,STEP),tick(b,STEP));
 assert.deepEqual(a.units,b.units);assert.deepEqual(a.damageDealt,b.damageDealt);
});
