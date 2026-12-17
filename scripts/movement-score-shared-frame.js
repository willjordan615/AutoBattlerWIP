// Fixed-roster research fixture: immutable chassis metadata is cloned once;
// mutable numerical score inputs are published once per frame to shared memory.
// Unsupported changing rosters/chassis are not silently accepted.
const fields=['x','y','hp','maxHp','owner','focus','cd','squadSize','livingAllies','spellMorphTier','stateTime','hasteUntil','rallyUntil','rallyStrength','focusUntil','bulwarkUntil','fortifyUntil','fortifyStrength','anchorUntil','terrainSpeed','steadfastUntil','steadfastStrength','stasisUntil'];
const stride=fields.length+4;
function encode(value){
 if(value==null)return NaN;
 if(typeof value!=='number'||!Number.isFinite(value))throw Error('Unsupported numerical scoring input');
 return value;
}
const decode=value=>Number.isNaN(value)?undefined:value;
export function createSharedMovementFrame(state){
 const metadata=state.units.map(u=>({id:u.id,type:u.type,chassis:structuredClone(u.chassis)}));
 const signature=metadata.map(u=>JSON.stringify(u));
 const buffer=new SharedArrayBuffer(state.units.length*stride*8),rows=new Float64Array(buffer);
 const refs=state.units.slice();
 function validate(next){
  if(next.units.length!==metadata.length)throw Error('Shared movement fixture roster changed');
  for(let i=0;i<metadata.length;i++){
   const u=next.units[i];
   if(u!==refs[i]||JSON.stringify({id:u.id,type:u.type,chassis:u.chassis})!==signature[i])throw Error('Shared movement fixture metadata changed');
  }
 }
 function writeRows(next){
  if(next.units.length!==metadata.length)throw Error('Shared movement fixture roster changed');
  for(let i=0;i<metadata.length;i++){
   const u=next.units[i],base=i*stride;
   if(u!==refs[i]||u.id!==metadata[i].id||u.type!==metadata[i].type)throw Error('Shared movement fixture roster changed');
   for(let j=0;j<fields.length;j++)rows[base+j]=encode(u[fields[j]]);
   rows[base+fields.length]=encode(u.intent?.x);
   rows[base+fields.length+1]=encode(u.intent?.y);
   rows[base+fields.length+2]=encode(u.effects?.slowUntil);
   rows[base+fields.length+3]=encode(u.effects?.slowStrength);
  }
  return {time:next.time,arena:next.arena,zones:next.zones,aiExperiment:next.aiExperiment};
 }
 // Live research fixture validates unchanged chassis at tick boundaries.
 // Callers must not use writeRows across mutable metadata or roster changes.
 return {buffer,metadata,validate,writeRows,write(next){validate(next);return writeRows(next);}};
}

export function createSharedMovementReader(buffer,metadata){
 const rows=new Float64Array(buffer);
 const units=metadata.map(u=>({...u,intent:{},effects:{}}));
 if(rows.length!==units.length*stride)throw Error('Bad shared frame size');
 return header=>{
  for(let i=0;i<units.length;i++){
   const u=units[i],base=i*stride;
   for(let j=0;j<fields.length;j++)u[fields[j]]=decode(rows[base+j]);
   u.intent.x=decode(rows[base+fields.length])??0;
   u.intent.y=decode(rows[base+fields.length+1])??0;
   u.effects.slowUntil=decode(rows[base+fields.length+2]);
   u.effects.slowStrength=decode(rows[base+fields.length+3]);
  }
  return {...header,units};
 };
}
