import test from 'node:test';
import assert from 'node:assert/strict';
import {editPixels,assetPaths,changedRuns} from '../scripts/art/armory-audit-pixel-core.js';
const input=()=>({width:4,height:2,art:new Uint8ClampedArray(Array.from({length:8},(_,i)=>[i+10,20,30,255]).flat()),mask:new Uint8ClampedArray(Array.from({length:8},(_,i)=>[i,0,0,255]).flat())});
test('erase clears art and mask without changing neighbors or input',()=>{const a=input(),p=editPixels(a,[{op:'erase',rect:[1,0,1,1]}]);assert.deepEqual([...p.art.slice(4,8)],[0,0,0,0]);assert.deepEqual([...p.mask.slice(4,8)],[0,0,0,0]);assert.deepEqual([...p.art.slice(8)],[...a.art.slice(8)]);assert.equal(a.art[4],11);});
test('stretch copies original pixels and mask, clears vacated area, clips no neighboring cells',()=>{const p=editPixels(input(),[{op:'stretch',rect:[1,0,1,1],to:[2,0,2,1]}]);assert.equal(p.art[4],0);assert.equal(p.art[8],11);assert.equal(p.art[12],11);assert.equal(p.mask[8],1);assert.equal(p.mask[12],1);assert.throws(()=>editPixels(input(),[{op:'stretch',rect:[0,0,1,1],to:[3,0,2,1]}]),/outside/);});
test('paint requires explicit mask and facial PNG has no external mask',()=>{assert.throws(()=>editPixels(input(),[{op:'paint',rect:[0,0,1,1],rgba:[1,2,3,255]}]),/mask/);const p=editPixels(input(),[{op:'paint',rect:[0,0,1,1],rgba:[1,2,3,255],mask:[120,120,120,255]}]);assert.equal(p.mask[0],120);assert.equal(assetPaths({rect:[0,0,1,1],atlas:'hair'}).mask,null);});

test('changed runs never include untouched pixels within a crop',()=>{const a=input(),p=editPixels(a,[{op:'erase',rect:[1,0,2,1]},{op:'erase',rect:[3,1,1,1]}]);assert.deepEqual(changedRuns(a.art,p.art,4,2),[[1,0,2],[3,1,1]]);assert.deepEqual(changedRuns(a.art,a.art,4,2),[]);});
