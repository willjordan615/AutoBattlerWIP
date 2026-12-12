import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis} from '../src/simulation.js';
import {equip} from '../scripts/final-audit-builds.js';
import {hasReasoning} from '../src/engine/reasoning-capabilities.js?v=engine-360-r16';
test('diagnostic changes only focal Combat Sense grants; independent grants and opponents survive',()=>{
 const players=[{name:'A',hp:50,squad:[makeChassis('ranged'),makeChassis('rogue')]},{name:'B',hp:50,squad:[makeChassis('bruiser')]}];
 equip(players,0,0,'combatsense');equip(players,0,1,'skirmish');equip(players,1,0,'combatsense');
 const b=spawn(players,ARENAS[0],19,5),[u,a,e]=b.units;b.reasoningPolicy='capability-shared';
 assert.ok(hasReasoning(b,u,'hazardousGroundPlacement'));
 const before=structuredClone(players);
 b.combatSenseAudit={owner:0,allow:[]};
 assert.equal(hasReasoning(b,u,'hazardousGroundPlacement'),false);
 assert.ok(hasReasoning(b,u,'rangeAssessment'));assert.ok(hasReasoning(b,e,'hazardousGroundPlacement'));
 a.hp=0;assert.equal(hasReasoning(b,u,'rangeAssessment'),false);
 b.combatSenseAudit={owner:0,allow:[],extra:['dangerAssessment']};
 assert.ok(hasReasoning(b,u,'dangerAssessment'));assert.equal(hasReasoning(b,u,'offensiveAssessment'),false);
 assert.deepEqual(players,before);
});
