import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '../src/module-info.js';
import {ARMORY_SCENE_STYLES} from '../src/browser/armory-scene-styles.js';
const baseline=process.argv[2];if(!baseline)throw Error('Baseline checkout required');
const old=await import(pathToFileURL(resolve(baseline,'src/module-info.js')).href);
assert.deepEqual(Object.keys(current),Object.keys(old));
for(const name of ['DETAILS','SUMMARIES']){
 assert.deepEqual(current[name],old[name]);
 assert.deepEqual(Object.keys(current[name]),Object.keys(old[name]));
}
const keys=new Set([...Object.keys(old.DETAILS),...Object.keys(old.SUMMARIES)]);
for(const value of keys){const [kind,key]=value.split(':');const card={kind,key,name:'Fallback'};for(const name of ['cardDetail','cardSummary'])assert.equal(current[name](card),old[name](card),name+' '+value);}
const scene=readFileSync(resolve(baseline,'src/browser/armory-scene.js'),'utf8');
const marker='style.textContent='+String.fromCharCode(96),start=scene.indexOf(marker);
if(start>=0){const open=start+marker.length-1,close=scene.indexOf(String.fromCharCode(96),open+1);assert.ok(close>open);assert.equal(ARMORY_SCENE_STYLES,scene.slice(open+1,close));}
else{const previous=await import(pathToFileURL(resolve(baseline,'src/browser/armory-scene-styles.js')).href);assert.equal(ARMORY_SCENE_STYLES,previous.ARMORY_SCENE_STYLES);}
console.log('Presentation extraction parity: '+keys.size+' catalog entries, exact output/order and unchanged scoped CSS');
