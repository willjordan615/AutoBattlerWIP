import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {openCombatTelemetry} from '../server/combat-telemetry.js';
test('round telemetry aggregates only eligible cohorts and keeps measured zero activity',()=>{
 let now=100*86400000;const db=new DatabaseSync(':memory:'),t=openCombatTelemetry(db,{now:()=>now});
 const fighter=(owner,extra={})=>({owner,type:'bruiser',ledgerVersion:1,summonedBy:null,damage:24,deaths:0,survived:true,equippedModules:['coordinated'],moduleActivity:{coordinated:{activeSeconds:0,untracked:90}},...extra});
 const match={phase:'finished',history:[{combatReport:[fighter(0),fighter(1),fighter(2),fighter(3),fighter(2,{summonedBy:200}),fighter(0,{ledgerVersion:0})]}]};
 t.record({match,combatCohorts:[null,'human','agent','native']});
 let rows=t.report().rows;
 assert.equal(rows.filter(r=>r.metric==='equippedRounds').length,3);
 assert.equal(rows.find(r=>r.cohort==='agent'&&r.metric==='damage').value,24);
 assert.equal(rows.find(r=>r.cohort==='agent'&&r.metric==='activeSeconds').value,0);
 assert.equal(rows.find(r=>r.cohort==='agent'&&r.metric==='activeSeconds').samples,1);
 assert.ok(!rows.some(r=>r.metric==='untracked'));
 t.record({match,combatCohorts:[null,'human','agent','native']});
 assert.equal(t.report().rows.find(r=>r.cohort==='agent'&&r.metric==='damage').value,48);
 now+=30*86400000;t.cleanup();assert.equal(t.report().rows.length,0);db.close();
});
