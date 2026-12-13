// Produce a reviewable source patch; never change assets or player profiles.
import {readFile,writeFile} from 'node:fs/promises';
import {fitChanges} from './armory-audit-core.js';
const path=process.argv[2];if(!path)throw Error('Usage: node scripts/art/armory-audit-apply.js review.json [--write]');
const changes=fitChanges(JSON.parse(await readFile(path,'utf8')));
const gearPath=new URL('../../src/armory-data.js',import.meta.url),facePath=new URL('../../src/armory-face-data.js',import.meta.url);
let gear=await readFile(gearPath,'utf8'),face=await readFile(facePath,'utf8');
const g=gear.match(/export const ARMORY=(\{[^\n]+\});/);if(!g)throw Error('Catalog format changed');
const data=JSON.parse(g[1]),faces={};
for(const [id,dest] of Object.entries(changes)){const i=data.items.find(i=>i.id===id);if(i)i.dest=dest;else faces[id]=dest;}
gear=gear.replace(g[0],'export const ARMORY='+JSON.stringify(data)+';');
const marker=/const AUDIT_FIT_DESTS=(\{[^\n]*\});/;
if(Object.keys(faces).length){
 if(marker.test(face)){const old=JSON.parse(face.match(marker)[1]);face=face.replace(marker,'const AUDIT_FIT_DESTS='+JSON.stringify({...old,...faces})+';');}
 else{const anchor='const items=FACE_SLOTS.flatMap';if(!face.includes(anchor)||!face.includes('dest:dest(slot,i,rect)')||!face.includes('dest:[61,17,131,89]'))throw Error('Face catalog format changed');face=face.replace(anchor,'const AUDIT_FIT_DESTS='+JSON.stringify(faces)+';\n'+anchor).replace('dest:dest(slot,i,rect)',"dest:AUDIT_FIT_DESTS[slot+'-'+String(i+1).padStart(2,'0')]||dest(slot,i,rect)").replace('dest:[61,17,131,89]',"dest:AUDIT_FIT_DESTS['hair-17']||[61,17,131,89]");}
}
console.log(JSON.stringify(changes,null,2));
if(process.argv.includes('--write')&&Object.keys(changes).length){if(data.items.some(i=>Object.hasOwn(changes,i.id)))await writeFile(gearPath,gear);if(Object.keys(faces).length)await writeFile(facePath,face);}
