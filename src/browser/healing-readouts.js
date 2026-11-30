// Presentation-only healing text. Aggregate periodic regeneration per recipient,
// but keep each actual Siphon recovery immediate. Never infer healing from net HP.
export const HEAL_PULSE=.4;
export function createHealingReadouts(){
 const pending=new Map();
 function clear(){pending.clear();}
 function collect(battle,{enabled=true,flush=false}={}){
  if(!enabled){clear();return [];}
  const now=battle.time,out=[];
  const emit=(e,unit)=>out.push({...e,x:unit?.x??e.x,y:unit?.y??e.y,kind:'heal',born:now,duration:1.1});
  for(const e of battle.visualEvents||[]){
   if(e.kind!=='heal'||!Number.isFinite(e.value)||e.value<=0)continue;
   if(e.ability!=='regen'){emit(e,battle.units?.find(u=>u.id===e.targetId));continue;}
   const old=pending.get(e.targetId);
   pending.set(e.targetId,{...e,value:(old?.value||0)+e.value,first:old?.first??now});
  }
  for(const [id,e] of pending){
   const unit=battle.units?.find(u=>u.id===id);
   if(!flush&&now-e.first<HEAL_PULSE-1e-8&&unit?.hp>0&&unit.hp<unit.maxHp-1e-8)continue;
   emit(e,unit);pending.delete(id);
  }
  return out;
 }
 return {clear,collect};
}
export function healingLabel(value){
 // Fractional recovery is common; never round a positive heal down to zero.
 if(value<.1)return '+'+Number(value.toPrecision(2));
 if(value<10)return '+'+Number(value.toFixed(1));
 return '+'+Math.round(value);
}
