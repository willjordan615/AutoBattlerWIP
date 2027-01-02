// Local diagnostic only. Import BEFORE the engine, in a dedicated Node process.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
const hooks=[
 ['/engine/loop.js','liveGeometry?.beginIntent();',
  'liveGeometry?.beginIntent();if(state.probe&24)state.probeIntent=true;'],
 ['/engine/loop.js','}}finally{intentTargets?.close();',
  '}}finally{if(state.probe&24)delete state.probeIntent;intentTargets?.close();'],
 ['/engine/targeting.js','threat:enemyStats.damage/30+(e.focus===u.id?.5:0)',
  'threat:enemyStats.damage/30+(e.focus===u.id&&!(state.probeIntent&&(state.probe&8))?.5:0)'],
 ['/engine/targeting.js','protection:allyIds.has(e.focus)?1:0',
  'protection:allyIds.has(e.focus)&&!(state.probeIntent&&(state.probe&16))?1:0'],
 ['/engine/targeting.js','if(value>score){score=value;best=e;}',
  'if(value>score || (state.probe&1) && value===score && best && e.owner>best.owner){score=value;best=e;}'],
 ['/engine/loop.js','try{for(const unit of state.units){',
  'try{for(const unit of state.probe&2 ? state.units.slice().sort((a,b)=>b.owner-a.owner) : state.units){'],
 ['/engine/loop.js','const attacks=[];try{for(const u of state.units){beforeActor',
  'const attacks=[];try{for(const u of state.probe&4 ? state.units.slice().sort((a,b)=>b.owner-a.owner) : state.units){beforeActor']
];
export const patched=new Set();
registerHooks({load(url,context,next){
 const result=next(url,context);
 for(const [file,from,to] of hooks)if(new URL(url).pathname.endsWith(file)){
  const source=Buffer.from(result.source).toString();
  assert.equal(source.split(from).length,2,'Check diagnostic anchor in '+file);
  result.source=source.replace(from,to);
  patched.add(from);
 }
 return result;
}});
