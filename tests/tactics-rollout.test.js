import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,assign,catalog,TACTIC_MODULES,TACTIC_DEFINITIONS,legal,draftPool,completeCombat,beginCombat} from '../src/headless.js';
import {makeChassis,stats,spawn,ARENAS,tick,STEP} from '../src/simulation.js';
import {equippedStrength,projectDraft} from '../src/draft-coherence.js';
import {empiricalFeatures} from '../src/draft-empirical.js';
import {evaluateDraftEmpirical,chooseCpuDraft} from '../src/draft-ai.js';
import {cardDetail,cardSummary} from '../src/module-info.js';
import {moduleGlyph,moduleKind} from '../src/browser/module-glyphs.js';
import {deliberateManeuver} from '../src/engine/movement.js?v=engine-360-r16';
function equip(player,key,slot=0){
 const card={...catalog.find(c=>c.key===key),uid:key};
 const m={players:[player],phase:'draft',draft:{pool:[card],originalPool:[card],order:[0],turn:0,picks:[]}};
 assign(m,0,key,slot);
}
test('Tactics replaces legacy targeting offers and every new card has a distinct icon and description',()=>{
 assert.deepEqual(catalog.filter(c=>c.kind==='target').map(c=>c.key),Object.keys(TACTIC_MODULES));
 for(const c of catalog.filter(c=>c.kind==='target')){
  assert.match(c.name,/^Tactics: /);assert.ok(cardDetail(c));assert.ok(cardSummary(c));assert.ok(moduleGlyph(c.key));assert.equal(moduleKind(c.key),'target');
 }
});
test('actual draft picks compose exact compound weights, stat bonuses and true copy counts',()=>{
 const p={hp:100,squad:[makeChassis('rogue')]};const u=p.squad[0];
 const w={...u.weights},m={...u.mods};
 for(const key of ['vanguard','combatsense','vanguard','skirmish','coordinator']){
  const t=TACTIC_MODULES[key];equip(p,key);
  for(const [k,x] of Object.entries(t.weights))w[k]=(w[k]||0)+x;
  for(const [k,x] of Object.entries(t.stats))m[k]=(m[k]||0)+x;
 }
 assert.deepEqual(u.weights,w);assert.deepEqual(u.mods,m);
 assert.equal(equippedStrength(u,'vanguard'),2);
 assert.equal(equippedStrength(u,'combatsense'),1);
 assert.equal(equippedStrength(u,'guardian'),0);
 assert.equal(equippedStrength(u,'aggressor'),0);
 assert.deepEqual(u.tacticsProfile,{hold:true,retreat:true,regroup:true});
});
test('draft projection and empirical feature extraction do not mutate persistent tactics',()=>{
 const p={hp:100,squad:[makeChassis('bruiser'),makeChassis('ranged')]};
 equip(p,'vanguard');const before=JSON.stringify(p);
 const card=catalog.find(c=>c.key==='coordinator');
 const projected=projectDraft(p,card);
 assert.equal(JSON.stringify(p),before);
 assert.equal(projected.squad[0].tactics.coordinator,1);
 const delta=empiricalFeatures(p,card,0,0,{opponents:3});
 assert.equal(delta['card:coordinator'],1);
 assert.equal(delta['card:guardian'],undefined);
 assert.ok(Number.isFinite(evaluateDraftEmpirical(p,card).score));
 assert.equal(JSON.stringify(p),before);
});
test('tactical maneuvers remain deterministic and do not interrupt committed windup',()=>{
 const p=[{hp:100,squad:[makeChassis('rogue')]},{hp:100,squad:[makeChassis('bruiser')]}];
 equip(p[0],'skirmish');
 const run=()=>{const b=spawn(JSON.parse(JSON.stringify(p)),ARENAS[0],16001);
 const u=b.units[0],t=b.units[1];u.attack={phase:'windup'};assert.equal(deliberateManeuver(b,u,t,stats(u),[t]),null);u.attack=null;
 for(let i=0;i<120;i++)if(tick(b,STEP)!==null)break;
 return b.units.map(x=>({id:x.id,hp:x.hp,x:x.x,y:x.y,cd:x.cd}));
 };
 assert.deepEqual(run(),run());
});

test('baseline approach holding is available without an equipped tactic but not if attack access already exists',()=>{
 const p=[{hp:100,squad:[makeChassis('rogue')]},{hp:100,squad:[makeChassis('bruiser')]}];
 const b=spawn(p,{...ARENAS[0],obstacles:[]},17001);
 const [u,t]=b.units;Object.assign(u,{x:200,y:200,cd:.2});Object.assign(t,{x:275,y:200,cd:1,intent:{x:-1,y:0}});
 // The baseline can safely wait for a genuinely approaching opponent.
 const decision=deliberateManeuver(b,u,t,stats(u),[t]);
 assert.equal(decision?.mode,'hold');
 b.baselineTactics=false;assert.equal(deliberateManeuver(b,u,t,stats(u),[t]),null);
 b.baselineTactics=true;t.x=240;assert.equal(deliberateManeuver(b,u,t,stats(u),[t]),null);
});

test('all additional tactics appear in live offers and use real draft assignment',()=>{
 const p={hp:100,squad:[makeChassis('rogue')]};
 for(const key of ['sentinel','opener','persistence','adaptability']){
  assert.equal(catalog.some(c=>c.key===key),true);
  const offer={...catalog.find(c=>c.key===key),uid:key};
  const m={players:[p],phase:'draft',draft:{pool:[offer],originalPool:[offer],order:[0],turn:0,picks:[]}};
  assign(m,0,key,0);assert.equal(equippedStrength(p.squad[0],key),1);
  assert.ok(cardDetail(offer));assert.ok(moduleGlyph(key));
 }
});

test('only a drafted Combat Sense unlocks pincer prediction, once per fighter',async()=>{
 const {encirclementContext,encirclementRisk}=await import('../src/simulation.js');
 for(const type of ['bruiser','rogue','ranged']){
  const p={hp:100,squad:[makeChassis(type)]};
  const risk=()=>{
   const b=spawn([p,...[1,2].map(()=>({hp:100,squad:[makeChassis('bruiser')]}))],ARENAS[0],41);
   const [u,a,z]=b.units;
   Object.assign(u,{x:360,y:260});Object.assign(a,{x:310,y:260});Object.assign(z,{x:410,y:260});
   assert.ok(u.chassis.weights.safety>0);
   return encirclementRisk(encirclementContext(b,u,[a,z]),u);
  };
  assert.equal(risk(),0);
  equip(p,'skirmish');assert.equal(risk(),0);
  equip(p,'combatsense');const once=risk();assert.ok(once>0);
  equip(p,'combatsense');assert.equal(risk(),once);
 }
});
