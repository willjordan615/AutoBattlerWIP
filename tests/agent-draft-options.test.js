import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,assign,catalog} from '../src/headless.js';
import {draftOptions,visibleSquad} from '../server/agent-draft.js';
const card=(kind,key,uid='1-0')=>({...catalog.find(c=>c.kind===kind&&c.key===key),uid});
function apply(m,c,option){m.phase='draft';m.draft={order:[0],turn:0,pool:[c],originalPool:[c],picks:[]};assign(m,0,c.uid,option.slot,option.passiveSlot);}
test('recruit option targets appended fighter, utilities equip, upgrade and replace as predicted',()=>{
 const m=createMatch(),s=m.players[0].squad;
 const recruit=card('unit','rogue');let o=draftOptions(s,recruit)[0];assert.equal(o.slot,0);assert.equal(o.fighterSlot,1);assert.equal(o.action,'recruit');apply(m,recruit,o);assert.equal(s[1].type,'rogue');
 const dash=card('utility','dash'),hook=card('utility','hook'),quake=card('utility','quake');
 o=draftOptions(s,dash).find(x=>x.slot===0);assert.equal(o.action,'equip');assert.equal(o.utilitySlot,0);apply(m,dash,o);
 o=draftOptions(s,hook).find(x=>x.slot===0);assert.equal(o.utilitySlot,1);apply(m,hook,o);
 o=draftOptions(s,hook).find(x=>x.slot===0);assert.equal(o.action,'upgrade');assert.equal(o.utilitySlot,1);apply(m,hook,o);assert.equal(s[0].mods.hook,2);assert.deepEqual(s[0].passives,['dash','hook']);
 o=draftOptions(s,quake).find(x=>x.slot===0&&x.passiveSlot===0);assert.equal(o.action,'replace');assert.equal(o.replaced,'dash');apply(m,quake,o);assert.deepEqual(s[0].passives,['quake','hook']);
 assert.equal(visibleSquad(s)[0].slot,0);
});
