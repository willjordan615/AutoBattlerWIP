import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTHORED_PLACEMENTS} from '../src/modular-author-placements.js';
import {RANGED_MODULAR_NAMES,RANGED_MODULAR_PLACEMENTS,resolveRangedParts} from '../src/modular-ranged-data.js';
import {ROGUE_MODULAR_NAMES,ROGUE_MODULAR_PLACEMENTS,resolveRogueParts} from '../src/modular-rogue-data.js';
import {editorData} from '../server/paperdoll-editor.js';
test('owner placement imports preserve equipment transforms and exact identity pins',async()=>{const editor=await editorData();for(const [names,placements,resolve] of [[RANGED_MODULAR_NAMES,RANGED_MODULAR_PLACEMENTS,resolveRangedParts],[ROGUE_MODULAR_NAMES,ROGUE_MODULAR_PLACEMENTS,resolveRogueParts]])for(const [i,n] of names.entries()){const authored=AUTHORED_PLACEMENTS[n];if(!authored)continue;for(const [id,expected] of Object.entries(authored)){const actual=placements[i].find(p=>p.id===id),ed=editor.presets[n].parts.find(p=>p.id===id);assert.ok(actual&&ed,id);for(const [k,v] of Object.entries(expected)){if(k==='pinX'||k==='pinY'){assert.ok(Math.abs(actual[k]-v)<=.000501,id+' '+k);}else assert.equal(actual[k],v,id+' '+k);if(k!=='visible')assert.equal(ed[k],actual[k],id+' editor '+k);}}assert.ok(resolve(i).some(p=>p.id.startsWith('eyes-')));}});
