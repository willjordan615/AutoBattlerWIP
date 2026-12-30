// Held weapon artwork fits authored hand sockets, not garment nudges.
import {WEAPON_SKINS} from './armory-weapon-cosmetics.js?v=b3-626';
export function weaponSlotItems(kind){return [{id:'',name:'Classic '+kind},...WEAPON_SKINS.filter(e=>e.kind===kind)];}
export function fixedWeaponFit($,adjustSlot,nudgeButtons,kind,name){
 if(adjustSlot){const label=$('adjustSlotLabel');if(label)label.textContent=kind;}
 $('nudgeName').textContent=name||'Classic '+kind;
 $('nudgeValue').textContent='Hand fitted · fixed position';$('pieceScaleValue').textContent='Fixed';
 for(const b of [...nudgeButtons,$('nudgeReset'),$('pieceScaleDown'),$('pieceScaleUp')])b.disabled=true;
}
export function estimateArmoryBytes(renderer){const c=renderer.cacheSizes(),{expansion:e,weapons:w}=renderer.resourceStats();return c.frames*128*144*4+c.teams*(3*384*384+576*240)*4+e.source.estimatedBytes+e.pieces.estimatedBytes+w.source.estimatedBytes+w.pieces.estimatedBytes;}
