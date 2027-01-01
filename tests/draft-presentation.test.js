import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,assign} from '../src/headless.js';
import {stats} from '../src/engine/stats.js';
import {previewDraftAssignment,publicOpponentBuilds} from '../src/browser/draft-view.js';

const card=(kind,key,name)=>({kind,key,name,uid:'test'});
test('draft preview uses the same assignment and stat calculation without mutating the squad',()=>{
 const match=createMatch(),player=match.players[0],growth=card('morphology','growth','Morphology: Growth'),before=JSON.stringify(player);
 const preview=previewDraftAssignment(player,growth);
 assert.equal(JSON.stringify(player),before);
 assert.equal(preview.recipient,'1. Bruiser');
 const old=stats({type:player.squad[0].type,chassis:player.squad[0],squadSize:1,livingAllies:0,hp:1,stateTime:0}).hp;
 match.draft={order:[0],turn:0,pool:[growth],picks:[]};assign(match,0,growth.uid);
 const next=stats({type:player.squad[0].type,chassis:player.squad[0],squadSize:1,livingAllies:0,hp:1,stateTime:0}).hp;
 assert.ok(preview.changes.includes('HP '+Math.round(old*100)/100+' → '+Math.round(next*100)/100));
 assert.equal(previewDraftAssignment(player,growth),null);
});
test('preview reports utility upgrades, replacements and recruit scaling',()=>{
 const player=createMatch().players[0],dash=card('utility','dash','Utility: Dash'),dodge=card('utility','dodge','Utility: Dodge'),flank=card('utility','flank','Utility: Flank');
 const apply=(c,slot=0)=>{const m={phase:'draft',players:[player],draft:{order:[0],turn:0,pool:[c],picks:[]}};assign(m,0,c.uid,0,slot);};
 apply(dash);apply(dodge);
 assert.ok(previewDraftAssignment(player,dash).changes.includes('Dash ×2'));
 const replaced=previewDraftAssignment(player,flank,0,1);assert.ok(replaced.changes.includes('Replaces Dodge'));
 assert.deepEqual(replaced.visual,{type:'slot',index:1,before:['dash','dodge'],after:['dash','flank']});
 const recruited=previewDraftAssignment(player,card('unit','rogue','Recruit: Rogue'));assert.ok(recruited.changes.includes('Squad 1 → 2'));
 assert.deepEqual(recruited.visual,{type:'recruit',beforeCount:1,afterCount:2,beforePercent:'100',afterPercent:'85'});
 assert.equal(previewDraftAssignment(player,flank,9),null);
});

test('opponent builds exclude local and eliminated players and show only equipped modules',()=>{
 const match=createMatch();match.players[3].hp=0;
 const growth=card('morphology','growth','Morphology: Growth');
 match.draft={order:[1],turn:0,pool:[growth],picks:[]};
 assign(match,1,growth.uid);
 const builds=publicOpponentBuilds(match,0);
 assert.deepEqual(builds.map(b=>b.seat),[1,2]);
 assert.equal(builds[0].fighters[0].modules[0].label,'Growth');
 assert.equal(builds[0].pick.card,growth.name);
 assert.equal(builds[1].fighters[0].modules.length,0);
});
