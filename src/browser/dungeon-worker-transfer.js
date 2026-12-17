// Experimental lossless transport for presentation snapshots. One numeric
// buffer is transferred to the renderer and returned in its ACK. Everything
// nonnumeric retains the existing structured-clone representation.
const fields='id owner x y hp maxHp facing squadSize livingAllies summonedBy appearanceOwner menuOpacity spellMorphTier disengageUntil evadingUntil phasingUntil stasisUntil ricochetStunUntil stateTime hasteUntil focusUntil bulwarkUntil anchorUntil fortifyUntil fortifyStrength rallyUntil rallyStrength terrainSpeed tauntedBy tauntedUntil focus attackElapsed'.split(' ');
const stride=fields.length+1;
export function encodeDungeonTransfer(snapshot,recycled){
 const units=snapshot.battle.units;
 const size=units.length*stride*Float64Array.BYTES_PER_ELEMENT;
 const buffer=recycled instanceof ArrayBuffer&&recycled.byteLength===size?recycled:new ArrayBuffer(size);
 const values=new Float64Array(buffer),side=Array(units.length);
 for(let i=0;i<units.length;i++){
  const u=units[i],extra={...u},offset=i*stride;let mask=0;
  for(let k=0;k<fields.length;k++){
   const key=fields[k],v=u[key];
   if(typeof v==='number'){mask=(mask|(1<<k))>>>0;values[offset+k+1]=v;delete extra[key];}
  }
  values[offset]=mask;side[i]=extra;
 }
 return {...snapshot,battle:{...snapshot.battle,units:side},unitNumbers:buffer};
}
export function decodeDungeonTransfer(snapshot){
 if(!(snapshot.unitNumbers instanceof ArrayBuffer))return snapshot;
 const {unitNumbers,...rest}=snapshot,values=new Float64Array(unitNumbers),units=rest.battle.units;
 if(values.length!==units.length*stride)throw Error('Invalid dungeon transfer length');
 for(let i=0;i<units.length;i++){
  const offset=i*stride,mask=values[offset]>>>0,u=units[i];
  for(let k=0;k<fields.length;k++)if(mask&(1<<k))u[fields[k]]=values[offset+k+1];
 }
 return rest;
}
