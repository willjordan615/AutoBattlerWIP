import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTeamTint,resolveTeamTints,DEFAULT_TEAM_TINTS,normalizeTeamTint} from '../src/team-tints.js';
import {defaultArmoryProfile,validateArmoryProfile,validateSeatOutfits,readArmoryProfile,saveArmoryProfile} from '../src/armory-outfit.js';
import {lockedGear} from '../src/crown-catalog.js';
import {tintPixels} from '../src/armory-renderer.js';
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
test('automatic seats preserve the old palette; preferences take priority and clash deterministically',()=>{
 assert.deepEqual(resolveTeamTints(),DEFAULT_TEAM_TINTS);
 const custom=[null,null,{tint:'#64B3FF'},null], palette=resolveTeamTints(custom);
 assert.equal(palette[2],'#64b3ff');assert.notEqual(palette[0],palette[2]);
 for(const tint of ['#3466aa','#000000','#ffffff','#fe0000','#777777']){
  const fits=Array.from({length:4},()=>({tint})),resolved=resolveTeamTints(fits);
  assert.equal(resolved[0],tint);assert.equal(new Set(resolved).size,4);
  assert.deepEqual(resolveTeamTints(fits),resolved);
  for(let i=0;i<4;i++)for(let j=0;j<i;j++){const a=rgb(resolved[i]),b=rgb(resolved[j]);assert.ok(Math.sqrt(2*(a[0]-b[0])**2+4*(a[1]-b[1])**2+3*(a[2]-b[2])**2)>=100);}
  assert.ok(fits.every(f=>f.tint===tint));
 }
 assert.notEqual(resolveTeamTint('#3466ae',['#3466aa']),'#3466ae');
});
test('free profile tint persists and preserves strict validation and legacy profiles',()=>{
 const p=defaultArmoryProfile(),legacy=structuredClone(p);p.tint='#ABCDEF';
 const clean=validateArmoryProfile(p);assert.equal(clean.tint,'#abcdef');
 assert.deepEqual(validateSeatOutfits(legacy),legacy);
 assert.equal(validateArmoryProfile({...p,tint:'red'}),null);
 assert.equal(validateArmoryProfile({...p,tint:'#abc'}),null);
 assert.equal(validateArmoryProfile({...p,damage:100}),null);
 assert.equal(normalizeTeamTint(null),null);assert.deepEqual(lockedGear(clean,[]),[]);
 const map=new Map(),storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)};
 assert.equal(saveArmoryProfile(storage,p),true);assert.deepEqual(readArmoryProfile(storage),clean);
});
test('fabric tint now preserves the value of shade variants without changing alpha or neutral pixels',()=>{
 const a=new Uint8ClampedArray([170,120,190,255,91,92,93,123]),b=new Uint8ClampedArray(a),mask=new Uint8ClampedArray([255,255,255,255,0,0,0,255]);
 tintPixels(a,mask,'#3466aa');tintPixels(b,mask,'#1a3355');
 for(let k=0;k<3;k++)assert.ok(a[k]>b[k]);
 assert.deepEqual([...a.slice(3)],[255,91,92,93,123]);assert.deepEqual([...b.slice(3)],[255,91,92,93,123]);
});

test('Extraction assigns conflicting explicit colors once, sends them to viewers and keeps automatic contacts unchanged',async()=>{
 const {createWorld,join}=await import('../server/extraction-world.js');
 const {snapshot}=await import('../server/extraction-stream.js');
 const {makeChassis}=await import('../src/simulation.js');
 const r=createWorld(128,0),goal=r.world.sites.find(s=>s.kind==='start').id;
 const outfit={...defaultArmoryProfile(),tint:'#123456'},deployment={squad:['bruiser','rogue','ranged'].map(makeChassis),outfit};
 const a=join(r,'a',{goal},null,deployment),b=join(r,'b',{goal},null,deployment),c=join(r,'c',{goal});
 assert.equal(a.displayTint,'#123456');assert.notEqual(a.displayTint,b.displayTint);assert.equal(c.displayTint,undefined);
 assert.ok(a.team.every(u=>u.displayTint===a.displayTint));assert.ok(b.team.every(u=>u.displayTint===b.displayTint));
 assert.ok(snapshot(r,a).units.filter(u=>u.owner===0).every(u=>u.displayTint===a.displayTint));
 assert.ok(snapshot(r,b).units.filter(u=>u.owner===0).every(u=>u.displayTint===b.displayTint));
 assert.equal(outfit.tint,'#123456');
});
