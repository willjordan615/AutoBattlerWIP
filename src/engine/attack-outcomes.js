// Presentation-only outcomes, derived from existing evasion-filtered contacts.
// A volley remains unresolved until its final lane expires; one successful
// contact prevents a false miss when another lane expires later.
export function emitAttackOutcomes(state,landed,before){
 const landedIds=new Set(landed.filter(a=>!a.indirect&&a.attackId!=null).map(a=>a.attackId));
 for(const e of state.visualEvents){
  if(e.kind==='attackRelease'&&e.delivery!=='projectile')e.outcome=landedIds.has(e.attackId)?'hit':'miss';
 }
 if(!before.length)return;
 const active=new Set((state.projectiles||[]).map(p=>p.volley));
 const volleys=new Map();
 for(const shot of before)if(shot.volley)volleys.set(shot.volley,shot);
 for(const [volley,shot] of volleys){
  if(landedIds.has(volley.attackId))volley.presentationContact=true;
  if(!shot.utility&&!active.has(volley)&&!volley.presentationContact)state.visualEvents.push({kind:'attackMiss',type:shot.source.type,x:shot.x,y:shot.y,owner:shot.owner,sourceId:shot.source.id,targetId:shot.aimedAtId??null,attackId:volley.attackId});
 }
}
